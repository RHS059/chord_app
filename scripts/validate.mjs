import { readFileSync,existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import {palettes} from '../src/palettes-data.js'
const components=JSON.parse(readFileSync('components.json','utf8'))
assert.equal(components.style,'new-york')
for(const n of ['tabs','dialog','alert-dialog','popover','command','tooltip','badge','avatar','scroll-area','table','select']){
 assert(existsSync('src/components/ui/'+n+'.tsx'), n)
 assert(['src/main.jsx','src/components/workspace-settings.jsx'].some(p=>readFileSync(p,'utf8').includes('@/components/ui/'+n)),n)
}
assert.equal(palettes.length,9)
function l(hex){const r=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return r[0]*.2126+r[1]*.7152+r[2]*.0722}
function c(a,b){let x=l(a),y=l(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
for (const [name,rail,side,main,surface,,text,muted,accent,ink] of palettes){
 for(const bg of [rail,side,main,surface]) for(const fg of [text,muted]) assert(c(bg,fg)>=4.5,name)
 assert(c(accent,ink)>=4.5,name)
}
console.log('shadcn/ui New York component imports verified; 81 contrast pairs pass 4.5:1.')

const {normalizeThreadChannels}=await import('../src/thread-channel.js')
const {fixture}=await import('../src/fixture.js')
const {PRODUCT_NAME, normalizeWorkspaceBrand}=await import('../src/brand.js')
assert.equal(PRODUCT_NAME,'Chord')
assert.equal(fixture.name,PRODUCT_NAME)
assert(readFileSync('index.html','utf8').includes('<title>Chord</title>'))
const legacy={name:'Dotcord',channels:fixture.channels}
const branded=normalizeWorkspaceBrand(legacy)
assert.equal(branded.name,PRODUCT_NAME)
assert.equal(branded.channels,legacy.channels)
assert.equal(normalizeWorkspaceBrand({name:'Design team'}).name,'Design team')
assert.equal(normalizeWorkspaceBrand({...branded,name:'Dotcord'}).name,'Dotcord')
console.log('Chord branding upgrades the old default and preserves existing workspace data.')
const ids=(data)=>data.channels.flatMap(c=>c.m.flatMap(m=>[m.id,...(m.replies||[]).map(r=>r.id)])).sort()
const normalized=normalizeThreadChannels(fixture)
assert(normalized.channels.every(c=>c.m.every(m=>m.title&&m.status&&Array.isArray(m.replies))))
assert.deepEqual(ids(normalized),ids(fixture),'Local posts and links are preserved')
assert.deepEqual(normalizeThreadChannels(normalized),normalized,'Upgrade can be run again without duplicating posts')
assert.equal(normalized.channels[0].m.length,8)
console.log('Thread-only migration preserves messages and can be reapplied safely.')
const {beginDemo,taskSnapshot,demoDuration,sampleRun}=await import('../src/agent-task.js')
const run=beginDemo(10000)
assert.deepEqual(taskSnapshot(run,10000).milestones.map(s=>s.status),['active','pending','pending'])
assert.equal(taskSnapshot(run,10000+demoDuration).completed,1)
assert.equal(taskSnapshot(run,10000+2*demoDuration).active.id,'summary')
assert.equal(taskSnapshot(run,10000+3*demoDuration).status,'Complete')
assert.equal(taskSnapshot(sampleRun,0).ticking,false)
assert.equal(taskSnapshot({steps:[{status:'blocked'}]},0).status,'Blocked')
console.log('Agent progress covers start, milestone advance, completion and blocked status.')
const warning=beginDemo(10,'warning');
assert.equal(taskSnapshot(warning,10+2*demoDuration).status,'Working with warning')
assert.equal(taskSnapshot(warning,10+3*demoDuration).status,'Complete with warning')
const failure=beginDemo(10,'error');
const stopped=taskSnapshot(failure,10+30*demoDuration)
assert.equal(stopped.status,'Failed')
assert.deepEqual(stopped.milestones.map(x=>x.status),['complete','failed','not-run'])
assert.equal(stopped.ticking,false)
assert.deepEqual(taskSnapshot(beginDemo(20,'success',1),20).milestones.map(x=>x.status),['complete','active','pending'])
console.log('Warning continues, failure halts later work, and retry preserves completed steps.')
const {searchSettings}=await import('../src/settings-index.js')
assert.equal(searchSettings('OAuth provider',true).length,0)
assert.equal(searchSettings('OAuth provider',false).length,0)
assert.equal(searchSettings('test wake',false)[0].id,'test-wake')
assert.equal(searchSettings('revoke receiver',true).length,0)
assert.equal(searchSettings('rename workspace',false).length,0)
assert.equal(searchSettings('temptest',true,{temptest:['Temptest','hub','Dot']})[0].id,'agent-temptest')
console.log('Settings search routes to controls and filters owner-only results.')
assert.equal(searchSettings('receiver pairing',true).length,0)
const css=readFileSync('src/workspace.css','utf8')
assert.match(css,/\.copy\{[^}]*font-size:14px;line-height:20px/)
assert.match(readFileSync('src/theme.css','utf8'),/--spacing:\s*4px/)
for(const match of css.matchAll(/(?:^|[;{])\s*((?:margin|padding|gap|row-gap|column-gap|inset|scroll-margin)[-\w]*):([^;}]+)/g)){
 for(const size of match[2].matchAll(/(-?(?:\d*\.)?\d+)px/g))assert.equal(Number(size[1])%4,0,match[1]+': '+match[2])
}
console.log('Default message typography and explicit workspace spacing match the design grid.')
const {readOpening,plainOpening}=await import('../src/rich-thread.js')
assert.equal(readOpening(JSON.stringify(plainOpening(''))).error,'Add text to start the thread. Chord does not accept attachments.')
assert.equal(readOpening(JSON.stringify(plainOpening('x'.repeat(4001)))).error,'Keep the opening post to 4,000 characters.')
const richer={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Formatted opening',marks:[{type:'bold'},{type:'link',attrs:{href:'https://example.com/reference'}}]}]},{type:'image',attrs:{src:'dotcord-image:30ce3550-c0f8-4c9d-abe8-f652b588e6ad',alt:'Reference'}},{type:'image',attrs:{src:'https://example.com/track.png'}},{type:'paragraph',content:[{type:'text',text:'Untrusted link',marks:[{type:'link',attrs:{href:'javascript:alert(1)'}}]}]}]};
const parsed=readOpening(JSON.stringify(richer))
assert.deepEqual(parsed.links,[{url:'https://example.com/reference'}])
assert.equal(parsed.doc.content.filter(n=>n.type==='image').length,0)
assert(!JSON.stringify(parsed).includes('dotcord-image:'))
assert.match(parsed.text,/Formatted opening/)
assert(!JSON.stringify(parsed).includes('javascript:'))
console.log('Rich thread posts preserve formatting and exclude uploaded and remote images.')

const {semantic}=await import('../src/semantic.js')
for(const [key,{ink,surface}] of Object.entries(semantic)){
 assert(c(ink,surface)>=4.5,key+' semantic text contrast')
 for(const [suffix,hex] of [['ink',ink],['surface',surface]])assert(css.includes('--'+key+'-'+suffix+':'+hex.toLowerCase()),key+' CSS tokens match')
}
assert.equal(taskSnapshot(beginDemo(10000,'success',0,true),10000).status,'Acknowledged')
assert.equal(taskSnapshot(beginDemo(10000,'success',0,true),10700).status,'Working')
assert(!searchSettings('wake token',false).length,'Member cannot discover owner token controls')
assert(searchSettings('starter prompt',false).some(x=>x.id==='agent-prompt'))
assert(searchSettings('erase browser',false).some(x=>x.id==='erase-browser'))
const imageOnly={type:'doc',content:[{type:'image',attrs:{src:'dotcord-image:30ce3550-c0f8-4c9d-abe8-f652b588e6ad',alt:''}}]}
assert.match(readOpening(JSON.stringify(imageOnly)).error,/does not accept attachments/)
console.log('Semantic contrast, acknowledgement, settings access and image-only rejection verified.')

const {eraseBrowserData,browserExportRecord,DATA,THEME}=await import('../src/local-data.js')
const snapshot=browserExportRecord({channels:[{m:[{opening:richer}]}],images:[{type:'image/png',content:'data:image/png;base64,example'}]},'Lantern Paper',{})
assert.equal(snapshot.version,2)
assert(!JSON.stringify(snapshot).includes('dotcord-image:'))
assert(!JSON.stringify(snapshot).includes('example.com/track.png'))
assert(!JSON.stringify(snapshot).includes('data:image/png'))
assert(JSON.stringify(snapshot).includes('Formatted opening'))
const fakeItems = new Map([[DATA,'stored threads'],[THEME,'stored theme'],['chord.appearance.v1','stored choice'],['other-app','keep']])
const fakeImages = new Set(['referenced image','orphan image'])
let failClear=true
globalThis.localStorage={removeItem:key=>fakeItems.delete(key),getItem:key=>fakeItems.get(key)??null}
globalThis.indexedDB={open(){
 const request={result:{transaction(){
  const tx={objectStore:()=>({clear(){queueMicrotask(()=>{
   if(failClear)tx.onabort();else{fakeImages.clear();tx.oncomplete()}
  })}})}
  return tx
 }}}
 queueMicrotask(()=>request.onsuccess())
 return request
}}
await assert.rejects(eraseBrowserData)
assert(fakeItems.has(DATA),'Do not erase metadata when image transaction fails')
failClear=false
await eraseBrowserData()
assert.deepEqual([...fakeItems.keys()],['other-app'])
assert.equal(fakeImages.size,0)
console.log('Browser erasure waits for the image transaction and preserves unrelated storage.')

const {newWorkspace,validAgent,START_THEME}=await import('../src/first-run.js')
const fresh=newWorkspace()
assert.deepEqual(fresh.channels.map(channel=>[channel.name,channel.m.length]),[['workspace',0]])
assert.deepEqual(fresh.agents,{})
assert.equal(fresh.setupStep,0)
assert(palettes.some(p=>p[0]===START_THEME))
assert.equal(validAgent({name:'Reviewer',handle:'review-agent',organization:'Review Lab',provider:'Other'}),'')
assert(validAgent({name:'Reviewer',handle:'review-agent',organization:'',provider:'Other'}))
const iconSource=readFileSync('src/components/icon.jsx','utf8')
for(const id of ['tag','inventory_2','push_pin','smart_toy','link','check'])assert(new RegExp('\\b'+id+':').test(iconSource),'mapped icon '+id)
console.log('Empty workspace, first-run inputs and channel icon mappings verified.')

const desktopPolish=readFileSync('src/workspace-polish.css','utf8');
assert.match(desktopPolish,/--ui-header:52px/);
assert.match(desktopPolish,/\.shell \.message \.copy\{font-size:15px;line-height:1\.5/);
assert.match(desktopPolish,/grid-template-columns:256px minmax\(0,1fr\) clamp\(420px,34vw,480px\)/);
assert.match(desktopPolish,/\.composer-input\{[^}]*resize:none/);
assert.match(desktopPolish,/\[data-slot=scroll-area-viewport\]\{scrollbar-gutter:stable/);
const {threadReplies,previewFor,dayLabel,activityLabel}=await import('../src/ui-polish.js');
const dated={title:'Check ordered posts',replies:[{id:'late',text:'One verified result',date:'2026-12-11',createdAt:1765439100000},{id:'early',text:'Accepted',date:'2026-12-11',createdAt:1765439000000}]};
assert.deepEqual(threadReplies(dated).map(r=>r.id),['early','late']);
assert.equal(previewFor(dated),'One verified result');
assert.equal(dayLabel('unknown'),'Earlier');
assert.equal(activityLabel({time:'09:08',replies:[]}),'09:08');
assert(fixture.channels.flatMap(x=>x.m).filter(t=>t.title).length>=8);
console.log('UI polish tokens, chronology, preview metadata and opt-in sample size verified.');
const {orderThreads,timestampFor,latestTimedActivity,avatarTint}=await import('../src/ui-polish.js')
const clockNow=new Date(2026,11,11,13)
assert.equal(timestampFor({date:'2026-12-10',time:'09:42'},clockNow).label,'Yesterday');
assert.match(timestampFor({date:'2026-12-11',time:'09:42'},clockNow).label,/09:42|9:42/);
assert.equal(timestampFor({date:'2026-13-02',time:'09:42'},clockNow).title,'Time recorded without a date');
assert.doesNotThrow(()=>timestampFor({createdAt:Number.MAX_VALUE,time:950},clockNow));
assert.deepEqual(orderThreads([{id:'old',date:'2026-12-11',time:'08:30'},{id:'new',date:'2026-12-11',time:'11:00',replies:[{time:'Earlier'}]}]).map(x=>x.id),['new','old']);
assert.equal(latestTimedActivity({date:'2026-12-10',time:'09:20',updatedAt:'2026-12-12T09:32:00Z'}).createdAt,Date.parse('2026-12-12T09:32:00Z'));
assert.equal(avatarTint('mira'),avatarTint('mira'));assert(new Set(['mira','rowan','lina','jordan'].map(avatarTint)).size>1);
assert(!JSON.stringify(fixture).includes('Review the standalone chat'));
console.log('Round 2 timeline, safe legacy parsing, deterministic tints and content verified.');
