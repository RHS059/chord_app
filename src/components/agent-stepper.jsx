import React,{useEffect,useState,useRef} from 'react'
import {Button} from '@/components/ui/button'
import {Collapsible,CollapsibleContent,CollapsibleTrigger} from '@/components/ui/collapsible'
import {taskSnapshot} from '../agent-task'

const labels={complete:'Done',active:'In progress',pending:'Pending',blocked:'Blocked',failed:'Failed',warning:'Warning','not-run':'Not run'};
const icons={complete:'check',active:'radio_button_checked',pending:'',blocked:'lock',failed:'close',warning:'priority_high','not-run':'remove'};
import {Icon as Symbol} from './icon'

export function AgentStepper({task,onRetry}){
  const [now,setNow]=useState(Date.now);
  const state=taskSnapshot(task,now);
  const [open,setOpen]=useState(!state.finished);
  const body=useRef(null);
  const wasFinished=useRef(state.finished);
  const previousStart=useRef(task.startedAt);
  useEffect(()=>{
    if(!state.ticking)return;
    const timer=setInterval(()=>setNow(Date.now()),180);
    const sync=()=>setNow(Date.now());
    document.addEventListener('visibilitychange',sync);
    return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',sync)};
  },[state.ticking,task.startedAt]);
  useEffect(()=>{
    if(state.finished&&!wasFinished.current&&!(document.activeElement&&body.current?.contains(document.activeElement)))setOpen(false);
    if(previousStart.current!==task.startedAt){setOpen(!state.finished);previousStart.current=task.startedAt}
    wasFinished.current=state.finished;
  },[state.finished,task.startedAt]);
  const count=state.completed+' of '+state.milestones.length;
  const focusStep=state.failed||state.blocked||state.active||state.warning;
  const tone=state.failed?'error':state.warning||state.blocked?'warning':state.finished?'safe':state.acknowledged?'acknowledged':'default';
  return <Collapsible open={open} onOpenChange={setOpen} className="agent-stepper" data-task-status={state.status} data-tone={tone}>
    <CollapsibleTrigger asChild>
      <Button type="button" variant="ghost" className="stepper-trigger">
        <span className="stepper-summary">{tone!=='default'&&<Symbol name={tone==='error'?'error':tone==='warning'?'warning':tone==='acknowledged'?'mark_email_read':'task_alt'}/>}<strong key={state.status}>{state.status}</strong><span aria-label={count+' milestones complete'}>{count}</span></span>
        <Symbol name="expand_more"/>
      </Button>
    </CollapsibleTrigger>
    <p role="status" aria-live="polite" aria-atomic="true" className="sr">{state.status}. {count} milestones complete.{focusStep?' '+focusStep.label+'.':''}</p>
    <CollapsibleContent ref={body} className="stepper-content">
      <ol className="milestones" aria-label="Task milestones">
        {state.milestones.map(step=><li key={step.id} data-step-state={step.status} aria-current={step.status==='active'?'step':undefined}>
          <span className="step-node" aria-hidden="true">{icons[step.status]&&<Symbol name={icons[step.status]}/>}</span>
          <span className="step-label">{step.label}{['warning','failed','not-run','blocked','active'].includes(step.status)?<span className="step-label-state">{labels[step.status]}</span>:<span className="sr">: {labels[step.status]}</span>}{step.detail&&<span className="step-detail">{step.detail}</span>}</span>
        </li>)}
      </ol>
      {state.failed&&task.demo&&onRetry&&<div className="stepper-footer"><Button size="sm" variant="outline" onClick={onRetry}><Symbol name="refresh"/>Retry demo</Button></div>}
    </CollapsibleContent>
  </Collapsible>
}
