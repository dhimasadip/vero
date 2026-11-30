import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import { useStartWorkout } from '../workouts/useStartWorkout'
import { useApp } from '../../app/AppProvider'
import { dateLabel, isDay, localDay, monthStart, plusDays, weekStart } from '../../lib/format/dates'
import { findEntry } from '../../lib/api/entries'
import { schedule } from './schedule'

import { Heading, Modal, Section, TextLink } from '../../components/ui'
import { WorkoutRow } from '../workouts/WorkoutRow'

import { weekdays as days } from './schedule'

export function Calendar(){
  const {data,entry}=useApp()
  const start=useStartWorkout()
  const [params,setParams]=useSearchParams()
  const today=localDay(data.profile.timezone)
  const requested=params.get('day')
  const selected=isDay(requested)?requested:today
  const [month,setMonth]=useState(false)
  const [reschedule,setReschedule]=useState<string>()
  const [newDay,setNewDay]=useState(today)
  const first=month?weekStart(monthStart(selected)):weekStart(selected)
  const dates=Array.from({length:month?42:7},(_,i)=>plusDays(first,i))
  const agenda=schedule(data,first,dates.at(-1)!)
  const completion=new Map(data.workouts.filter(w=>w.status==='complete').map(w=>[w.occurrence,w]))
  const byDay=new Map<string,typeof agenda>()
  for(const item of agenda){const list=byDay.get(item.day)??[];list.push(item);byDay.set(item.day,list)}
  const logs=data.workouts.filter(w=>w.status==='complete'&&w.day===selected)
  function move(delta:number){const date=month?new Date(selected.slice(0,7)+'-01T12:00:00Z'):null;if(date)date.setUTCMonth(date.getUTCMonth()+delta);setParams({day:date?date.toISOString().slice(0,10):plusDays(selected,delta*7)})}
  return <div className="page stack"><Heading title="Calendar" detail="See scheduled sessions, rest days, and training history." back="/dashboard"/>
    <div className="panel content-card calendar-panel">
      <div className="section-head"><h2>{dateLabel(selected,{month:'long',year:'numeric'})}</h2><div className="quick-actions"><button className="icon-button bordered" aria-label="Previous period" onClick={()=>move(-1)}><ChevronLeft size={19}/></button><button className="icon-button bordered" aria-label="Next period" onClick={()=>move(1)}><ChevronRight size={19}/></button></div></div>
      <div className="segment"><button aria-pressed={!month} onClick={()=>setMonth(false)}>Week</button><button aria-pressed={month} onClick={()=>setMonth(true)}>Month</button><button onClick={()=>setParams({day:today})}>Today</button></div>
      <div className="month-grid">{days.map(d=><small key={d}>{d.slice(0,3)}</small>)}{dates.map(d=>{
        const planned=byDay.get(d)
        const done=data.workouts.some(w=>w.status==='complete'&&w.day===d)
        const state=done?'Completed':planned?.every(o=>o.skipped)&&planned.length?'Skipped':planned?.length?d<today?'Missed':'Scheduled':'Rest'
        return <button key={d} className={(d===selected?'selected ':'')+(done?'done ':'')+(month&&d.slice(0,7)!==selected.slice(0,7)?'other':'')} aria-label={dateLabel(d,{weekday:'long',month:'long',day:'numeric'})+' · '+state} onClick={()=>setParams({day:d})} aria-pressed={d===selected}><strong>{Number(d.slice(-2))}</strong><i className={state.toLowerCase()}/></button>
      })}</div>
    </div>
    <Section title={dateLabel(selected,{weekday:'long',month:'long',day:'numeric'})}>
      <div className="panel content-card form-stack">
        {(byDay.get(selected)??[]).map(o=>{
          const w=completion.get(o.id)
          return <div key={o.id} className="scheduled-row"><div><strong>{o.plan.name}</strong><p>{o.skipped?'Skipped':w?'Completed':selected<today?'Missed':o.plan.minutes+' min · Scheduled'}</p></div>
            {!w&&!o.skipped&&<div className="quick-actions wrap"><button className="button primary" onClick={()=>start(o.plan,o)}>Start workout</button><button className="button secondary" onClick={()=>{setReschedule(o.id);setNewDay(o.day)}}>Reschedule</button><button className="button quiet" onClick={()=>void entry('schedule',o.id,{day:o.day,skipped:true})}>Skip</button></div>}</div>
        })}
        {logs.map(w=><WorkoutRow item={w} key={w.id} unit={data.profile.unit}/>)}
        {!byDay.get(selected)?.length&&!logs.length&&<p className="muted">No workout scheduled. {selected>=today?'Rest or start an open workout.':''}</p>}
        {findEntry(data,'checkin',selected)&&<TextLink to={'/check-in?day='+selected}>View check-in</TextLink>}
      </div>
    </Section>
    {reschedule&&<Modal title="Reschedule workout" close={()=>setReschedule(undefined)}><form className="form-stack" onSubmit={e=>{e.preventDefault();void entry('schedule',reschedule,{day:newDay});setParams({day:newDay});setReschedule(undefined)}}><label>New date<input type="date" value={newDay} required onChange={e=>setNewDay(e.target.value)}/></label><button className="button primary wide">Save date</button></form></Modal>}
  </div>
}
