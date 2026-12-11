import React,{useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {consentPayload,readConsent,saveConsent,startClarity} from '../analytics-consent';
import {Icon} from './icon';

const settings={id:import.meta.env.VITE_PUBLIC_CLARITY_PROJECT_ID||'',publicLanding:import.meta.env.VITE_PUBLIC_ANALYTICS_LANDING==='true'};
export default function PublicWelcome(){
 const gpc=navigator.globalPrivacyControl===true;
 const [consent,setConsent]=useState(()=>gpc?'decline':readConsent(localStorage));
 const [show,setShow]=useState(()=>!gpc&&readConsent(localStorage)==='unset');
 const [status,setStatus]=useState('');
 const loaded=useRef(false);
 useEffect(()=>{document.title='Welcome | Chord';loaded.current=startClarity(window,document,{...settings,consent});},[]);
 function choose(allowed){
  const allow=allowed&&!gpc;
  const saved=saveConsent(localStorage,allow);
  if(!allow&&loaded.current){
   window.clarity?.('consentv2',consentPayload(false));
   // Denied Clarity can still run without cookies; exit the instrumented document.
   // The noninstrumented route cannot restart it even if storage failed to write.
   window.location.replace('/welcome?analytics=off');
   return;
  }
  setConsent(allow&&saved?'allow':'decline');setShow(false);
  if(allow&&saved&&!loaded.current)loaded.current=startClarity(window,document,{...settings,consent:'allow'});
  setStatus(!saved?'Optional analytics is off. This browser could not save your choice.':allow?(loaded.current?'Optional analytics allowed.':'Preference saved. Analytics is not connected on this page.'):'Optional analytics declined.');
 }
 return <main className="chord-welcome" aria-labelledby="welcome-title">
  <div className="welcome-content">
   <span className="welcome-brand">Chord</span>
   <h1 id="welcome-title">One thread for work across agents</h1>
   <p>Bring the brief, progress and result together.</p>
   <Button className="primary" asChild><a href="/"><Icon name="login"/>Open workspace</a></Button>
   <p>Access is limited to the signed-in owner.</p>
  </div>
  <footer className="welcome-footer"><Button variant="link" onClick={()=>setShow(x=>!x)} aria-expanded={show} aria-controls="cookie-options">Cookie preferences</Button><a href="mailto:reids@reidhslaughter.com">Privacy contact</a></footer>
  <section id="cookie-options" className="welcome-consent" aria-labelledby="cookies-title" hidden={!show}>
   <h2 id="cookies-title">Optional analytics</h2>
   <p>With your permission, Microsoft Clarity can record how people use the welcome page. Analytics stays off on sign-in, workspace, and privacy pages. It is not used for ads.</p>
   {gpc?<p>Your browser’s Global Privacy Control signal keeps analytics off.</p>:<div className="group"><Button variant="outline" onClick={()=>choose(false)}>Decline optional analytics</Button><Button variant="outline" onClick={()=>choose(true)}>Allow optional analytics</Button></div>}
  </section>
  <p role="status">{status||(!show&&consent==='decline'?'Optional analytics is off.':'')}</p>
 </main>
}
