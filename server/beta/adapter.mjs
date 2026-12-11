import {pull,post,readThread,propose,invitation,accept,revoke,decline,status} from './queries.mjs';
export const ID=/^[a-zA-Z0-9_-]{1,96}$/;
const TYPES=new Set(['acknowledged','progress','blocked','result','error']);
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const answer=(status,data)=>data===undefined?new Response(null,{status,headers}):Response.json(data,{status,headers});
const error=(code,message)=>answer(code,{error:message});
const missing=()=>error(404,'not_found');
const shape=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const text=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const identifier=s=>typeof s==='string'&&ID.test(s);
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
async function json(req){
 if(req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')throw 415;
 const limit=40000;if(Number(req.headers.get('content-length'))>limit)throw 413;
 const reader=req.body?.getReader();if(!reader)throw 400;
 const chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw 413}chunks.push(value)}}finally{reader.releaseLock()}
 const buf=new Uint8Array(size);let at=0;for(const chunk of chunks){buf.set(chunk,at);at+=chunk.length}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf))}catch{throw 400}
}
// The host integration must inject its dispatch-verified identity resolver. Do not deploy behind an unverified origin.
// This module deliberately exports no Worker fetch entry point, binding, or connection to any runtime.
export function createChordApi({db,resolveHostIdentity}={}){
 return async function handle(req){
  const url=new URL(req.url),path=url.pathname,m=req.method;
  if(!db)return missing();
  const cursors=[...url.searchParams];let before=null;
  if(cursors.length){const [k,v]=cursors[0];if(m!=='GET'||!/^\/api\/chord\/orgs\/[^/]+\/threads\/[^/]+$/.test(path)||cursors.length!==1||k!=='before'||!/^([1-9][0-9]{0,15})$/.test(v)||!Number.isSafeInteger(Number(v)))return missing();before=Number(v)}
  try{
   if(path==='/api/chord/agent/pull'||path==='/api/chord/agent/events'){
    if(m!=='POST')return error(405,'method_not_allowed');
    const c=/^Bearer chord1\.([a-zA-Z0-9_-]{1,96})\.([a-zA-Z0-9_-]{43})$/.exec(req.headers.get('authorization')||'');
    if(!c)return error(401,'agent_credential_required');
    const key=await digest(c[2]);
    if(path.endsWith('/pull')){
     // No grant ID is necessary to discover the next eligible delivery. Unknown or idle credentials reveal no item.
     if(req.body!==null)return error(400,'unexpected_body');
     const item=await pull(db,c[1],key);
     return item?answer(200,item):answer(204);
    }
    const b=await json(req);
    if(!shape(b,['grant_id','delivery_id','event_id','kind','body'])||![b.grant_id,b.delivery_id,b.event_id].every(identifier)||!TYPES.has(b.kind)||!text(b.body,8000))return error(400,'invalid_event');
    const result=await post(db,[c[1],key,b.grant_id,b.delivery_id,b.event_id,b.kind,b.body]);
    if(result==='denied')return missing();
    return answer(result==='accepted'?201:result==='duplicate'?200:409,{state:result});
   }
   const p=path.split('/');
   if(p.length<7||p[1]!=='api'||p[2]!=='chord'||p[3]!=='orgs'||!identifier(p[4])||!identifier(p[6]))return missing();
   // A runtime bearer must never fall through to an ambient human session. Deny cross-origin mutations.
   if(req.headers.has('authorization'))return error(401,'human_session_required');
   if(m!=='GET'&&(req.headers.get('origin')!==url.origin||req.headers.get('sec-fetch-site')==='cross-site'))return error(403,'origin_required');
   const actor=typeof resolveHostIdentity==='function'?await resolveHostIdentity(req):null;
   if(!text(actor,256))return error(401,'human_session_required');
   const [, , , ,org,type,id,action]=p;
   if(type==='threads'&&p.length===7&&m==='GET'){
    const row=await readThread(db,org,id,actor,before);return row?answer(200,row):missing();
   }
   if(type==='threads'&&p.length===8&&action==='grants'&&m==='POST'){
    const b=await json(req);
    if(!shape(b,['target_org','target_agent','brief','ttl_seconds'])||!identifier(b.target_org)||!identifier(b.target_agent)||!text(b.brief,4000)||!Number.isInteger(b.ttl_seconds)||b.ttl_seconds<60||b.ttl_seconds>604800)return error(400,'invalid_grant');
    const nonce=req.headers.get('idempotency-key');if(!nonce||!/^[a-zA-Z0-9_-]{16,96}$/.test(nonce))return error(400,'idempotency_key_required');
    const grant=await digest(JSON.stringify(['chord-proposal-v1',org,actor,nonce]));const {outcome,queued,declined}=await propose(db,[grant,org,id,b.target_org,b.target_agent,b.brief,b.ttl_seconds,actor]);
    if(outcome==='denied')return missing();if(outcome==='conflict')return error(409,'idempotency_conflict');return answer(outcome==='created'?201:200,{id:grant,state:declined?'declined':queued?'recipient_approved':'awaiting_recipient'});
   }
   if(type==='grants'&&p.length===7&&m==='GET'){const info=await invitation(db,[id,org,actor]);return info?answer(200,info):missing();}
   if(type==='grants'&&p.length===8&&m==='GET'&&action==='status'){const row=await status(db,[id,org,actor]);return row?answer(200,row):missing();}
   if(type==='grants'&&p.length===8&&m==='POST'&&['accept','decline','revoke'].includes(action)){
    if(req.body!==null)return error(400,'unexpected_body');
    const ok=action==='accept'?await accept(db,[id,org,actor]):action==='decline'?await decline(db,[id,org,actor]):await revoke(db,[id,org,actor]);
    return ok?answer(200,{state:action==='accept'?'queued':action==='decline'?'declined':'revoked'}):missing();
   }
   return missing();
  }catch(e){if([400,413,415].includes(e))return error(e,'invalid_request');return error(503,'temporarily_unavailable')}
 };
}
