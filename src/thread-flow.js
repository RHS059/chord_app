const escapePattern=text=>String(text).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const resultValues=new Set(['accepted','changes_requested']);
export function latestResult(thread){
  return [...(thread?.replies||[])].reverse().find(reply=>reply.resultPost===true||reply.demoResult===true)??null;
}
export function reviewFor(thread){
  const result=latestResult(thread);
  return result&&thread.resultReview?.postId===result.id?thread.resultReview:null;
}
export function setResultReview(thread,postId,verdict,actor,at){
  if(!resultValues.has(verdict)||!actor||!Number.isFinite(at)||latestResult(thread)?.id!==postId)return false;
  // A decision for an older version never carries forward to a new result.
  if(reviewFor(thread)?.verdict===verdict)return false;
  thread.resultReview={postId,verdict,actor,at};
  (thread.reviewHistory??=[]).push({...thread.resultReview});
  return true;
}
export function needsAttention(thread,handle){
  if(!handle)return [];
  const posts=[thread,...(thread.replies||[])];
  const mention=new RegExp('(^|[^a-z0-9._%+@-])@'+escapePattern(handle)+'(?![a-z0-9-])','i');
  const found=[];
  if(thread.unread&&posts.some(p=>p.by!==handle&&mention.test(p.text||'')))found.push('Mention');
  if(thread.status==='Open'&&posts.some(p=>p.task?.steps?.some(step=>step.status==='blocked'&&step.blockedOn===handle)))found.push('Blocked on you');
  const result=latestResult(thread);
  if(result&&(result.requestedReviewer??thread.by)===handle&&!reviewFor(thread))found.push('Review result');
  return found;
}
export function takeOut(channel,threadId,postId){
  if(threadId===postId){
    const index=channel.m.findIndex(t=>t.id===threadId);
    if(index<0)return null;
    return {threadId,index,removed:channel.m.splice(index,1)[0],kind:'thread'};
  }
  const t=channel.m.find(t=>t.id===threadId);
  const index=t?.replies?.findIndex(p=>p.id===postId)??-1;
  if(index<0)return null;
  return {threadId,index,removed:t.replies.splice(index,1)[0],kind:'reply'};
}
export function putBack(channel,tombstone){
  if(!channel||!tombstone)return false;
  const {kind,threadId,removed,index}=tombstone;
  const items=kind==='thread'?channel.m:channel.m.find(t=>t.id===threadId)?.replies;
  if(!items||items.some(post=>post.id===removed.id))return false;
  items.splice(Math.min(index,items.length),0,removed);
  return true;
}
