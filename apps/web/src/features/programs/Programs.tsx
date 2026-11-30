import { useState } from 'react'
import { ArrowRight, CalendarDays, ChevronRight, Dumbbell, Plus, Sparkles, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Anatomy } from '../../components/Anatomy'

import { useApp } from '../../app/AppProvider'
import { dateLabel, localDay } from '../../lib/format/dates'
import { findEntry, getEntries } from '../../lib/api/entries'
import { id } from '../../lib/id'
import { kgValue, weight } from '../../lib/format/numbers'
import { progression } from './schedule'
import { seedMove } from '../workouts/drafts'
import { summarize } from '../../lib/fitness/metrics'
import type { Movement, PlanDay, Program } from '../../lib/api/types'
import { Empty, Heading, Modal, NumberField, Section } from '../../components/ui'
import { ExercisePicker } from '../exercises/ExercisePicker'

import { weekdays as days } from './schedule'

export function Programs() {
  const {data,entry}=useApp()
  const navigate=useNavigate()
  const plans=getEntries(data,'program')
  const active=plans.find(e=>e.value.active)?.value
  function create(){
    const draft:Program={id:id(),name:'My training program',weeks:6,start:localDay(data.profile.timezone),active:false,revision:0,days:[]}
    void entry('program',draft.id,draft)
    navigate('/programs/'+draft.id)
  }
  return <div className="page stack"><Heading title="Program" detail="Build a routine that fits your goals and your week." action={<button className="button primary" onClick={create}><Plus size={18}/> New program</button>}/>
    <div className="quick-actions"><Link to="/calendar" className="button secondary"><CalendarDays size={17}/> Training calendar</Link><Link to="/exercises" className="button secondary"><Dumbbell size={17}/> Exercise library</Link><Link to="/coach?plan=1" className="button secondary"><Sparkles size={17}/> Plan with Coach</Link></div>
    {active&&<Section title="Active program">
      <Link to={'/programs/'+active.id} className="panel program-lead"><span className="tile-icon"><CalendarDays size={22}/></span><div><span className="overline">CURRENT PLAN</span><h2>{active.name}</h2><p>{active.days.length} days per week · {active.weeks} weeks</p></div><ArrowRight size={21}/></Link>
    </Section>}
    <Section title="Saved programs">
      {plans.length?<div className="panel row-list">{plans.map(({value:p})=><Link key={p.id} to={'/programs/'+p.id} className="workout-row"><span className="row-icon"><Dumbbell size={17}/></span><span className="row-title"><strong>{p.name}</strong><small>{p.days.length} days / week · {p.weeks} weeks</small></span><span className="muted">{p.active?'Active':p.until?'Archived':'Draft'}</span><ChevronRight size={17}/></Link>)}</div>:
      <Empty title="Make a plan" detail="Create your own program or start from a Vero template." action={<button className="button secondary" onClick={create}>Create program</button>}/>}
    </Section>
    <Section title="Start from a template"><div className="panel content-card"><h3>Strength Foundations</h3><p className="muted">Three weekly sessions with upper- and lower-body training.</p>
      <button className="button secondary" onClick={()=>{const key=id();void entry('program',key,{id:key,name:'Strength Foundations',start:localDay(data.profile.timezone),weeks:8,active:false,revision:0,days:data.starterDays});navigate('/programs/'+key)}}><Plus size={16}/> Use template</button></div></Section>
  </div>
}
export function ProgramDetail(){
  const {id:key}=useParams()
  const {data}=useApp()
  const original=key?findEntry(data,'program',key):undefined
  if(!original)return <div className="page stack"><Heading title="Program" back="/programs"/><Empty title="Program unavailable" detail="Open the program list to choose another plan."/></div>
  return <ProgramEditor key={original.id} original={original.value}/>
}

function ProgramEditor({original}:{original:Program}){
  const {data,entry,toast}=useApp()
  const [p,setP]=useState(original)
  const [selected,setSelected]=useState(original.days[0]?.id??'')
  const [sheet,setSheet]=useState<'exercise'|'map'|'activate'|null>(null)
  const [suggestion,setSuggestion]=useState<{move:Movement; signal:NonNullable<ReturnType<typeof progression>>}>()
  const selectedDay=p.days.find(d=>d.id===selected)
  const unit=data.profile.unit
  const patchDay=(next:PlanDay)=>setP({...p,days:p.days.map(d=>d.id===next.id?next:d)})
  function addDay(){
    const n=days.findIndex((_,i)=>!p.days.some(d=>d.weekday===i+1))+1
    if(!n)return
    const day={id:id().slice(0,8),name:days[n-1]+' workout',weekday:n,minutes:45,movements:[]}
    setP({...p,days:[...p.days,day]});setSelected(day.id)
  }
  function save(active=p.active){
    if(!p.name.trim()||!p.start||!p.weeks||new Set(p.days.map(d=>d.weekday)).size!==p.days.length||active&&(!p.days.length||p.days.some(d=>!d.movements.length))){
      toast('Add a name and date, use distinct weekdays, and add exercises before activating.');return
    }
    const value={...p,active}
    void entry('program',p.id,value);setP(value);setSheet(null);toast(active?'Program changes queued':'Program draft updated')
  }
  function patchMove(move:Movement){if(selectedDay)patchDay({...selectedDay,movements:selectedDay.movements.map(m=>m.id===move.id?move:m)})}
  return <div className="page stack">
    <Heading title={original.name} detail={p.active?'Changes apply to future sessions.':'Edit your plan and activate it when you’re ready.'} back="/programs"
      action={<button className="button primary" onClick={()=>save()}>Save program</button>}/>
    <div className="panel content-card form-stack">
      <label>Program name<input value={p.name} maxLength={80} onChange={e=>setP({...p,name:e.target.value})}/></label>
      <div className="two-cols"><label>Start date<input type="date" value={p.start} onChange={e=>setP({...p,start:e.target.value})}/></label>
      <NumberField label="Length (weeks)" value={p.weeks} onChange={n=>setP({...p,weeks:n??0})} min={1} max={52} step={1}/></div>
    </div>
    <Section title="Weekly schedule" action={<button className="button secondary" onClick={addDay} disabled={p.days.length>=7}><Plus size={16}/> Add day</button>}>
      <div className="quick-actions wrap">{p.days.map(d=><button key={d.id} className={'button '+(d.id===selected?'primary':'secondary')} onClick={()=>setSelected(d.id)}>{days[d.weekday-1].slice(0,3)}</button>)}</div>
      {!selectedDay&&<Empty title="Add a training day" detail="Pick a day and add the exercises you want to repeat each week."/>}
      {selectedDay&&<div className="panel content-card form-stack">
        <div className="section-head"><h3>{days[selectedDay.weekday-1]} session</h3><button className="icon-button danger-text" aria-label="Remove training day" onClick={()=>{const remaining=p.days.filter(d=>d.id!==selectedDay.id);setP({...p,days:remaining});setSelected(remaining[0]?.id??'')}}><Trash2 size={16}/></button></div>
        <label>Workout name<input value={selectedDay.name} maxLength={80} onChange={e=>patchDay({...selectedDay,name:e.target.value})}/></label>
        <div className="two-cols"><label>Weekday<select value={selectedDay.weekday} onChange={e=>patchDay({...selectedDay,weekday:Number(e.target.value)})}>{days.map((d,i)=><option key={d} value={i+1} disabled={p.days.some(x=>x.id!==selectedDay.id&&x.weekday===i+1)}>{d}</option>)}</select></label>
          <NumberField label="Duration (min)" min={10} max={180} step={1} value={selectedDay.minutes} onChange={n=>patchDay({...selectedDay,minutes:n??0})}/></div>
        {selectedDay.movements.map(m=>{const signal=progression(data,m); return <details className="details" key={m.id}><summary>{m.exercise.name}<small>{m.target} × {m.low}–{m.high}</small></summary><div className="form-stack">
          <div className="three-cols form-grid"><NumberField label="Sets" value={m.target} min={1} step={1} max={30} onChange={n=>patchMove({...m,target:n??1})}/><NumberField label="Min reps" value={m.low} min={1} step={1} onChange={n=>patchMove({...m,low:n??1})}/><NumberField label="Max reps" value={m.high} min={1} step={1} onChange={n=>patchMove({...m,high:n??1})}/></div>
          <div className="two-cols"><NumberField label={'Target load ('+unit+')'} value={weight(m.kg,unit)} onChange={n=>patchMove({...m,kg:kgValue(n??0,unit)})}/><NumberField label="Rest (s)" value={m.rest} onChange={n=>patchMove({...m,rest:n??0})} step={1} max={1800}/></div>
          {signal&&<button className="button secondary" onClick={()=>setSuggestion({move:m,signal})}><Sparkles size={16}/> Review load suggestion</button>}
          <button className="button quiet danger-text" onClick={()=>patchDay({...selectedDay,movements:selectedDay.movements.filter(v=>v.id!==m.id)})}>Remove exercise</button></div></details>})}
        <div className="quick-actions"><button className="button secondary" onClick={()=>setSheet('exercise')}><Plus size={17}/> Add exercise</button><button className="button quiet" onClick={()=>setSheet('map')}>View muscle map</button></div>
        {selectedDay.movements.length>0&&<button className="button quiet" onClick={()=>{const newID=id();void entry('template',newID,{...selectedDay,id:newID});toast('Workout template queued')}}>Save as workout template</button>}
      </div>}
    </Section>
    <div className="quick-actions"><Link className="button secondary" to="/calendar"><CalendarDays size={17}/> Calendar</Link>
      <button className={'button '+(p.active?'quiet':'primary')} onClick={()=>p.active?save(false):setSheet('activate')}>{p.active?'Deactivate program':'Activate program'}</button></div>
    {sheet==='exercise'&&selectedDay&&<ExercisePicker close={()=>setSheet(null)} select={e=>patchDay({...selectedDay,movements:[...selectedDay.movements,seedMove(e)]})}/>}
    {sheet==='map'&&selectedDay&&<Modal title="Planned muscle load" close={()=>setSheet(null)}><Anatomy metric={summarize(selectedDay.movements,true)} label="Planned working sets"/></Modal>}
    {suggestion&&<Modal title="Review load suggestion" close={()=>setSuggestion(undefined)}>
      <p>All comparable working sets reached the top of your target range with at least two reps in reserve or RPE 8 or lower.</p>
      <div className="list-line">{suggestion.move.exercise.name}<strong>{weight(suggestion.signal.from,unit)} → {weight(suggestion.signal.to,unit)} {unit}</strong></div>
      {suggestion.signal.workouts.map(w=><Link className="list-line" to={'/workouts/'+w.id} key={w.id}>{w.name}<small>{dateLabel(w.day)}</small></Link>)}
      <div className="form-actions"><button className="button quiet" onClick={()=>setSuggestion(undefined)}>Dismiss</button><button className="button primary" onClick={()=>{patchMove({...suggestion.move,kg:suggestion.signal.to});setSuggestion(undefined);toast('Load edited in this draft. Save the program to apply it.')}}>Use in draft</button></div>
    </Modal>}
    {sheet==='activate'&&<Modal title="Activate this program?" close={()=>setSheet(null)}><p>Vero will use this plan for upcoming workouts. Completed sessions keep their original targets.</p><button className="button primary wide" onClick={()=>save(true)}>Activate program</button></Modal>}
  </div>
}
