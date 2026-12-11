import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import stage from '../dist/server/index.js';
const site='https://chord-synthetic.example.test';
const fetch=(path,init)=>stage.fetch(new Request(site+path,init),{});
test('private static preview allows only self-hosted assets plus hashed prepaint',async()=>{
 for(const endpoint of ['/','/welcome']){
  const r=await fetch(endpoint);
  assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/private, no-store/);
  assert.equal(r.headers.get('referrer-policy'),'no-referrer');
  assert.match(r.headers.get('strict-transport-security'),/^max-age=31536000$/);
  const csp=r.headers.get('content-security-policy'),html=await r.text();
  const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(x=>!/(?:^|\s)src\s*=/.test(x[1])&&x[2].length);
  assert.equal(scripts.length,1);
  assert(csp.includes("'sha256-"+createHash('sha256').update(scripts[0][2]).digest('base64')+"'"));
  assert(csp.includes("connect-src 'self'")&&csp.includes("img-src 'self'")&&csp.includes("frame-ancestors 'self' https://chatgpt.com"));
  assert(!/script-src[^;]*unsafe-inline|clarity\.ms/.test(csp));
 }
});
test('hosted preview has no attachment, provider, callback or workspace write endpoint',async()=>{
 for(const p of ['/api/chord/orgs/x/threads/x/attachments','/api/chord/agent/pull','/auth/google/callback','/api/chord/orgs/x/workspace/submissions/x/self-report']){
  assert.equal((await fetch(p)).status,404);
  assert.equal((await fetch(p,{method:'POST'})).status,405);
 }
 assert.equal((await fetch('/api/staging/readiness')).status,401);
});

test('event discovery does not grant anonymous wake or stats access',async()=>{
 assert.equal((await fetch('/api/chord/wake')).status,404);
 const m=await fetch('/mcp',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'events/list'})});
 assert.equal((await m.json()).result.events[0].name,'chord.mentioned');
});
