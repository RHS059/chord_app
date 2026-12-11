import {createChordApi} from './adapter.mjs';
import {createPrivacyAdminApi} from './rights.mjs';
import {createOrgSetupApi} from './setup.mjs';
const json=(data,status)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export function createBetaRouter({db,canonicalOrigin,resolveHostIdentity,enableWrites=false,enableRuntime=false}){
 const options={db,canonicalOrigin,resolveHostIdentity};
 const setup=createOrgSetupApi(options),rights=createPrivacyAdminApi(options),handoff=createChordApi(options);
 return async req=>{
  const url=new URL(req.url),path=url.pathname;
  if(url.origin!==canonicalOrigin)return json({error:'invalid_host'},403);
  // The private staging readiness deploy does not mount writes or real deliveries.
  if(path.startsWith('/api/chord/agent/')&&!enableRuntime)return json({error:'runtime_not_enabled'},503);
  if(!['GET','HEAD'].includes(req.method)&&!enableWrites)return json({error:'staging_read_only'},503);
  return (await setup(req))??(await rights(req))??(await handoff(req));
 };
}
