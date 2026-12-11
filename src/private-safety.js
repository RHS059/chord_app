export const safetyChoices=['Child safety','Harassment or threats','Privacy exposure','Something else'];
const byKey=new Map(safetyChoices.map((x,i)=>[x,['child_safety','harassment','privacy','other'][i]]));
const localAuthor='reid';
export function holdOwnContent(workspace,{channelId,threadId,postId,category,id,at,actor}){
 if(!byKey.has(category)||!id||!Number.isFinite(at)||actor!==localAuthor)return false;
 const channel=workspace.channels.find(c=>c.id===channelId);
 const thread=channel?.m.find(t=>t.id===threadId);
 const post=postId===threadId?thread:thread?.replies?.find(r=>r.id===postId);
 if(!post||post.by!==actor||post.safetyHeld===true)return false;
 post.safetyHeld=true;
 (workspace.safetyReceipts??=[]).unshift({id,channelId,threadId,postId,category:byKey.get(category),at,stage:'saved_on_this_browser'});
 return true;
}
export function holdOwnDraft(workspace,{category,id,at,actor}){
 if(!byKey.has(category)||!id||!Number.isFinite(at)||actor!==localAuthor)return false;
 (workspace.safetyReceipts??=[]).unshift({id,category:byKey.get(category),at,stage:'saved_on_this_browser',draft:true});
 return true;
}
export function visibleChannels(workspace){
 return (workspace.channels||[]).map(channel=>({...channel,m:channel.m.filter(t=>t.safetyHeld!==true).map(thread=>({
  ...thread,replies:(thread.replies||[]).filter(post=>post.safetyHeld!==true)
 }))}));
}
export function textExportWorkspace(workspace){
 return {...workspace,channels:visibleChannels(workspace)};
}
