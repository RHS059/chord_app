import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {palettes} from '../src/palettes-data.js';
const css=readFileSync('src/workspace-round3.css','utf8');
const rgb=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255);
const luminance=rgb=>rgb.map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
const mix=(a,b,t)=>rgb(a).map((x,i)=>x*t+rgb(b)[i]*(1-t));
const token=(name,pattern)=>[...css.matchAll(new RegExp('--'+name+':('+pattern+')','g'))].map(m=>m[1]);
const avatar=token('avatar-color','#[0-9a-f]{6}');
assert.equal(avatar.length,6);
for(const fill of avatar)assert(contrast(rgb(fill),[1,1,1])>=4.5,fill+' initial contrast');
const [light,dark]=token('response-color','#[0-9a-f]{6}');
for(const [name,,side,,, ,text,,accent] of palettes){
 const row=palettes.find(p=>p[0]===name)[4];
 const state=(percent)=>mix(accent,side,percent);
 for(const p of [.15,.27,.34])assert(contrast(rgb(text),state(p))>=4.5,name+' sidebar state '+p);
 assert(contrast(rgb(name==='Lantern Paper'?light:dark),rgb(row))>=3,name+' response dot');
}
console.log('Six vibrant avatar colors and channel/response contrast in nine palettes verified.');
