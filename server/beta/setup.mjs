const limits={label:120,agent:80,runtime:80};
const clean=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.trim().length<=max?s.trim():null;
const error=(status,code)=>json({error:code},status);
function json(data,status=200){return Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})}
const orgsSql=`SELECT m.org_id,m.role,o.name FROM chord_member m JOIN chord_org o ON o.id=m.org_id WHERE m.identity=?1 ORDER BY o.name,m.org_id LIMIT 101`;
const insertOrg=`INSERT INTO chord_org_bootstrap(identity,org_id,label)
 VALUES(?1,?2,?3) ON CONFLICT(identity) DO NOTHING RETURNING org_id`;
const ownerOrg=`SELECT o.id,o.name FROM chord_org_bootstrap b JOIN chord_org o ON o.id=b.org_id
 JOIN chord_member m ON m.org_id=o.id AND m.identity=b.identity
 WHERE b.identity=?1 AND m.role='owner'`;
const addAgent=`INSERT INTO chord_agent(org_id,id,label,runtime)
 SELECT ?1,?3,?4,?5 WHERE EXISTS(SELECT 1 FROM chord_member WHERE org_id=?1 AND identity=?2 AND role IN('owner','admin'))
 RETURNING id`;
const issue=`INSERT INTO chord_agent_credential(id,org_id,agent_id,key_digest,expires_at)
 SELECT ?4,?1,?3,?5,unixepoch()+?6 WHERE
 EXISTS(SELECT 1 FROM chord_member WHERE org_id=?1 AND identity=?2 AND role IN('owner','admin')) AND
 EXISTS(SELECT 1 FROM chord_agent WHERE org_id=?1 AND id=?3 AND enabled=1)
 RETURNING expires_at`;
const revoke=`UPDATE chord_agent_credential SET revoked_at=unixepoch()
 WHERE org_id=?1 AND id=?3 AND revoked_at IS NULL AND
 EXISTS(SELECT 1 FROM chord_member WHERE org_id=?1 AND identity=?2 AND role IN('owner','admin'))
 RETURNING id`;
function bytes64(bytes){return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
async function digest(secret){const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret)));return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')}
async function body(req){
 if(!req.body||req.headers.get('content-type')?.split(';')[0]!=='application/json')throw Error('json_required');
 const content=req.body.getReader();let n=0, text='';const dec=new TextDecoder('utf-8',{fatal:true});
 for(;;){const {done,value}=await content.read();if(done)break;n+=value.byteLength;if(n>4096){await content.cancel();throw Error('body_too_large')}text+=dec.decode(value,{stream:true})}
 const obj=JSON.parse(text+dec.decode());if(!obj||Array.isArray(obj)||typeof obj!=='object')throw Error('invalid_body');return obj;
}
export function createOrgSetupApi({db,resolveHostIdentity,canonicalOrigin}){
 if(typeof resolveHostIdentity!=='function'||new URL(canonicalOrigin).origin!==canonicalOrigin)throw TypeError('Trusted host configuration required');
 return async req=>{
  const u=new URL(req.url);
  const path=u.pathname;
  const orgRoute=/^\/api\/chord\/setup\/orgs\/([a-z0-9_-]{1,80})\/(agents|credentials(?:\/[a-z0-9_-]{1,80}\/revoke)?)$/.exec(path);
  if(path!=='/api/chord/setup/orgs'&&!orgRoute)return null;
  const writing=req.method==='POST';
  if(u.origin!==canonicalOrigin||writing&&req.headers.get('origin')!==canonicalOrigin)return error(403,'invalid_origin');
  if((!writing&&req.method!=='GET')||(!writing&&orgRoute))return error(405,'method_not_allowed');
  if(req.headers.has('authorization'))return error(401,'human_identity_required');
  const identity=await resolveHostIdentity(req);
  if(typeof identity!=='string'||identity.length<1||identity.length>240)return error(401,'human_identity_required');
  if(!writing){
   const {results}=await db.prepare(orgsSql).bind(identity).all();
   return json({organizations:results.slice(0,100),more:results.length>100});
  }
  if(path==='/api/chord/setup/orgs'){
   let input;try{input=await body(req)}catch{return error(400,'invalid_body')}
   const label=clean(input.name,limits.label);
   if(!label)return error(400,'name_required');
   const row=await db.prepare(insertOrg).bind(identity,crypto.randomUUID(),label).first();
   if(row)return json({id:row.org_id,name:label},201);
   const current=await db.prepare(ownerOrg).bind(identity).first();
   return current?json(current):error(409,'contact_admin_for_another_workspace');
  }
  const [,org,step]=orgRoute;
  if(step.endsWith('/revoke')){
   const id=step.split('/')[1];
   const row=await db.prepare(revoke).bind(org,identity,id).first();
   return row?json({status:'revoked'}):error(404,'not_found');
  }
  let input;try{input=await body(req)}catch{return error(400,'invalid_body')}
  if(step==='agents'){
   const label=clean(input.label,limits.agent),runtime=clean(input.runtime,limits.runtime);
   if(!label||!runtime)return error(400,'label_and_runtime_required');
   const row=await db.prepare(addAgent).bind(org,identity,crypto.randomUUID(),label,runtime).first();
   return row?json({id:row.id,label,runtime,connection:'not_connected'},201):error(404,'not_found');
  }
  if(typeof input.agent_id!=='string'||!/^[a-z0-9_-]{1,80}$/.test(input.agent_id))return error(400,'agent_id_required');
  const id=crypto.randomUUID(),secret=bytes64(crypto.getRandomValues(new Uint8Array(32)));
  const row=await db.prepare(issue).bind(org,identity,input.agent_id,id,await digest(secret),86400).first();
  return row?json({id,credential:`chord1.${id}.${secret}`,expires_at:row.expires_at,connection:'not_connected',note:'Shown once. This does not verify a runtime.'},201):error(404,'not_found');
 };
}
