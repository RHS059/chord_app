export function nonSampleWorkspace(saved,fallback){
 return saved?.sample===false&&Array.isArray(saved.channels)&&saved.channels.length?saved:fallback;
}
export const symbols=["thumb_up","favorite","rocket_launch","check_circle","visibility"];
export const symbolNames=["Like","Love","Rocket","Check","Seen"];
export const message=(id,by,time,text,extra={})=>({id,by,time,text,reactions:{},...extra});
