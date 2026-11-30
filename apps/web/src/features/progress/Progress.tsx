import { useMemo, useState } from 'react'
import { Activity, Dumbbell, Flame, HeartPulse, Target, Trophy } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { Anatomy } from '../../components/Anatomy'
import { useApp } from '../../app/AppProvider'
import { combine } from '../../lib/fitness/metrics'
import { dateLabel, localDay, plusDays, weekStart } from '../../lib/format/dates'
import { muscleNames } from '../../components/muscles'
import { num, weight } from '../../lib/format/numbers'
import { schedule } from '../programs/schedule'
import { Empty, Heading, Section, TextLink } from '../../components/ui'

import { BarChart } from '../../components/BarChart'

export function Progress(){
  const {data}=useApp()
  const [query,setQuery]=useSearchParams()
  const tab=query.get('tab')||'training'
  const today=localDay(data.profile.timezone)
  const [period,setPeriod]=useState('28')
  const [customFrom,setCustomFrom]=useState(plusDays(today,-27))
  const [customTo,setCustomTo]=useState(today)
  const [exercise,setExercise]=useState('')
  const [compare,setCompare]=useState(false)
  const from=period==='custom'?customFrom||today:plusDays(today,1-Number(period))
  const to=period==='custom'?customTo||today:today
  const countDays=Math.round((Date.parse(to)-Date.parse(from))/86400000)+1
  const done=useMemo(()=>data.workouts.filter(w=>w.status==='complete'),[data.workouts])
  const selected=done.filter(w=>w.day>=from&&w.day<=to)
  const metric=combine(selected)
  const previous=combine(done.filter(w=>w.day>=plusDays(from,-Math.max(1,countDays))&&w.day<from))
  const units=data.profile.unit
  const start=weekStart(from)
  const volumeByWeek=new Map<string,number>()
  for(const w of selected){const week=weekStart(w.day);volumeByWeek.set(week,(volumeByWeek.get(week)??0)+w.metrics.volume)}
  const weekCount=Math.max(1,Math.floor((Date.parse(to)-Date.parse(start))/604800000)+1)
  const step=Math.ceil(weekCount/14)
  const totals=Array<number>(Math.ceil(weekCount/step)).fill(0)
  for(const [day,volume] of volumeByWeek){
    const index=Math.floor((Date.parse(day)-Date.parse(start))/(604800000*step))
    if(index>=0&&index<totals.length)totals[index]+=volume
  }
  const points=totals.map((total,i)=>({label:dateLabel(plusDays(start,i*7*step)),value:weight(total,units)}))
  const records=Object.values(metric.records).sort((a,b)=>b.kg-a.kg)
  const movement=records.some(r=>r.exerciseId===exercise)?exercise:records[0]?.exerciseId
  const strengthPoints=[...selected].reverse().filter(w=>w.metrics.records[movement]).map(w=>({label:dateLabel(w.day),value:weight(w.metrics.records[movement].kg,units)})).slice(-12)
  const eligible=schedule(data,from,to).filter(o=>o.day<=today&&!o.skipped)
  const completed=new Set(done.map(w=>w.occurrence))
  const adherence=eligible.length?Math.round(100*eligible.filter(o=>completed.has(o.id)).length/eligible.length):null
  return <div className="page stack"><Heading title="Progress" detail="See how your consistency and strength are changing over time." action={<Link to="/measurements" className="button secondary"><Activity size={17}/> Measurements</Link>}/>
    <div className="filter-line"><div className="segment scroll-tabs">{[['training','Training'],['strength','Strength'],['muscles','Muscles'],['recovery','Recovery'],['body','Body']].map(([k,name])=><button key={k} aria-pressed={tab===k} onClick={()=>setQuery({tab:k})}>{name}</button>)}</div>
    <label className="period-select"><span className="visually-hidden">Date range</span><select value={period} onChange={e=>setPeriod(e.target.value)}><option value="7">Last 7 days</option><option value="28">Last 4 weeks</option><option value="90">Last 90 days</option><option value="365">Last year</option><option value="custom">Custom range</option></select></label></div>
    {period==='custom'&&<div className="two-cols"><label>From<input type="date" value={customFrom} max={customTo} onChange={e=>setCustomFrom(e.target.value)}/></label><label>To<input type="date" value={customTo} min={customFrom} onChange={e=>setCustomTo(e.target.value)}/></label></div>}
    {tab==='training'&&<>
      <div className="stat-grid"><div className="panel stat"><div className="stat-title"><Dumbbell size={18}/> Volume</div><strong>{num(weight(metric.volume,units))} <small>{units}</small></strong><p>{metric.sets} working sets</p></div>
      <div className="panel stat"><div className="stat-title"><Flame size={18}/> Active calories</div><strong>{metric.calories===null?'—':num(metric.calories)} <small>kcal</small></strong><p>Estimated</p></div>
      <div className="panel stat"><div className="stat-title"><Target size={18}/> Adherence</div><strong>{adherence===null?'—':adherence+'%'}</strong><p>{eligible.length?eligible.length+' scheduled sessions':'No scheduled sessions'}</p></div></div>
      <Section title="Weekly training volume"><div className="panel content-card">{selected.length?<BarChart points={points} unit={units}/>:<Empty title="No training in this range" detail="Pick a wider date range or finish a workout to see your volume."/>}</div></Section>
    </>}
    {tab==='strength'&&<><Section title="Comparable load"><div className="panel content-card form-stack">{records.length?<><label>Exercise<select value={movement} onChange={e=>setExercise(e.target.value)}>{records.map(r=><option value={r.exerciseId} key={r.exerciseId}>{r.name}</option>)}</select></label><BarChart points={strengthPoints} unit={units}/></>:<Empty title="No comparable sets yet" detail="Complete a loaded working set to start tracking strength."/>}</div></Section>
      {records.length>0&&<Section title="Best sets in range"><div className="panel content-card">{records.map(r=><div className="list-line" key={r.exerciseId}><span><Trophy size={16}/> {r.name}</span><strong>{weight(r.kg,units)} {units} × {r.reps}{r.e1rm>0&&<small> · {weight(r.e1rm,units)} {units} est. 1RM</small>}</strong></div>)}</div></Section>}</>}
    {tab==='muscles'&&<Section title="Muscle distribution" action={<button className="button secondary" aria-pressed={compare} onClick={()=>setCompare(!compare)}>{compare?'Hide comparison':'Compare periods'}</button>}>
      <div className={'panel content-card '+(compare?'two-cols':'')}><Anatomy metric={metric} label={dateLabel(from)+' – '+dateLabel(to)}/>
      {compare&&<Anatomy metric={previous} label="Previous period"/>}</div>
      {compare&&<div className="panel content-card">{Object.entries(muscleNames).map(([id,name])=>{const delta=(metric.muscles[id]?.direct??0)-(previous.muscles[id]?.direct??0);return <div className="list-line" key={id}>{name}<strong>{delta>0?'+':''}{delta} direct sets</strong></div>})}</div>}</Section>}
    {tab==='recovery'&&<div className="panel content-card"><div className="tile-icon purple"><HeartPulse size={20}/></div><h2>Recovery and sleep</h2><p className="muted">Review your latest check-ins and reported soreness.</p><TextLink to="/recovery">Open recovery</TextLink></div>}
    {tab==='body'&&<div className="panel content-card"><div className="tile-icon"><Activity size={20}/></div><h2>Body measurements</h2><p className="muted">See body weight and circumference trends.</p><TextLink to="/measurements">Open measurements</TextLink></div>}
  </div>
}
