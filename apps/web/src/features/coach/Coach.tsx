import { useState } from 'react'
import { ArrowRight, CircleAlert, Dumbbell, Send, Sparkles, Trash2 } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { createWorkout } from '../workouts/drafts'
import { api } from '../../lib/api/client'
import { useApp } from '../../app/AppProvider'
import { combine } from '../../lib/fitness/metrics'
import { findEntry, getEntries } from '../../lib/api/entries'
import { id } from '../../lib/id'
import { kgValue, num, weight } from '../../lib/format/numbers'
import { localDay, plusDays } from '../../lib/format/dates'
import { seedMove } from '../workouts/drafts'
import type { ChatMessage, Exercise, PlanDay, Program } from '../../lib/api/types'
import { Heading, Modal, NumberField } from '../../components/ui'
import { useCatalog } from '../exercises/catalog'

type LogDraft={exercise:Exercise; unit:'kg'|'lb'; load:number; count:number; reps:number}
const prompts=['Review my week','Plan a 30-minute workout','Log bench press 60 kg, 3×10']
export function Coach(){
  const {data,entry,remove,workout,toast}=useApp()
  const navigate=useNavigate()
  const catalog=useCatalog()
  const [query]=useSearchParams()
  const [text,setText]=useState(query.has('review')?'Review this workout':query.has('plan')?'Help me plan a workout':'')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [deleting,setDeleting]=useState(false)
  const [log,setLog]=useState<LogDraft>()
  const [plan,setPlan]=useState<Program>()
  const [planReason,setPlanReason]=useState('')
  const [generated,setGenerated]=useState(false)
  const messages=findEntry(data,'conversation','coach')?.value??[]
  const current=data.workouts.find(w=>w.status!=='complete')
  const today=localDay(data.profile.timezone)
  const reviewID=query.get('review')
  function localPlan(){
    setGenerated(false);setPlanReason('')
    if(getEntries(data,'checkin').filter(e=>e.id>=plusDays(today,-2)).sort((a,b)=>b.id.localeCompare(a.id))[0]?.value.pain){setError('Your recent check-in includes pain. Build your own plan when you’re ready.');return}
    const allowed=data.profile.equipment.length?new Set(data.profile.equipment):null
    const names=new Set((data.profile.limitations.toLowerCase().match(/\b[a-z]{4,}\b/g)??[]))
    const pool=catalog.filter(e=>(!allowed||allowed.has(e.equipment))&& !e.name.toLowerCase().split(/\W+/).some(n=>names.has(n)))
    const pick=(patterns:string[])=>pool.find(e=>patterns.includes(e.pattern))
    const options=[pick(['Squat','Hinge']),pick(['Horizontal push','Vertical push']),pick(['Horizontal pull','Vertical pull']),pick(['Core stability','Carry'])].filter((v):v is Exercise=>!!v)
    if(!options.length){setError('Add available equipment to your profile to create a draft.');return}
    const day:PlanDay={id:'full-body',weekday:1,minutes:30,name:'Full-body session',movements:options.map(e=>({...seedMove(e),target:2}))}
    setPlan({id:id(),name:'Full-body foundations',start:today,weeks:4,active:false,revision:0,days:[day]})
  }
  async function send(input=text){
    const value=input.trim()
    if(!value||busy)return
    setError('')
    const lower=value.toLowerCase()
    const logMatch=value.match(/(?:log\s+)?(.+?)\s+(\d+(?:[.,]\d+)?)\s*(kg|lb)[,\s]+(\d+)\s*[x×]\s*(\d+)\s*$/i)
    if(logMatch){
      const [,search,load,unit,count,reps]=logMatch
      const matches=catalog.filter(e=>e.name.toLowerCase().includes(search.toLowerCase()))
      const exact=matches.find(e=>e.name.toLowerCase()===search.toLowerCase())
      const e=exact??(matches.length===1?matches[0]:undefined)
      if(!e){setError('Use the full exercise name so Vero can match the correct movement.');return}
      if(['time','bodyweight'].includes(e.load)||Number(count)<1||Number(count)>40||Number(reps)<1||Number(reps)>999||Number(load.replace(',','.'))>2000){setError('Open the workout editor to log this movement or set range.');return}
      setLog({exercise:e,unit:unit.toLowerCase() as 'kg'|'lb',load:Number(load.replace(',','.')),count:Number(count),reps:Number(reps)});return
    }
    if(lower.startsWith('log ')){setError('Include the full exercise name, weight unit, sets and reps, for example: log Barbell Bench Press 60 kg, 3×10.');return}
    if(lower.includes('plan')&&(lower.includes('workout')||lower.includes('program'))){
      if(!data.aiConfigured||!data.profile.aiConsent){localPlan();return}
      setBusy(true)
      try {
        const result=await api<{program:Program;reason:string}>('/coach/plan',{message:value})
        setPlan(result.program);setPlanReason(result.reason);setGenerated(true);setText('')
      } catch(err){setError((err as Error).message)}
      finally{setBusy(false)}
      return
    }
    const ask:ChatMessage={role:'user',text:value}
    let response=''
    if(lower.includes('review')||lower.includes('my week')){
      const done=data.workouts.filter(w=>w.status==='complete'&&(reviewID?w.id===reviewID:w.day>=plusDays(today,-6)&&w.day<=today))
      const m=combine(done)
      const u=data.profile.unit
      response=done.length?'Training review from your logs: '+done.length+' '+(done.length===1?'session':'sessions')+', '+m.sets+' working sets, and '+num(weight(m.volume,u))+' '+u+' of external-load volume.'+(m.calories===null?'':' Estimated active energy: '+m.calories+' kcal.'):'There are no completed workouts in this range. Save a session to see a training review.'
    }else{
      if(!data.aiConfigured||!data.profile.aiConsent){setError(data.aiConfigured?'Enable AI processing in Settings to ask open-ended questions.':'Open-ended coaching is unavailable. You can still review your logs, build a draft, or preview sets.');return}
      setBusy(true)
      try{response=(await api<{text:string}>('/coach',{message:value})).text}
      catch(err){setError((err as Error).message);return}
      finally{setBusy(false)}
    }
    void entry('conversation','coach',[...messages.slice(-96),ask,{role:'assistant',text:response}]);setText('')
  }
  function confirmLog(){
    if(!log||log.count<1||log.count>40||log.reps<1||log.reps>999||log.load<0)return
    const kg=kgValue(log.load,log.unit)
    if(kg>2000){setError('Use a lower load.');return}
    const draft=current??createWorkout(data)
    if(draft.status==='paused'){setError('Resume the paused workout before adding sets.');return}
    const move=seedMove(log.exercise)
    move.target=log.count;move.low=log.reps;move.high=log.reps;move.kg=kg
    move.sets=Array.from({length:log.count},()=>({id:id(),kg,reps:log.reps,seconds:0,type:'working',done:true,doneAt:Date.now()}))
    const existing=draft.movements.find(m=>m.exercise.id===log.exercise.id)
    if(existing && existing.sets.length+move.sets.length>40){setError('That exercise can have at most 40 sets per session.');return}
    void workout({...draft,movements:existing?draft.movements.map(m=>m.id===existing.id?{...m,sets:[...m.sets,...move.sets]}:m):[...draft.movements,move]})
    setLog(undefined);toast('Sets added to your workout');navigate('/workouts/active')
  }
  return <div className="page stack coach-page">
    <Heading title="Vero Coach" detail="Review your training and decide what comes next." action={messages.length>0&&<button className="icon-button bordered" aria-label="Delete conversation" onClick={()=>setDeleting(true)}><Trash2 size={18}/></button>}/>
    <div className="panel content-card chat-panel">
    {!messages.length&&<div className="coach-welcome"><div className="tile-icon"><Sparkles size={22}/></div><h2>What are we working on?</h2><p className="muted">Ask about training, recovery, nutrition, or general health.</p>
      <div className="option-list">{prompts.map(p=><button key={p} onClick={()=>void send(p)}>{p}<ArrowRight size={17}/></button>)}</div></div>}
    {messages.map((m,i)=><article key={i} className={'chat-message '+m.role}><small>{m.role==='user'?'You':'Vero Coach'}</small><p>{m.text}</p></article>)}
    {busy&&<p className="muted" role="status">Waiting for Coach…</p>}
    {!data.aiConfigured&&<div className="coach-status"><CircleAlert size={17}/><span>AI provider unavailable. Reviews, starter drafts, and set previews use your local training data.</span></div>}
    {data.aiConfigured&&!data.profile.aiConsent&&<div className="coach-status"><CircleAlert size={17}/><span>Enable AI processing in <Link to="/settings" className="text-link">Settings</Link> for open-ended coaching.</span></div>}
    {error&&<p role="alert" className="warning-text">{error}</p>}
    {error&&data.aiConfigured&&<button className="button secondary align-start" onClick={()=>{setError('');localPlan()}}>Use a starter draft</button>}
    <form className="chat-input" onSubmit={e=>{e.preventDefault();void send()}}><input aria-label="Ask Vero Coach" value={text} onChange={e=>setText(e.target.value)} maxLength={2000} placeholder="Ask about training or health…"/><button className="button primary" aria-label="Send message" disabled={busy||!text.trim()}><Send size={18}/></button></form>
    </div>
    {deleting&&<Modal title="Delete this conversation?" close={()=>setDeleting(false)}><p>Your workout and training data are kept.</p><button className="button danger wide" onClick={()=>{void remove('conversation','coach');setDeleting(false)}}>Delete conversation</button></Modal>}
    {log&&<Modal title="Confirm set preview" close={()=>setLog(undefined)}><form className="form-stack" onSubmit={e=>{e.preventDefault();confirmLog()}}>
      <div className="list-line"><span><Dumbbell size={18}/> {log.exercise.name}</span><small>{log.exercise.load==='per-hand'?'Per dumbbell':log.exercise.load==='assisted'?'Assistance':log.exercise.load==='added'?'Added load':'Total weight'}</small></div>
      <div className="three-cols form-grid"><NumberField label={'Load ('+log.unit+')'} min={0} value={log.load} onChange={n=>setLog({...log,load:n??0})}/><NumberField label="Sets" min={1} max={40} step={1} value={log.count} onChange={n=>setLog({...log,count:n??1})}/><NumberField label="Reps" min={1} max={999} step={1} value={log.reps} onChange={n=>setLog({...log,reps:n??1})}/></div>
      {error&&<p role="alert" className="warning-text">{error}</p>}<button className="button primary">Confirm and add sets</button></form></Modal>}
    {plan&&<Modal title={generated?'Review your AI draft':'Review your starter draft'} close={()=>setPlan(undefined)}><p className="muted">{planReason||'Choose your working loads in the editor.'}</p>
      {plan.days.map(day=><details className="details" key={day.id} open={plan.days.length===1}><summary>{day.name}<small>{day.movements.length} exercises</small></summary>{day.movements.map(m=><div key={m.id} className="list-line">{m.exercise.name}<strong>{m.target} × {m.low}–{m.high}</strong></div>)}</details>)}
      <button className="button primary wide" onClick={()=>{void entry('program',plan.id,plan);navigate('/programs/'+plan.id)}}>Save editable draft</button></Modal>}
  </div>
}
