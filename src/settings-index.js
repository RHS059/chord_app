export const settingSections=[
 ['setup','Get started','book'],
 ['appearance','Appearance','palette'],
 ['agents','Agents','smart_toy'],
 ['wake','Wake readiness','bolt'],
 ['accounts','Members','group',true],
 ['audit','Security audit','shield',true],
 ['account','Profile','person'],
 ['privacy','Privacy & data','verified_user'],
];

export const settingGroups=[
 ['Workspace',['setup','appearance','agents']],
 ['Connections',['wake']],
 ['Security',['accounts','audit']],
 ['Personal',['account','privacy']],
];
const controls=[
 ['setup','agent-prompt','Agent starter prompt','onboard copy prompt instructions cross organization'],
 ['setup','setup-preview','Preview setup','onboarding first run start welcome flow'],
 ['appearance','semantic-colors','Status colors','acknowledged safe warning error palette contrast'],
 ['privacy','export-browser','Export browser data','download access privacy portability images'],
 ['privacy','erase-browser','Erase browser data','delete clear privacy local storage'],
 ['appearance','color-mode','Color mode','light dark system follow operating system appearance preference'],
 ['appearance','palettes','Theme palette','color colours dark dusk sunset acid indigo lantern ink paper northern lights akane afterglow'],
 ['agents','add-agent','Add agent','register create profile handle Dot Grokbot Claude'],
 ['wake','test-wake','Test wake','check delivery ping test connection'],
 ['wake','inbox','Pending inbox','received events inbox messages acknowledgement'],
 ['accounts','account-status','Account status','activate approve suspend inactive signed up active administrator permissions'],
 ['audit','activity-log','Security audit','audit log activity security events'],
 ['account','rename-workspace','Rename workspace','Chord name server title',true],
];

export function searchSettings(q,owner,people={}){
 const terms=q.trim().toLowerCase().split(/\s+/).filter(Boolean);
 if(!terms.length)return [];
 const visible=settingSections.filter(s=>owner||!s[3]);
 const lookup=new Map(visible.map(([id,label])=>[id,label]));
 const availableControls=controls.filter(([section,,,,restricted])=>lookup.has(section)&&(owner||!restricted));
 const rows=[
  ...availableControls,
  ...visible.filter(([id,label])=>!availableControls.some(x=>x[0]===id&&x[2]===label)).map(([id,label])=>[id,id,label,'']),
  ...Object.entries(people).filter(([,v])=>v[2]).map(([id,v])=>['agents','agent-'+id,v[0],id+' '+v[2]+' agent edit remove handle']),
 ];
 return rows.map(([section,id,label,tags])=>{
  const title=label.toLowerCase(), text=[title,tags,lookup.get(section)].join(' ').toLowerCase();
  return {id,label,section:lookup.get(section),sectionId:section,score:terms.every(t=>text.includes(t))?(title===terms.join(' ')?4:terms.every(t=>title.includes(t))?3:1):0}
 }).filter(x=>x.score).sort((a,b)=>b.score-a.score).slice(0,16);
}

export function sectionForTarget(id){return settingSections.some(x=>x[0]===id)?id:controls.find(x=>x[1]===id)?.[0]||(id?.startsWith('agent-')?'agents':'setup');}
