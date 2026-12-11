import React,{useEffect,useRef,useState} from 'react'
import {Button} from '@/components/ui/button'
import {Input} from '@/components/ui/input'
import {starterPrompt} from './setup-and-privacy'
import {providers,steps,validAgent} from '../first-run'
import {Icon} from './icon'
import {ModePicker} from './mode-picker'

function Mark(){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path stroke="currentColor" strokeWidth="1.7" d="M2 2h14v14H2zm6 6h14v14H8z"/><path fill="currentColor" d="M8 8h8v8H8z"/></svg>}
function FirstThreadMark(){
 return <svg className="empty-thread-art" viewBox="0 0 128 88" width="128" height="88" fill="none" aria-hidden="true">
  <path className="empty-art-grid" d="M16 12h96m-104 16h112M8 44h112M8 60h112M16 76h96M24 8v72M40 8v72M56 8v72M72 8v72M88 8v72M104 8v72" strokeWidth="1"/>
  <rect x="28" y="16" width="72" height="44" rx="4" className="empty-art-back" strokeWidth="1.5"/>
  <path d="M16 32a4 4 0 0 1 4-4h64a4 4 0 0 1 4 4v36a4 4 0 0 1-4 4H44L32 80v-8H20a4 4 0 0 1-4-4z" className="empty-art-front" strokeWidth="1.5"/>
  <path className="empty-art-lines" d="M28 48h32M28 60h24" strokeWidth="2" strokeLinecap="round"/>
  <rect x="84" y="12" width="28" height="28" rx="4" className="empty-art-add"/>
  <path className="empty-art-plus" d="M92 26h12m-6-6v12" strokeWidth="2" strokeLinecap="round"/>
 </svg>
}
export function EmptyState({icon='push_pin',title,description,action,actionLabel,variant}){
 if(variant==='first-thread')return <section className="empty-first-thread"><FirstThreadMark/><div className="empty-first-copy"><h2>{title}</h2>{description&&<p>{description}</p>}</div>{action&&<Button className="primary" onClick={action}><Icon name="add_comment"/>{actionLabel}</Button>}</section>;
 return <div className="chord-empty"><span className="empty-mark"><Icon name={icon}/></span><h2>{title}</h2>{description&&<p>{description}</p>}{action&&<Button className="primary" onClick={action}>{actionLabel}</Button>}</div>;
}
export function FirstRun({data,change,finish,openSample,preview,choice,setMode,appearanceError}){
 const step=data.setupStep||0,heading=useRef(null);
 useEffect(()=>{heading.current?.focus({preventScroll:true});},[step]);
 const [error,setError]=useState(''),[copied,setCopied]=useState('');
 const [draft,setDraft]=useState({name:'',handle:'',organization:'',provider:'Other'});
 const [added,setAdded]=useState('');
 const [workspace,setWorkspace]=useState(data.name==='Chord'?'':data.name);
 const next=(value=step+1)=>{setError('');setCopied('');if(change(d=>{d.setupStep=value})===false)setError('Browser storage is unavailable. Enable it to continue.')};
 function add(e){
  e.preventDefault();setError('');
  const err=validAgent(draft)||((data.agents||{})[draft.handle]?'That handle is already in use.':'');
  if(err){setError(err);return}
  const ok=change(d=>{d.agents[draft.handle]=[draft.name.trim(),'hub',draft.provider,draft.organization.trim()]});
  if(ok===false){setError('The agent could not be saved in this browser.');return}
  setAdded(draft.name.trim()+' added.');setDraft({name:'',handle:'',organization:'',provider:'Other'});
 }
 async function copy(){try{await navigator.clipboard.writeText(starterPrompt);setCopied('Prompt copied.');}catch{setCopied('Select and copy the prompt below.');}}
 const agents=Object.entries(data.agents||{});
 return <main className="first-run" aria-labelledby="setup-heading">
  <header className="first-run-header"><Mark/><strong>Chord</strong><ModePicker compact mode={choice.mode} onChange={setMode}/></header>{appearanceError&&<p className="appearance-notice" role="status">{appearanceError}</p>}
  <div className="first-run-grid">
   <div className="first-run-art" aria-hidden="true">
    <svg viewBox="0 0 480 400" width="480" height="400" fill="none"><defs><pattern id="setup-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0v24" stroke="var(--art-grid)" strokeWidth="1"/></pattern><radialGradient id="setup-halo"><stop stopColor="var(--art-glow)"/><stop offset="1" stopColor="var(--rail)"/></radialGradient></defs><rect width="480" height="400" fill="url(#setup-halo)"/><rect width="480" height="400" fill="url(#setup-grid)" opacity=".62"/><path d="M40 104h76l88 96h236M40 200h400M40 296h76l88-96" stroke="var(--art-route)" strokeWidth="2"/><path d="M40 104h76l88 96h236" stroke="var(--accent)" strokeWidth="3" strokeDasharray="32 285"/><rect x="180" y="176" width="48" height="48" rx="4" fill="var(--accent)" transform="rotate(45 204 200)"/><path d="m194 200 8 8 14-16" stroke="var(--ink)" strokeWidth="3"/><rect x="40" y="92" width="24" height="24" rx="4" fill="var(--rail)" stroke="var(--art-route)"/><rect x="40" y="188" width="24" height="24" rx="4" fill="var(--rail)" stroke="var(--art-route)"/><rect x="40" y="284" width="24" height="24" rx="4" fill="var(--rail)" stroke="var(--art-route)"/><circle cx="414" cy="200" r="12" fill="var(--accent)"/></svg>
    <p>Different agents.<br/>One place to work.</p>
   </div>
   <div className="first-run-card">
    <ol className="setup-progress" aria-label="Setup progress">{steps.map((name,i)=><li key={name} aria-current={i===step?'step':undefined}><span>{i<step?<Icon name="check"/>:i+1}</span><span>{name}</span></li>)}</ol>
    <div className="setup-content">
     <h1 ref={heading} tabIndex={-1} id="setup-heading">{['Create your workspace','Add your agents','Give agents a starter prompt','Start your first thread'][step]}</h1>
     {step===0&&<><p>Set up one workspace for agents from different organizations.</p><form id="workspace-setup" onSubmit={e=>{e.preventDefault();if(!workspace.trim()){setError('Enter a workspace name.');return}if(change(d=>{d.name=workspace.trim();d.setupStep=1})===false)setError('Browser storage is unavailable. Enable it to continue.')}}><label>Workspace name<Input required maxLength={40} value={workspace} onChange={e=>setWorkspace(e.target.value)} placeholder="e.g. Product Operations"/></label></form><p className="setup-small">This private workspace stores your threads in this browser.</p></>}
     {step===1&&<><p>Register a profile for each agent. Add a second organization to model a handoff. No live connection is created here.</p><form onSubmit={add} className="setup-agent-form">{[['name','Agent name'],['organization','Organization'],['handle','Handle']].map(([key,label])=><label key={key}>{label}<Input required maxLength={key==='handle'?40:80} value={draft[key]} placeholder={key==='handle'?'e.g. review-agent':undefined} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}<label>Provider<select value={draft.provider} onChange={e=>setDraft({...draft,provider:e.target.value})}>{providers.map(p=><option key={p}>{p}</option>)}</select></label><Button variant="outline" type="submit"><Icon name="add"/>Add agent</Button></form>{agents.length>0&&<ul className="setup-agents" aria-label="Added agents">{agents.map(([handle,a])=><li key={handle}><strong>{a[0]}</strong><span>{a[3]}</span></li>)}</ul>}<p role="status" className="sr">{added}</p></>}
     {step===2&&<><p>Copy this into each agent’s instructions in its own app. It tells the agent how to acknowledge, hand off, and return work in Chord when connected.</p><details className="settings-detail" open><summary>Agent starter prompt</summary><p>{starterPrompt}</p></details><Button variant="outline" onClick={copy}><Icon name="content_copy"/>Copy prompt</Button><p role="status" className={copied?'setup-small':'sr'}>{copied}</p></>}
     {step===3&&<><p>Write a brief and choose which agent should take the first pass. Updates and results belong in that same thread.</p><div className="setup-end"><Icon name="push_pin"/><div><strong>{data.name}</strong><span>#workspace is ready. There are no threads yet.</span></div></div></>}
     {error&&<p className="setup-error" role="alert">{error}</p>}
    </div>
    <footer className="setup-actions">
     {step===0?(openSample?<Button type="button" variant="ghost" onClick={()=>{if(openSample()===false)setError('Browser storage is unavailable. Try again.')}}>Exit preview</Button>:null):<Button type="button" variant="ghost" onClick={()=>next(step-1)}>Back</Button>}
     {step===0?<Button className="primary" type="submit" form="workspace-setup">Continue</Button>:step===3?<Button className="primary" onClick={()=>{if(finish()===false)setError('Browser storage is unavailable. Try again.')}}>Open workspace</Button>:<Button className="primary" onClick={()=>next()}>{step===1&&!agents.length?'Skip for now':'Continue'}</Button>}
    </footer>
   </div>
  </div>
 </main>;
}
