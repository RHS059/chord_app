export function calendarDay(date=new Date()){
 const d=new Date(date);
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
const dateOk=date=>{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return false;
 const parsed=new Date(date+'T12:00:00');
 return Number.isFinite(+parsed)&&calendarDay(parsed)===date;
};
export function eventTime(post){
 if(Number.isFinite(post?.createdAt)&&Number.isFinite(+new Date(post.createdAt)))return post.createdAt;
 if(!dateOk(post?.date)||typeof post?.time!=='string')return NaN;
 const hours=/^(\d{1,2}):(\d{2})(?:\s*([AP]M))?$/i.exec(post.time.trim());
 if(!hours)return NaN;
 let hour=Number(hours[1]);if(hours[3])hour=hour%12+(hours[3].toUpperCase()==='PM'?12:0);
 if(hour>23||Number(hours[2])>59)return NaN;
 return Date.parse(post.date+'T'+String(hour).padStart(2,'0')+':'+hours[2]+':00');
}
export function threadReplies(thread){
 const replies=thread.replies||[];
 if(!replies.every(reply=>Number.isFinite(eventTime(reply))))return replies;
 return [...replies].sort((a,b)=>eventTime(a)-eventTime(b));
}
export const lastActivity=thread=>threadReplies(thread).at(-1)||thread;
export function latestTimedActivity(thread){const update=typeof thread.updatedAt==='string'?Date.parse(thread.updatedAt):NaN;const posts=[thread,...(thread.replies||[]),...(Number.isFinite(update)?[{createdAt:update}]:[])];return posts.reduce((best,post)=>Number.isFinite(eventTime(post))&&(!best||eventTime(post)>=eventTime(best))?post:best,null)||lastActivity(thread);}
export function orderThreads(items){
 return items.map((thread,i)=>({thread,i,ms:eventTime(latestTimedActivity(thread))})).sort((x,y)=>{
  if(Number.isFinite(x.ms)&&Number.isFinite(y.ms))return y.ms-x.ms||y.i-x.i;
  if(Number.isFinite(x.ms)!==Number.isFinite(y.ms))return Number.isFinite(x.ms)?-1:1;
  return y.i-x.i;
 }).map(x=>x.thread);
}
export function previewFor(thread,limit=110){
 const source=lastActivity(thread)?.text||thread.preview||'';
 const text=source.replace(/\s+/g,' ').trim();
 return text.length>limit?text.slice(0,limit-1).trimEnd()+'…':text;
}
const diffDays=(day,now)=>{const a=calendarDay(now).split('-').map(Number),b=day.split('-').map(Number);return Math.round((Date.UTC(a[0],a[1]-1,a[2])-Date.UTC(b[0],b[1]-1,b[2]))/86400000);};
export function dayLabel(day,now=new Date()){
 if(!dateOk(day))return day==='Yesterday'?'Yesterday':'Earlier';
 const d=diffDays(day,now);
 if(d===0)return 'Today'; if(d===1)return 'Yesterday';
 return new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric',...(day.slice(0,4)===calendarDay(now).slice(0,4)?{}:{year:'numeric'})}).format(new Date(day+'T12:00:00'));
}
export function timestampFor(post,now=new Date()){
 const ms=eventTime(post);
 if(!Number.isFinite(ms))return {label:post?.time||'',title:post?.time?'Time recorded without a date':undefined};
 const value=new Date(ms),days=diffDays(calendarDay(value),now);
 const formatter=fmt=>new Intl.DateTimeFormat(undefined,fmt).format(value);
 const label=days===0?formatter({hour:'numeric',minute:'2-digit'}):days===1?'Yesterday':days>=2&&days<=7?formatter({weekday:'short'}):formatter({month:'short',day:'numeric'});
 return {label,title:formatter({year:'numeric',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'}),dateTime:value.toISOString()};
}
export const activityLabel=(thread,now=new Date())=>timestampFor(latestTimedActivity(thread),now).label;
export function avatarTint(key){
 const seeded={reid:0,mira:1,lina:2,jordan:3};
 if(Object.hasOwn(seeded,key))return seeded[key];
 let h=0;for(const c of String(key))h=(Math.imul(h,31)+c.codePointAt(0))|0;
 return (h>>>0)%6;
}
export function anchorSample(threads,now=Date.now()){
 const dated=[...threads,...threads.flatMap(t=>t.replies||[])].filter(x=>Number.isFinite(eventTime(x)));
 const updates=threads.map(t=>Date.parse(t.updatedAt||'')).filter(Number.isFinite);
 const latest=Math.max(...dated.map(eventTime),...updates);
 if(!Number.isFinite(latest))return;
 const offset=now-600000-latest;
 for(const post of dated){const epoch=eventTime(post)+offset,date=new Date(epoch);post.createdAt=epoch;post.date=calendarDay(date);post.time=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(date);}
 for(const t of threads){
  const prior=Date.parse(t.updatedAt||'');
  if(Number.isFinite(prior))t.updatedAt=new Date(prior+offset).toISOString();
  const closed=eventTime({date:t.closedDate,time:t.closedAt});
  if(Number.isFinite(closed)){const dt=new Date(closed+offset);t.closedDate=calendarDay(dt);t.closedAt=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(dt);}
 }
}
