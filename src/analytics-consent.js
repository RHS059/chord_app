export const CONSENT_KEY='chord.optional-analytics.v1';
export const consentPayload=allowed=>({ad_Storage:'denied',analytics_Storage:allowed?'granted':'denied'});
export function readConsent(storage){
 try{
  const v=storage.getItem(CONSENT_KEY);
  return v==='allow'||v==='decline'?v:'unset';
 }catch{return 'unset'}
}
export function saveConsent(storage,allowed){
 try{storage.setItem(CONSENT_KEY,allowed?'allow':'decline');return true}catch{return false}
}
export function mayLoadClarity({url,id,consent,gpc,publicLanding}){
 return publicLanding===true&&/^https:$/.test(url.protocol)&&url.pathname==='/welcome'&&!url.search&&!url.hash&&
  typeof id==='string'&&/^[a-zA-Z0-9]{4,32}$/.test(id)&&consent==='allow'&&gpc!==true;
}
export function startClarity(win,doc,{id,publicLanding,consent}){
 if(!mayLoadClarity({id,publicLanding,consent,gpc:win.navigator.globalPrivacyControl,url:new URL(win.location.href)}))return false;
 if(win.clarity)return false; // Never take over a tag loaded by something else.
 const queue=(...args)=>{(queue.q??=[]).push(args)};
 win.clarity=queue;
 win.clarity('consentv2',consentPayload(true));
 const script=doc.createElement('script');
 script.async=true;
 script.src='https://www.clarity.ms/tag/'+id;
 doc.head.appendChild(script);
 return true;
}
