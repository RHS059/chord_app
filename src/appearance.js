// Keep the pre-paint script and React in lockstep: all three functions are pure or receive their environment.
export const APPEARANCE='chord.appearance.v1';
export const MEDIA='(prefers-color-scheme: dark)';
export function readChoice(read, available) {
  const known=name=>typeof name==='string'&&available.some(row=>row[0]===name);
  const legacy=read('dotcord.prototype.palette');
  const saved=read('chord.appearance.v1');
  if (saved && ['system','light','dark'].includes(saved.mode)) {
    return { mode:saved.mode, dark:known(saved.dark)&&saved.dark!=='Lantern Paper'?saved.dark:'Lantern Ink' };
  }
  if (known(legacy)) return {mode:legacy==='Lantern Paper'?'light':'dark',dark:legacy==='Lantern Paper'?'Lantern Ink':legacy};
  const old=read('dotcord.prototype.data.v1');
  return old && old.appearanceVersion!==1 ? {mode:'dark',dark:old.sample===false?'Lantern Ink':'Sunset'} : {mode:'system',dark:'Lantern Ink'};
}
export function effective(choice,osDark) {
  return choice.mode==='light'||(choice.mode==='system'&&!osDark)?'Lantern Paper':choice.dark;
}
export function paint(root,available,name) {
  const p=available.find(row=>row[0]===name)||available.find(row=>row[0]==='Lantern Ink');
  ['rail','side','main','surface','line','text','muted','accent','ink'].forEach((k,i)=>root.style.setProperty('--'+k,p[i+1]));
  const light=name==='Lantern Paper';
  // Keep all stored palettes and select only enough token adjustment to pass
  // contrast on the actual mixes used by the UI, not just isolated swatches.
  const channels=h=>h.slice(1).match(/../g).map(x=>parseInt(x,16));
  const hex=c=>'#'+c.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');
  const mix=(a,b,pct)=>hex(channels(a).map((x,i)=>x*(1-pct)+channels(b)[i]*pct));
  const luminance=h=>channels(h).reduce((sum,v,i)=>{const x=v/255;return sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);},0);
  const ratio=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
  const [rail,side,content,raised,line,foreground,muted,accent]=p.slice(1);
  const enough=(base,tint,strength)=>{for(let i=10;i>=0;i--){const bg=mix(base,tint,strength*i/10);if(ratio(foreground,bg)>=4.55)return bg;}return base;};
  const chrome=light?'#ede5db':side, selected=enough(raised,accent,.16), subtle=enough(content,foreground,.08), pressed=enough(raised,foreground,.14);
  const nav=[.15,.27,.34].map(f=>mix(chrome,accent,f));
  const inputFill=enough(content,foreground,light?.025:.045);
  const badgeFill=enough(raised,foreground,light?.095:.13);
  const inactiveFill=enough(content,foreground,light?.06:.08);
  const compatibility=[rail,chrome,content,raised,selected,subtle,pressed,...nav,inputFill,badgeFill,inactiveFill,
    ...(light?['#eee5db','#e3d7ca']:name==='Lantern Ink'?['#342b26','#44362c']:[])];
  root.style.setProperty('--ui-input-fill',inputFill);
  root.style.setProperty('--ui-neutral-badge-fill',badgeFill);
  root.style.setProperty('--ui-inactive-control-fill',inactiveFill);
  root.style.setProperty('--ui-state-selected',selected);
  root.style.setProperty('--ui-state-subtle',subtle);
  root.style.setProperty('--ui-state-pressed',pressed);
  const adjust=(start,min,surfaces)=>{for(let i=0;i<=20;i++){const x=mix(start,foreground,i/20);if(surfaces.every(bg=>ratio(x,bg)>=min))return x;}return foreground;};
  root.style.setProperty('--ui-row-muted',adjust(muted,4.7,compatibility));
  root.style.setProperty('--ui-outline-color',adjust(accent,3.15,compatibility));
  root.style.setProperty('--ui-essential-line',adjust(light?'#77706a':name==='Lantern Ink'?'#8c8178':line,3.15,compatibility));
  root.style.setProperty('--ui-separator',adjust(light?'#bfb6ab':name==='Lantern Ink'?'#544c45':line,1.55,[rail,chrome,content,raised]));
  root.style.setProperty('--ui-response-mark',adjust(light?'#ca4800':'#ffac54',3.1,compatibility));

  root.dataset.scheme=light?'light':'dark';root.dataset.palette=p[0];
  root.classList.toggle('dark',!light);
  root.style.colorScheme=light?'light':'dark';
  root.style.backgroundColor=p[3];
}
export function headScript(available) {
 const js='('+readChoice.toString()+')',resolve='('+effective.toString()+')',apply='('+paint.toString()+')';
 return `(()=>{const rows=${JSON.stringify(available)},read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};const c=${js}(read,rows);const root=document.documentElement;const os=typeof matchMedia==="function"&&matchMedia("(prefers-color-scheme: dark)").matches;${apply}(root,rows,${resolve}(c,os));})()`;
}
