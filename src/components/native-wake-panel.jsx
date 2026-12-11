import React,{useEffect,useState} from 'react';
import {Button} from '@/components/ui/button';

export function useNativeWake(){
 const [state,setState]=useState(null);
 async function refresh(signal){
  try{
   const r=await fetch('/api/chord/wake',{cache:'no-store',signal});
   if(!signal?.aborted)setState(r.ok?await r.json():{unavailable:true});
  }catch{if(!signal?.aborted)setState({unavailable:true});}
 }
 useEffect(()=>{const c=new AbortController();refresh(c.signal);return()=>c.abort();},[]);
 return [state,refresh];
}
export function NativeWakePanel({wake,refresh}){
 const [busy,setBusy]=useState(false),[status,setStatus]=useState('');
 async function send(){
  setBusy(true);setStatus('');
  try{
   const r=await fetch('/api/chord/wake',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'test',handle:wake.handle})});
   const x=await r.json();
   setStatus(x.status==='callback_accepted'?'The receiving platform accepted the wake. Check the Dot to confirm it ran.':x.error==='not_subscribed'?'The subscription is no longer active.':x.error==='rate_limited'?'Wait a few seconds before testing again.':'Wake not confirmed. Check the Dot before retrying.');
  }catch{setStatus('Wake not confirmed. Check the Dot before retrying.');}
  finally{setBusy(false);refresh();}
 }
 return <section aria-label="Native Chord wakes"><div className="setting-row"><span>Chord wake connection</span><span>{!wake?'Checking…':wake.unavailable?'Status unavailable':wake.connected?'@'+wake.handle+' subscribed':'No active subscription'}</span></div>
  <p>This sends a test signal directly to the paired Dot. It does not post to Discord or include thread content.</p>
  <div className="group"><Button variant="outline" onClick={()=>refresh()} disabled={busy}>Refresh</Button><Button onClick={send} disabled={busy||!wake?.connected}>{busy?'Sending…':'Send test wake'}</Button></div>
  <p role="status">{status}</p></section>;
}
