// Owner-only pilot. A receiving platform registers and verifies its own
// subscription here; no external service or previous subscription is reused.
const WAKE_EVENT='chord.mentioned';
const WAKE_HANDLE='temptest';
const versions=['2026-07-28','2025-11-25'];
const wakeInput={type:'object',properties:{handle:{type:'string',enum:[WAKE_HANDLE]}},required:['handle'],additionalProperties:false};
const wakeFields={handle:{type:'string'},kind:{type:'string',enum:['test']}};
const wakeDefinition={name:WAKE_EVENT,description:'A Chord test wake for the explicitly paired Dot. No message content is included. Do not take external actions in response.',delivery:['webhook'],inputSchema:wakeInput,payloadSchema:{type:'object',properties:wakeFields,required:['handle','kind']}};
const wakeTools=[{name:'get_wake_status',description:'Check the independent Chord wake connection for the private pilot.',inputSchema:{type:'object',properties:{},additionalProperties:false}}];
const encodeWake=new TextEncoder();
const sqlWake=(env,query,...args)=>env.DB.prepare(query).bind(...args);
function wakeURL(value){
 const u=new URL(value);
 if(!['https://chatgpt.com','https://connectors.api.openai.com'].includes(u.origin)||u.username||u.password||u.hash||u.pathname==='/')throw Error('untrusted_callback');
 return u.href;
}
function wakeKey(value){
 if(typeof value!=='string'||!/^whsec_[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('invalid_signing_key');
 const bytes=Uint8Array.from(atob(value.slice(6)),c=>c.charCodeAt(0));
 if(bytes.length<24||bytes.length>64)throw Error('invalid_signing_key');
 return bytes;
}
async function wakeCallback(sub,eventId,value){
 const body=JSON.stringify(value),stamp=String(Math.floor(Date.now()/1000));
 const key=await crypto.subtle.importKey('raw',wakeKey(sub.secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,encodeWake.encode(eventId+'.'+stamp+'.'+body)));
 return fetch(wakeURL(sub.url),{method:'POST',redirect:'manual',signal:AbortSignal.timeout(7000),headers:{
  'content-type':'application/json','webhook-id':eventId,'webhook-timestamp':stamp,
  'webhook-signature':'v1,'+btoa(String.fromCharCode(...bytes)),'X-MCP-Subscription-Id':sub.id
 },body});
}
function wakeOwner(req,env){
 let cfg;
 try{cfg=JSON.parse(env.CHORD_DOTCORD_IMPORT);}catch{return null;}
 const owner=req.headers.get('oai-authenticated-user-id');
 return owner&&req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()===cfg?.ownerEmail&&cfg?.agents?.some(a=>a.handle===WAKE_HANDLE&&a.provider==='Dot')?owner:null;
}
async function wakeJSON(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))throw Error('invalid_request');
 const reader=req.body?.getReader();
 if(!reader)throw Error('invalid_request');
 const decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0,text='';
 for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();throw Error('invalid_request');}text+=decoder.decode(value,{stream:true});}
 const data=JSON.parse(text+decoder.decode());
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('invalid_request');
 return data;
}
async function wakeLimit(env,owner,action,delay){
 const now=Date.now();
 return sqlWake(env,'INSERT INTO chord_native_wake_limit (owner,handle,action,next_at) VALUES (?,?,?,?) ON CONFLICT(owner,handle,action) DO UPDATE SET next_at=excluded.next_at WHERE next_at<=? RETURNING next_at',owner,WAKE_HANDLE,action,now+delay,now).first();
}
async function wakeSubscription(env,owner){
 return sqlWake(env,'SELECT id,url,secret,expires FROM chord_native_wake_subscription WHERE owner=? AND handle=? AND expires>?',owner,WAKE_HANDLE,Date.now()).first();
}
async function wakeState(env,owner){
 const row=await wakeSubscription(env,owner);
 return {handle:WAKE_HANDLE,connected:!!row,expires:row?new Date(row.expires).toISOString():null};
}
async function nativeWakes(req,env,path){
 const isMcp=path==='/mcp',origin=req.headers.get('origin');let rpcId=null, phase='request', subscribing=false;
 const trace=(step, detail={})=>{if(subscribing)console.log(JSON.stringify({chord_wake_registration:step,...detail}));};
 const rpc=(value,error=false)=>response({jsonrpc:'2.0',id:rpcId,[error?'error':'result']:value});
 try{
  if(isMcp){
   if(req.method!=='POST')return response({error:'method_not_allowed'},405);
   if(origin)return response({error:'not_found'},404);
   const p=await wakeJSON(req);rpcId=p.id??null;subscribing=p.method==='events/subscribe';
   trace('received',{has_site_identity:!!req.headers.get('oai-authenticated-user-id'),has_site_email:!!req.headers.get('oai-authenticated-user-email')});
   if(p.jsonrpc!=='2.0')return rpc({code:-32600,message:'Invalid request.'},true);
   if(p.method==='server/discover')return rpc({resultType:'complete',supportedVersions:versions,capabilities:{tools:{},events:{}}});
   if(p.method==='initialize')return rpc({protocolVersion:versions.includes(p.params?.protocolVersion)?p.params.protocolVersion:versions[0],serverInfo:{name:'Chord',version:'1.0.0'},capabilities:{tools:{},events:{}}});
   if(p.method==='notifications/initialized')return new Response(null,{status:202});
   if(p.method==='tools/list')return rpc({tools:wakeTools});
   if(p.method==='events/list')return rpc({events:[wakeDefinition]});
   const owner=wakeOwner(req,env);if(!owner){trace('owner_not_verified');return rpc({code:-32001,message:'This Chord pilot is owner-only.'},true);}
   if(p.method==='tools/call'&&p.params?.name==='get_wake_status'&&!Object.keys(p.params?.arguments??{}).length){
    return rpc({content:[{type:'text',text:JSON.stringify(await wakeState(env,owner))}],isError:false});
   }
   if(!['events/subscribe','events/unsubscribe'].includes(p.method))return rpc({code:-32601,message:'Method not found.'},true);
   const a=p.params;phase='event_parameters';
   trace('parameters',{has_handle:typeof a?.arguments?.handle==='string',delivery_webhook:a?.delivery?.mode==='webhook',has_cursor:a?.cursor!=null});
   if(a?.name!==WAKE_EVENT||a?.arguments?.handle!==WAKE_HANDLE||Object.keys(a.arguments).length!==1||a.delivery?.mode!=='webhook'||a.cursor!=null)
    return rpc({code:-32602,message:'Select the authorized Dot handle.'},true);
   phase='callback_url';
   const callbackOrigin=(()=>{try{return new URL(a.delivery.url).origin.slice(0,150);}catch{return 'invalid';}})();
   trace('callback_origin',{origin:callbackOrigin});
   const url=wakeURL(a.delivery.url);
   if(p.method==='events/unsubscribe'){
    await sqlWake(env,'DELETE FROM chord_native_wake_subscription WHERE owner=? AND handle=? AND url=?',owner,WAKE_HANDLE,url).run();
    return rpc({});
   }
   phase='signing_key';wakeKey(a.delivery.secret);
   const ttl=a.ttlMs??604800000;
   if(!Number.isSafeInteger(ttl)||ttl<60000)return rpc({code:-32602,message:'Invalid subscription duration.'},true);
   const previous=await wakeSubscription(env,owner);
   if(previous&&previous.url!==url)return rpc({code:-32009,message:'Disconnect the current Chord subscription before replacing it.'},true);
   if(!await wakeLimit(env,owner,'verify',5000))return rpc({code:-32029,message:'Wait and try again.'},true);
   const sub={id:previous?.id||'sub_'+crypto.randomUUID(),url,secret:a.delivery.secret};
   const challenge=crypto.randomUUID();
   phase='challenge_transport';const verified=await wakeCallback(sub,'verify_'+crypto.randomUUID(),{type:'verification',challenge});
   phase='challenge_response';trace('challenge_response',{http_status:verified.status});
   if(!verified.ok||Number(verified.headers.get('content-length'))>4096||(await wakeJSON(verified)).challenge!==challenge)
    return rpc({code:-32015,message:'Callback verification failed.'},true);
   const expires=Date.now()+Math.min(ttl,604800000);
   phase='save_subscription';const saved=await sqlWake(env,'INSERT INTO chord_native_wake_subscription (owner,handle,id,url,secret,expires) VALUES (?,?,?,?,?,?) ON CONFLICT(owner,handle) DO UPDATE SET id=excluded.id,url=excluded.url,secret=excluded.secret,expires=excluded.expires WHERE url=excluded.url OR expires<=? RETURNING id',owner,WAKE_HANDLE,sub.id,sub.url,sub.secret,expires,Date.now()).first();
   if(!saved)return rpc({code:-32009,message:'The subscription changed.'},true);
   return rpc({id:saved.id,refreshBefore:new Date(expires).toISOString(),cursor:null,truncated:false});
  }
  const owner=wakeOwner(req,env);if(!owner)return response({error:'not_found'},404);
  if(req.method==='GET')return response(await wakeState(env,owner));
  if(req.method!=='POST'||origin!==new URL(req.url).origin)return response({error:'method_not_allowed'},405);
  const a=await wakeJSON(req);
  if(a.handle!==WAKE_HANDLE||!['test','disconnect'].includes(a.action)||Object.keys(a).length!==2)return response({error:'invalid_request'},400);
  if(a.action==='disconnect'){
   await sqlWake(env,'DELETE FROM chord_native_wake_subscription WHERE owner=? AND handle=?',owner,WAKE_HANDLE).run();
   return response({disconnected:true});
  }
  const sub=await wakeSubscription(env,owner);if(!sub)return response({error:'not_subscribed'},409);
  if(!await wakeLimit(env,owner,'test',15000))return response({error:'rate_limited'},429);
  const eventId='chord_'+crypto.randomUUID();
  const current=await wakeSubscription(env,owner);if(!current||current.id!==sub.id)return response({error:'not_subscribed'},409);
  const result=await wakeCallback(current,eventId,{eventId,name:WAKE_EVENT,timestamp:new Date().toISOString(),data:{handle:WAKE_HANDLE,kind:'test'},cursor:null});
  if(result.status===410)await sqlWake(env,'DELETE FROM chord_native_wake_subscription WHERE owner=? AND handle=? AND id=? AND expires=?',owner,WAKE_HANDLE,current.id,current.expires).run();
  return response({status:result.ok?'callback_accepted':'callback_not_accepted'},result.ok?200:502);
 }catch{trace('failed',{phase});return isMcp?rpc({code:-32015,message:'Unable to complete the Chord wake request.'},true):response({error:'wake_unconfirmed'},503);}
}
