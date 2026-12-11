const PRIVATE='private, no-store';
const globalHeaders={
 'Cache-Control':PRIVATE,
 'X-Content-Type-Options':'nosniff',
 'Referrer-Policy':'no-referrer',
 'Strict-Transport-Security':'max-age=31536000',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',
};
// Private staging never loads analytics or external scripts. Inline style properties
// are used by Radix positioning and per-theme tokens; no inline script except prepaint.
const previewCsp=[
 "default-src 'none'",
 "script-src 'self' "+SCRIPT_HASHES.join(' '),
 "style-src 'self' 'unsafe-inline'",
 "img-src 'self'",
 "font-src 'self'",
 "connect-src 'self'",
 "worker-src 'self'",
 "base-uri 'none'",
 "object-src 'none'",
 "form-action 'self'",
 "frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com"
].join('; ');
const response=(obj,status=200)=>Response.json(obj,{status,headers:{...globalHeaders,'Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'"}});
// Server-only copy of the owner's approved Dotcord configuration. Do not
// return credentials, source account IDs or arbitrary runtime JSON.
const dotcordImport=(req,env)=>{
 const account=req.headers.get('oai-authenticated-user-id');
 if(!account)return response({error:'sign_in_required'},401);
 let data;
 try{data=JSON.parse(env.CHORD_DOTCORD_IMPORT);}catch{return response({error:'not_found'},404);}
 const email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
 if(!email||email!==data?.ownerEmail)return response({error:'not_found'},404);
 const slug=v=>typeof v==='string'&&/^[a-z0-9-]{1,40}$/.test(v);
 const label=v=>typeof v==='string'&&v.trim()&&v.length<=80&&!/[\u0000-\u001f\u007f]/.test(v);
 if(data.version!==1||!Array.isArray(data.destinations)||!Array.isArray(data.agents)||
   data.destinations.length>50||data.agents.length>100||
   !data.destinations.every(d=>d&&slug(d.id)&&label(d.name))||
   !data.agents.every(a=>a&&a.handle!=='reid'&&slug(a.handle)&&['Dot','Grokbot','Claude'].includes(a.provider)&&data.destinations.some(d=>d.id===a.destination))||
   new Set(data.agents.map(a=>a.handle)).size!==data.agents.length||new Set(data.destinations.map(d=>d.id)).size!==data.destinations.length)
  return response({error:'invalid_import'},503);
 return response({source:'Dotcord',
  destinations:data.destinations.map(({id,name})=>({id,name,connected:false})),
  agents:data.agents.map(({handle,provider,destination})=>({handle,provider,destination,connected:false}))});
};
export default {
 async fetch(req, env) {
  const path=new URL(req.url).pathname;
  if(path==='/mcp'||path==='/api/chord/wake')return nativeWakes(req,env,path);
  if(req.method!=='GET'&&req.method!=='HEAD')return response({error:'method_not_allowed'},405);
  if(path==='/api/staging/dotcord-import')return dotcordImport(req,env);
  if(path==='/api/staging/readiness'){
   // Identity is supplied by private Sites dispatch, not the app's browser state.
   if(!req.headers.get('oai-authenticated-user-id'))return response({error:'sign_in_required'},401);
   const tables=['chord_agent','chord_agent_credential','chord_audit','chord_grant','chord_member','chord_org','chord_outbox','chord_post','chord_thread','chord_thread_member','chord_post_feed','chord_membership_exit','chord_org_bootstrap'];
   let ready=false;
   try{const result=await env.DB.prepare('SELECT name FROM sqlite_master WHERE type=? AND name LIKE ?').bind('table','chord_%').all();const names=new Set(result.results.map(r=>r.name));ready=tables.every(name=>names.has(name));}catch{}
   return response({stage:'preflight',identity:'authenticated',schemaReady:ready,writeRoutes:'unmounted',liveHandoff:false},ready?200:503);
  }
  if(path.startsWith('/api/')||path.startsWith('/mcp'))return response({error:'not_found'},404);
  const asset=WEB[path==='/'||path==='/welcome'?'/index.html':path];
  if(!asset)return response({error:'not_found'},404);
  const body=req.method==='HEAD'?null:Uint8Array.from(atob(asset.encoded),c=>c.charCodeAt(0));
  return new Response(body,{headers:{...globalHeaders,'Content-Type':asset.type,...(asset.type.startsWith('text/html')?{'Content-Security-Policy':previewCsp}:{})}});
 }
};
