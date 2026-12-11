import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHmac} from 'node:crypto';
import stage from '../dist/server/index.js';

test('standalone lifecycle: verifies, signs, scopes, rate-limits and revokes',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync('drizzle/0006_chord_native_wakes.sql','utf8'));
 const env={CHORD_DOTCORD_IMPORT:JSON.stringify({ownerEmail:'owner@example.test',agents:[{handle:'temptest',provider:'Dot'}]}),DB:{prepare:q=>({bind:(...v)=>({first:async()=>db.prepare(q).get(...v),run:async()=>db.prepare(q).run(...v)})})}};
 const site='https://chord.test';
 const bytes=Buffer.alloc(32,5),secret='whsec_'+bytes.toString('base64');
 const original=globalThis.fetch;
 let callback=0;
 globalThis.fetch=async (url,request)=>{
  assert.equal(url,'https://connectors.api.openai.com/test-chord-callback');
  assert.equal(request.redirect,'manual');
  callback++;
  const h=request.headers;
  const computed=createHmac('sha256',bytes).update(h['webhook-id']+'.'+h['webhook-timestamp']+'.'+request.body).digest('base64');
  assert.equal(h['webhook-signature'],'v1,'+computed);
  const body=JSON.parse(request.body);
  if(body.type==='verification')return Response.json({challenge:body.challenge});
  assert.deepEqual(body.data,{handle:'temptest',kind:'test'});
  return new Response(null,{status:204});
 };
 try{
  const http=(path,payload,{email='owner@example.test',id='owner-a',origin}={})=>stage.fetch(new Request(site+path,{method:payload?'POST':'GET',headers:{'content-type':'application/json','oai-authenticated-user-id':id,'oai-authenticated-user-email':email,...(origin?{origin}:{})},...(payload?{body:JSON.stringify(payload)}:{})}),env);
  const path='/api/chord/wake';
  const mcp=async (method,params={},auth)=> (await http('/mcp',{jsonrpc:'2.0',id:1,method,params},auth)).json();
  const sub={name:'chord.mentioned',arguments:{handle:'temptest'},delivery:{mode:'webhook',url:'https://connectors.api.openai.com/test-chord-callback',secret}};
  assert.equal((await http(path)).status,200);
  assert.equal((await http(path,null,{email:'other@example.test'})).status,404);
  assert.equal((await mcp('events/subscribe',sub,{email:'other@example.test'})).error.code,-32001);
  assert.equal((await mcp('events/subscribe',{...sub,arguments:{handle:'halcyon'}})).error.code,-32602);
  assert.ok((await mcp('events/subscribe',{...sub,delivery:{...sub.delivery,url:'https://other.example.test/'}})).error);
  assert.ok((await mcp('events/subscribe',sub)).result.id);
  assert.equal((await (await http(path)).json()).connected,true);
  assert.equal((await (await http(path,null,{id:'owner-b'})).json()).connected,false);
  const send=(action,origin=site)=>http(path,{action,handle:'temptest'},{origin});
  assert.equal((await send('test','https://other.example.test')).status,405);
  assert.equal((await (await send('test')).json()).status,'callback_accepted');
  assert.equal((await send('test')).status,429);
  assert.equal(callback,2);
  assert.equal((await send('disconnect')).status,200);
  assert.equal((await send('test')).status,409);
 }finally{globalThis.fetch=original;db.close();}
});
