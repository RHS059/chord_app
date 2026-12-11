import assert from 'node:assert/strict';
import {paint} from '../src/appearance.js';
import {palettes} from '../src/palettes-data.js';
import {latestResult,reviewFor,setResultReview,needsAttention,takeOut,putBack} from '../src/thread-flow.js';
const rgb=h=>h.slice(1).match(/../g).map(x=>parseInt(x,16)/255);
const mix=(a,b,p)=>rgb(a).map((x,i)=>(Math.round((x*(1-p)+rgb(b)[i]*p)*255)/255));
const L=xs=>xs.map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);
const cr=(a,b)=>{a=L(a);b=L(b);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
for(const [name,rail,side,main,raised,,text,,accent] of palettes){
 const style={setProperty(k,v){this[k]=v}};paint({style,dataset:{},classList:{toggle(){}}},palettes,name);
 const chrome=name==='Lantern Paper'?'#ede5db':side;
 const solids=[rail,chrome,main,raised,...['selected','subtle','pressed'].map(k=>style['--ui-state-'+k]),style['--ui-input-fill'],style['--ui-neutral-badge-fill'],style['--ui-inactive-control-fill']];
 assert.equal(new Set(solids.slice(-3)).size,3);
 for(const bg of [...solids.map(rgb),...[.15,.27,.34].map(p=>mix(chrome,accent,p))]){
  for(const token of ['--ui-essential-line','--ui-outline-color','--ui-response-mark'])assert(cr(rgb(style[token]),bg)>=3,name+' '+token);
  assert(cr(rgb(style['--ui-row-muted']),bg)>=4.5,name+' muted');
  assert(cr(rgb(text),bg)>=4.5,name+' text');
 }
 for(const bg of [rail,chrome,main,raised])assert(cr(rgb(style['--ui-separator']),rgb(bg))>=1.5,name+' separator');
}
const t={id:'t',by:'reid',status:'Open',unread:1,replies:[{id:'m',by:'alice',text:'@reid check this'},{id:'b',by:'agent',task:{steps:[{status:'blocked',blockedOn:'reid'}]}},{id:'r',by:'agent',resultPost:true}]};
assert.deepEqual(needsAttention(t,'reid'),['Mention','Blocked on you','Review result']);
assert.equal(latestResult(t).id,'r');
assert.equal(setResultReview(t,'m','accepted','Reviewer',100),false);
assert.equal(setResultReview(t,'r','changes_requested','Reviewer',100),true);
assert.equal(reviewFor(t).verdict,'changes_requested');
assert.equal(t.status,'Open');
assert.equal(setResultReview(t,'r','accepted','Reviewer',101),true);
assert.equal(setResultReview(t,'r','accepted','Reviewer',102),false);
assert.equal(t.reviewHistory.length,2);
t.replies.push({id:'r2',by:'agent',resultPost:true});assert.equal(reviewFor(t),null);
t.replies[0].text='@reid-team @reid2 reid@example.org';assert.deepEqual(needsAttention(t,'reid'),['Blocked on you','Review result']);
const ch={m:[t]};
const m=takeOut(ch,'t','m');assert.equal(t.replies.some(r=>r.id==='m'),false);
assert.equal(putBack(ch,m),true);assert.equal(t.replies[0].id,'m');assert.equal(putBack(ch,m),false);
const whole=takeOut(ch,'t','t');assert.equal(ch.m.length,0);assert.equal(putBack(ch,m),false);
assert.equal(putBack(ch,whole),true);assert.equal(ch.m[0],t);
console.log('Nine theme state suites plus scoped result, attention and undo behavior passed.');
