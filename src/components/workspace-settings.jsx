import {NativeWakePanel,useNativeWake} from './native-wake-panel'
import React,{useState} from 'react'
import {Button} from '@/components/ui/button'
import {Badge} from '@/components/ui/badge'
import {Table,TableBody,TableCell,TableHead,TableHeader,TableRow} from '@/components/ui/table'
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select'
import {palettes} from '../palettes-data'
import {EmptyState} from './first-run'
import {AgentSetup,PrivacyControls,SemanticLegend} from './setup-and-privacy'
import {SemanticBadge} from './semantic-badge'
import {settingSections,settingGroups} from '../settings-index'
import {Icon} from './icon'
import {ModePicker} from './mode-picker'
const target=(id)=>({id:'setting-'+id,tabIndex:-1,'data-settings-target':''});
export function SettingsSidebar({owner,active,onSelect,onBack}){
 const permitted=new Map(settingSections.filter(s=>owner||!s[3]).map(s=>[s[0],s]));
 return <nav className="settings-side-nav" aria-label="Settings sections"><Button variant="ghost" className="back-workspace" onClick={onBack}><Icon name="arrow_back"/>Back to workspace</Button>{settingGroups.map(([group,ids])=>{
  const sections=ids.map(id=>permitted.get(id)).filter(Boolean);
  return sections.length>0&&<div key={group} className="side-setting-group"><div className="nav-heading">{group}</div>{sections.map(([id,label,icon])=><Button key={id} variant="ghost" className="channel justify-start" aria-current={active===id?'page':undefined} onClick={()=>onSelect(id)}><Icon name={icon}/>{label}</Button>)}</div>;
 })}</nav>;
}
export function WorkspaceSettings({dotcordImport,active,data,theme,choice,setMode,appearanceError,palette,gradients,people,owner,role,setRole,change,open,agent,onErase,onClearImages,onDemo,onSetupPreview,jump,IconButton}) {
 const [nativeWake,refreshWake]=useNativeWake();
 const [wakeAgent,setWakeAgent]=useState('temptest'),[test,setTest]=useState({state:'idle'}),[signedIn,setSignedIn]=useState(true)
 const agents=Object.entries(people).filter(([,v])=>v[2]);
 const importedDestinations=new Map((dotcordImport?.destinations||[]).map(d=>[d.id,d.name]));
 const importedAgentDestinations=new Map((dotcordImport?.agents||[]).map(a=>[a.handle,importedDestinations.get(a.destination)]));
 const scopes=agents.map(([id])=>'@'+id);
 const current=agents.some(([id])=>id===wakeAgent)?wakeAgent:agents[0]?.[0];
 const relevantSections=settingSections.filter(s=>owner||!s[3])
 const audit=(draft,action)=>{draft.settingsAudit=[{action,time:new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})},...(draft.settingsAudit||[])].slice(0,20)}
 function content(id){switch(id){
 case 'setup':return <><AgentSetup target={target} jump={jump} onDemo={onDemo} data={data} onProgress={key=>change(d=>{(d.setupProgress??={})[key]=true})}/><div className="setup-preview-link" {...target('setup-preview')}><Button variant="link" onClick={onSetupPreview}>Preview setup</Button></div></>;
 case 'privacy':return <PrivacyControls target={target} workspace={data} theme={theme} appearance={choice} onErase={onErase} onClearImages={onClearImages}/>;
 case 'appearance':return <><div className="setting-control-group" {...target('color-mode')}><ModePicker mode={choice.mode} onChange={setMode}/>{appearanceError&&<p className="appearance-notice" role="status">{appearanceError}</p>}</div><div className="setting-control-group" {...target('palettes')}><h3>Palette</h3><div className="settings-grid palette-grid" aria-label="Interface palettes">{palettes.map(p=><Button key={p[0]} variant="outline" className="palette" aria-pressed={theme===p[0]} onClick={()=>palette(p[0])}><span className="swatches" aria-hidden="true">{[p[4],p[6],p[8],p[0]==='Lantern Paper'?'#24553e':'#b6e9ca'].map((color,i)=><span key={i} style={{backgroundColor:color}}/>)}</span><span className="palette-label">{p[0]}{theme===p[0]&&<Icon name="check"/>}</span></Button>)}</div></div><div className="setting-control-group" {...target('semantic-colors')}><h3>Status colors</h3><SemanticLegend/></div></>
 case 'agents':return <><div className="setting-row" {...target('add-agent')}><span>Agent profiles</span>{owner&&<Button variant="outline" onClick={()=>agent()}><Icon name="add"/>Add agent</Button>}</div>{!agents.length?<EmptyState icon="smart_toy" title="No agents yet" description="Register a profile to make an agent available in mentions."/>:<Table><TableHeader><TableRow><TableHead>Agent</TableHead><TableHead>Wake status</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader><TableBody>{agents.map(([id,v])=><TableRow key={id} {...target('agent-'+id)}><TableCell><strong>{v[0]}</strong> <Badge variant="outline" className="chip">{v[2]}</Badge><span className="setting-agent-handle muted">@{id}</span>{v[3]&&<span className="setting-agent-handle muted">Organization: {v[3]}</span>}{importedAgentDestinations.get(id)&&<span className="setting-agent-handle muted">Discord: {importedAgentDestinations.get(id)}</span>}</TableCell><TableCell>{nativeWake?.handle===id&&nativeWake.connected?'Subscribed':'Not connected'}</TableCell><TableCell><div className="group"><Button variant="ghost" size="sm" onClick={()=>{setWakeAgent(id);jump('test-wake')}}>Wake settings</Button>{owner&&<><IconButton icon="edit" label={'Edit '+v[0]} onClick={()=>agent(id)}/><IconButton icon="delete" label={'Remove '+v[0]} onClick={()=>open({alert:true,title:'Remove agent?',description:'The agent is removed from Settings and mentions.',cta:'Remove agent',commit:()=>change(d=>{(d.removed??=[]).push(id);audit(d,'Agent removed')})})}/></>}</div></TableCell></TableRow>)}</TableBody></Table>}</>
 case 'wake':return <><div {...target('test-wake')}><NativeWakePanel wake={nativeWake} refresh={refreshWake}/></div>
 {dotcordImport?.destinations?.length>0&&<section aria-labelledby="discord-destinations-heading"><h3 id="discord-destinations-heading">Discord destinations</h3>{dotcordImport.destinations.map(d=><div className="setting-row" key={d.id}><span>{d.name}</span><span className="muted">Not connected</span></div>)}</section>}</>;
 case 'accounts':return <div className="setting-row" {...target('account-status')}><span>Reid Slaughter</span><Badge variant="outline">Owner</Badge></div>;
 case 'audit':return <div {...target('activity-log')}><Table><TableHeader><TableRow><TableHead>Event</TableHead><TableHead>Time</TableHead></TableRow></TableHeader><TableBody>{(data.settingsAudit||[]).map((event,i)=><TableRow key={i}><TableCell>{event.action}</TableCell><TableCell>{event.time}</TableCell></TableRow>)}{!data.settingsAudit?.length&&<TableRow><TableCell colSpan={2} className="muted">No local events.</TableCell></TableRow>}</TableBody></Table></div>
 case 'account':return <><div className="setting-row" {...target('profile-owner')}><span>Reid Slaughter</span><span className="muted">ChatGPT Sites owner</span></div>
 {owner&&<div className="setting-row" {...target('rename-workspace')}><span>Workspace name</span><Button variant="outline" onClick={()=>open({title:'Rename workspace',fields:[['name','Workspace name',data.name,40]],commit:x=>{if(!x.name.trim())return 'Enter a name.';change(d=>d.name=x.name.trim())}})}>Rename workspace</Button></div>}
 </>
 default:return null
 }}
 const selected=relevantSections.find(s=>s[0]===active)||relevantSections[0];
 const [id,label]=selected;
 return <div className="inner settings-page"><section key={id} className="setting-section" id={'setting-'+id} aria-labelledby={'setting-title-'+id}><h2 tabIndex={-1} id={'setting-title-'+id}>{label}</h2>{content(id)}</section></div>
}
