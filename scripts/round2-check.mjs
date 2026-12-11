import assert from 'node:assert/strict';
import {palettes} from '../src/palettes-data.js';
import {paint} from '../src/appearance.js';
const channels=h=>h.slice(1).match(/../g).map(x=>parseInt(x,16));
const hex=a=>'#'+a.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');
const mix=(a,b,p)=>hex(channels(a).map((x,i)=>x*(1-p)+channels(b)[i]*p));
const light=h=>channels(h).reduce((s,v,i)=>{const x=v/255;return s+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4)},0);
const ratio=(a,b)=>(Math.max(light(a),light(b))+.05)/(Math.min(light(a),light(b))+.05);
for(const p of palettes){
 const [name,rail,side,content,raised,,text,,accent,onAccent]=p;
 const style={setProperty(k,v){this[k]=v}},root={style,dataset:{},classList:{toggle(){}}};
 paint(root,palettes,name);
 const chrome=name==='Lantern Paper'?'#ede5db':side;
 for(const bg of [rail,chrome,content,raised,style['--ui-state-selected'],style['--ui-state-subtle'],style['--ui-state-pressed']]){
  assert(ratio(style['--ui-row-muted'],bg)>=4.5,name+' content muted '+bg);
  assert(ratio(style['--ui-outline-color'],bg)>=3,name+' focus '+bg);
 }
 for(const bg of [rail,chrome,content,raised])assert(ratio(style['--ui-essential-line'],bg)>=3,name+' border '+bg);
 assert(ratio(onAccent,accent)>=4.5,name+' action '+accent);
}
console.log('All nine offered palettes pass computed foreground, selection, focus and input-boundary contrast.');
