const memberExists = `EXISTS(SELECT 1 FROM chord_member WHERE org_id=?1 AND identity=?2)`;
const adminExists = `EXISTS(SELECT 1 FROM chord_member WHERE org_id=?1 AND identity=?2 AND role IN('owner','admin'))`;
const workspace=`SELECT o.id,o.name,m.role FROM chord_org o JOIN chord_member m ON m.org_id=o.id
 WHERE o.id=?1 AND m.identity=?2`;
const threads=`SELECT t.id,t.title FROM chord_thread t JOIN chord_thread_member tm
 ON tm.org_id=t.org_id AND tm.thread_id=t.id WHERE t.org_id=?1 AND tm.identity=?2 AND ${memberExists}
 ORDER BY t.id LIMIT 501`;
const posts=`SELECT p.thread_id,p.kind,p.body,p.created_at FROM chord_post p JOIN chord_thread_member tm
 ON tm.org_id=p.org_id AND tm.thread_id=p.thread_id WHERE p.org_id=?1 AND tm.identity=?2 AND ${memberExists}
 ORDER BY p.created_at,p.position LIMIT 501`;
const adminAgents=`SELECT id,label,runtime,enabled FROM chord_agent WHERE org_id=?1 AND ${adminExists} ORDER BY id LIMIT 501`;
const adminAudit=`SELECT actor_type,action,outcome,created_at FROM chord_audit WHERE org_id=?1 AND ${adminExists} ORDER BY created_at DESC,id DESC LIMIT 100`;
const exitSql=`INSERT INTO chord_membership_exit(request_id,org_id,membership_epoch,identity)
 SELECT ?3,m.org_id,m.authority_epoch,m.identity FROM chord_member m
 WHERE m.org_id=?1 AND m.identity=?2 AND
 (m.role<>'owner' OR EXISTS(SELECT 1 FROM chord_member other WHERE other.org_id=m.org_id AND other.role='owner' AND other.identity<>m.identity))
 ON CONFLICT DO NOTHING RETURNING request_id`;
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export function createPrivacyAdminApi({db,resolveHostIdentity,canonicalOrigin}){
 // Integration must supply a host-verified identity, never the browser's claim.
 if(!new URL(canonicalOrigin).hostname||typeof resolveHostIdentity!=='function')throw new TypeError('Missing trusted host boundary');
 return async request=>{
  const u=new URL(request.url);
  const match=/^\/api\/chord\/orgs\/([a-zA-Z0-9_-]{1,80})\/(export|admin-summary|leave)$/.exec(u.pathname);
  if(!match)return null;
  if(u.origin!==canonicalOrigin)return json({error:'invalid_host'},403);
  const [,org,endpoint]=match;
  const write=endpoint==='leave';
  if(request.method!==(write?'POST':'GET'))return json({error:'method_not_allowed'},405);
  if(write&&request.headers.get('origin')!==canonicalOrigin)return json({error:'invalid_origin'},403);
  if(request.headers.has('authorization'))return json({error:'human_identity_required'},401);
  const identity=await resolveHostIdentity(request);
  if(typeof identity!=='string'||identity.length<1||identity.length>240)return json({error:'human_identity_required'},401);
  const q=s=>db.prepare(s).bind(org,identity);
  if(endpoint==='export'){
   const [record,t,p]=await db.batch([q(workspace),q(threads),q(posts)]);
   const home=record.results?.[0];
   if(!home)return json({error:'not_found'},404);
   if(t.results.length>500||p.results.length>500)return json({error:'export_requires_managed_fulfillment'},409);
   return json({scope:'authorized threads in this organization',organization:home,threads:t.results,posts:p.results,limitations:['No credentials, unassigned private threads, external recipient copies or backup exports.']});
  }
  if(endpoint==='admin-summary'){
   const [record,agents,audit]=await db.batch([q(workspace),q(adminAgents),q(adminAudit)]);
   if(!['owner','admin'].includes(record.results?.[0]?.role))return json({error:'not_found'},404);
   const list=agents.results;
   return json({agents:list.slice(0,500),moreAgents:list.length>500,recentAudit:audit.results});
  }
  const requestId=crypto.randomUUID();
  // One guarded SQL statement invokes delete, revoke and redacted audit in its transaction.
  const row=await db.prepare(exitSql).bind(org,identity,requestId).first();
  if(row)return json({status:'left_organization',scope:'membership removed, pending handoffs depending on it revoked',note:'This did not delete your account, every historic record, or material already delivered externally.'});
  const membership=await q(workspace).first();
  return membership?.role==='owner'?json({error:'transfer_ownership_first'},409):json({error:'not_found'},404);
 };
}
