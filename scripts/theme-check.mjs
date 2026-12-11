import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {readChoice,effective,headScript} from '../src/appearance.js';
import {palettes} from '../src/palettes-data.js';
const legacy='dotcord.prototype.palette',current='chord.appearance.v1',data='dotcord.prototype.data.v1';
const read=obj=>readChoice(k=>obj[k],palettes);
assert.deepEqual(read({}),{mode:'system',dark:'Lantern Ink'});
assert.equal(effective(read({[data]:{appearanceVersion:1}}),false),'Lantern Paper');
assert.equal(effective(read({[data]:{sample:true}}),false),'Sunset');
assert.equal(effective(read({[data]:{sample:false}}),false),'Lantern Ink');
assert.equal(effective(read({[current]:{mode:'dark',dark:'__proto__'}}),false),'Lantern Ink');
for(const [name] of palettes.filter(p=>p[0]!=='Lantern Paper')){
 const previous={[legacy]:name};
 assert.equal(effective(read(previous),false),name);
 assert.equal(effective(read({...previous,[current]:{mode:'light',dark:name}}),true),'Lantern Paper');
 assert.equal(effective(read({...previous,[current]:{mode:'system',dark:name}}),true),name);
 assert.equal(effective(read({...previous,[current]:{mode:'system',dark:name}}),false),'Lantern Paper');
}
const html=readFileSync('dist/index.html','utf8');
assert(html.indexOf('<script>')<html.indexOf('rel="stylesheet"'),'Synchronous appearance must precede CSS');
const built=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function prepaint(raw,os){
 const style={setProperty(k,v){this[k]=v}},root={style,dataset:{},classList:{toggle(){}}};
 runInNewContext(built,{localStorage:{getItem:k=>raw[k]??null},matchMedia:()=>({matches:os}),document:{documentElement:root}});
 return {palette:root.dataset.palette,scheme:root.dataset.scheme,main:style['--main'],native:style.colorScheme};
}
assert.equal(prepaint({},false).palette,'Lantern Paper');assert.equal(prepaint({},true).palette,'Lantern Ink');
assert.equal(prepaint({[legacy]:JSON.stringify('Acid')},false).palette,'Acid');
assert.equal(prepaint({[current]:'broken JSON'},false).palette,'Lantern Paper');
assert.deepEqual(prepaint({[current]:JSON.stringify({mode:'light',dark:'Sunset'})},true),{palette:'Lantern Paper',scheme:'light',main:'#f8f4ee',native:'light'});
assert.equal(typeof headScript(palettes),'string');
const C=readFileSync('src/workspace.css','utf8');
const rgb=h=>h.match(/[a-f0-9]{2}/gi).map(s=>Number.parseInt(s,16)/255).map(s=>s<=.04045?s/12.92:((s+.055)/1.055)**2.4);
const L=h=>rgb(h).reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>(Math.max(L(a),L(b))+.05)/(Math.min(L(a),L(b))+.05);
const get=(css,v)=>css.match(new RegExp('--'+v+':(#[0-9a-f]{6})','i'))[1];
for(const [name,selector] of [['Lantern Ink',':root[data-palette="Lantern Ink"]'],['Lantern Paper',':root[data-scheme=light]']]){
 const block=C.slice(C.indexOf(selector)).split('}')[0];
 const [_,rail,side,main,raised,line,text,quiet,cta,onCTA]=palettes.find(p=>p[0]===name);
 const bases=[rail,side,main,raised,get(block,'hover'),get(block,'pressed')];
 for(const bg of bases){for(const ink of [quiet,text])assert(ratio(ink,bg)>=4.5,name+' text '+bg);assert(ratio(get(block,'focus'),bg)>=3,name+' focus '+bg);}
 for(const bg of [cta,get(block,'action-hover'),get(block,'action-pressed')])assert(ratio(onCTA,bg)>=4.5,name+' button '+bg);
 for(const bg of [rail,side,main,raised])assert(ratio(get(block,'control-line'),bg)>=3,name+' control border '+bg);
 if(name==='Lantern Paper')for(const state of ['acknowledged','safe','warning','error'])assert(ratio(get(block,state+'-ink'),get(block,state+'-surface'))>=4.5,state+' Paper badge');
}
console.log('All 8 legacy palettes preserved; OS switching, new and existing workspaces, invalid preferences, pre-paint parity and paired semantic/interaction contrast passed.');
