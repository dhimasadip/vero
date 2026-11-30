import { useState } from 'react'
import type { FormEvent } from 'react'
import { Activity, CalendarDays, Check, Flame, Moon, Plus, Ruler, Timer } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Anatomy } from '../../components/Anatomy'
import { trainingStatus } from './readiness'
import { BarChart } from '../../components/BarChart'
import { Photos } from './Photos'
import { useApp } from '../../app/AppProvider'
import { dateLabel, isDay, localDay } from '../../lib/format/dates'
import { emptyMetrics } from '../../lib/fitness/metrics'
import { findEntry, getEntries } from '../../lib/api/entries'
import { id } from '../../lib/id'
import { kgValue, num, weight } from '../../lib/format/numbers'
import { muscleNames } from '../../components/muscles'
import type { Cardio as ActivityLog, CheckIn as Condition, Measurement } from '../../lib/api/types'
import { Empty, Heading, Modal, NumberField, Section } from '../../components/ui'

export function CheckIn(){
  const {data}=useApp()
  const today=localDay(data.profile.timezone)
  const [params,setParams]=useSearchParams()
  const requested=params.get('day')
  const day=isDay(requested)&&requested<=today?requested:today
  return <CheckInForm key={day} day={day} today={today} selectDay={v=>setParams({day:v})}/>
}
function CheckInForm({day,today,selectDay}:{day:string;today:string;selectDay:(s:string)=>void}){
  const {data,entry,toast}=useApp()
  const navigate=useNavigate()
  const existing=findEntry(data,'checkin',day)?.value
  const measurement=findEntry(data,'measurement',day)?.value
  const units=data.profile.unit
  const [v,setV]=useState<Condition>(existing??{})
  const [body,setBody]=useState<number|undefined>(measurement?.weight===undefined?undefined:weight(measurement.weight,units))
  const [unusual,setUnusual]=useState(false)
  function save(){
    void entry('checkin',day,v)
    if(body!==undefined)void entry('measurement',day,{...measurement,weight:kgValue(body,units)})
    toast('Check-in queued');navigate('/recovery')
  }
  const scales=[['quality','Sleep quality','Poor','Great'],['energy','Energy','Low','High'],['fatigue','Fatigue','Low','High'],['stress','Stress','Low','High'],['motivation','Motivation','Low','High']] as const
  return <div className="page stack"><Heading title="Daily check-in" detail="A quick note on how you feel. Any field can be left blank." back="/dashboard"/>
    <form className="form-stack" onSubmit={e=>{e.preventDefault();if(v.sleep!==undefined&&(v.sleep<3||v.sleep>12)){setUnusual(true);return}save()}}>
      <div className="panel content-card form-stack"><div className="section-head"><h2><Moon size={20}/> Sleep & energy</h2></div>
      <div className="two-cols"><label>Check-in date<input aria-label="Check-in date" type="date" max={today} value={day} onChange={e=>{if(e.target.value)selectDay(e.target.value)}}/></label><NumberField label="Sleep hours" min={0} max={24} step={0.1} value={v.sleep} onChange={sleep=>setV({...v,sleep})} placeholder="e.g. 7.5"/></div>
      {scales.map(([key,label,lo,hi])=><div className="rating" key={key}><strong>{label}</strong><div className="rating-values" role="group" aria-label={label}>{[1,2,3,4,5].map(n=><button type="button" key={n} aria-label={label+' '+n} aria-pressed={v[key]===n} onClick={()=>setV({...v,[key]:v[key]===n?undefined:n})}>{n}</button>)}</div><div className="section-head muted"><small>{lo}</small><small>{hi}</small></div></div>)}
      </div>
      <div className="panel content-card form-stack"><h2><Activity size={20}/> Condition</h2><label className="inline-label"><input type="checkbox" checked={v.pain??false} onChange={e=>setV({...v,pain:e.target.checked})}/> I have unusual pain or an injury</label>
      <details className="details"><summary>Muscle soreness <small>Optional</small></summary>{Object.entries(muscleNames).map(([key,name])=><label className="list-line" key={key}>{name}<select aria-label={name+' soreness'} value={v.soreness?.[key]??''} onChange={e=>{const soreness={...v.soreness};if(e.target.value==='')delete soreness[key];else soreness[key]=Number(e.target.value);setV({...v,soreness})}}><option value="">Unknown</option><option value="0">None</option><option value="1">Mild</option><option value="2">Moderate</option><option value="3">Severe</option></select></label>)}</details>
      <NumberField label={'Body weight ('+units+')'} min={0.1} max={units==='kg'?650:1433} value={body} onChange={setBody} placeholder="Optional"/>
      <label>Notes<textarea value={v.notes??''} onChange={e=>setV({...v,notes:e.target.value})} maxLength={2000} placeholder="Anything else to remember?"/></label></div>
      <button className="button primary align-start"><Check size={17}/> Save check-in</button>
    </form>
    {unusual&&<Modal title="Confirm sleep hours" close={()=>setUnusual(false)}><p>You entered {v.sleep} hours. Save this duration?</p><button className="button primary wide" onClick={save}>Save check-in</button></Modal>}
  </div>
}

export function Recovery(){
  const {data}=useApp()
  const {today,check,recovery}=trainingStatus(data)
  const history=getEntries(data,'checkin').filter(v=>v.id<=today).sort((a,b)=>b.id.localeCompare(a.id))
  const sleep=history.filter(v=>v.value.sleep!==undefined).slice(0,10).reverse().map(v=>({label:dateLabel(v.id),value:v.value.sleep!}))
  return <div className="page stack"><Heading title="Recovery" detail="Your recent sleep, energy, and muscle soreness." back="/dashboard" action={<Link to="/check-in" className="button primary"><Plus size={18}/>{check?.id===today?'Edit check-in':'Log check-in'}</Link>}/>
    <div className="panel content-card form-stack"><div className="tile-icon purple"><Moon size={20}/></div><h2>{recovery.label}{recovery.score!==null&&' · '+recovery.score+'/100'}</h2>
      <p className="muted">{check?'Latest check-in · '+dateLabel(check.id):'Log a check-in to get a readiness estimate.'} Readiness is a heuristic based on what you log.</p>
      {recovery.factors.map(f=><div className="list-line" key={f}>{f}</div>)}</div>
    <Section title="Sleep history"><div className="panel content-card">{sleep.length?<BarChart points={sleep} unit="hours"/>:<Empty title="No sleep recorded" detail="Add sleep hours to your next check-in."/>}</div></Section>
    <Section title="Reported soreness"><div className="panel content-card"><Anatomy metric={emptyMetrics()} recovery={check?.value.soreness??{}} label="Latest check-in"/></div></Section>
    <Section title="Recent check-ins"><div className="panel content-card">{history.map(h=><Link key={h.id} to={'/check-in?day='+h.id} className="list-line"><span><CalendarDays size={16}/> {dateLabel(h.id)}</span><strong>{h.value.sleep===undefined?'Sleep unknown':h.value.sleep+' hr sleep'}</strong></Link>)}{!history.length&&<p className="muted">Your check-ins will show here.</p>}</div></Section>
  </div>
}

const measurements=[['weight','Body weight'],['waist','Waist'],['chest','Chest'],['shoulders','Shoulders'],['arms','Arms'],['forearms','Forearms'],['hips','Hips'],['thighs','Thighs'],['calves','Calves'],['bodyFat','Body fat']] as const
export function Measurements(){
  const {data}=useApp()
  const today=localDay(data.profile.timezone)
  const [day,setDay]=useState(today)
  const items=getEntries(data,'measurement').sort((a,b)=>b.id.localeCompare(a.id))
  const tracked=items.filter(e=>e.value.weight!==undefined)
  const unit=data.profile.unit
  return <div className="page stack"><Heading title="Body measurements" detail="Track changes over time with your own measurements." back="/progress"/>
    <MeasurementForm key={day} day={day} today={today} setDay={setDay}/>
    <Photos/>
    <Section title="Body weight trend"><div className="panel content-card">{tracked.length?<BarChart unit={unit} points={tracked.slice(0,12).reverse().map(e=>({label:dateLabel(e.id),value:weight(e.value.weight!,unit)}))}/>:<Empty title="No weight entries" detail="Log body weight to see your trend."/>}</div></Section>
    <Section title="Entries"><div className="panel content-card">{items.length?items.map(e=><button key={e.id} className="list-line" onClick={()=>{setDay(e.id);window.scrollTo(0,0)}}><span><Ruler size={16}/> {dateLabel(e.id)}</span><strong>{e.value.weight===undefined?Object.keys(e.value).length+' fields':weight(e.value.weight,unit)+' '+unit}</strong></button>):<p className="muted">No measurements saved yet.</p>}</div></Section>
  </div>
}
function MeasurementForm({day,today,setDay}:{day:string;today:string;setDay:(day:string)=>void}){
  const {data,entry,remove,toast}=useApp()
  const existing=findEntry(data,'measurement',day)
  const [value,setValue]=useState<Measurement>(existing?.value??{})
  const [del,setDel]=useState(false)
  const unit=data.profile.unit
  return <><form className="panel content-card form-stack" onSubmit={e=>{e.preventDefault();if(!measurements.some(([k])=>value[k]!==undefined)){toast('Enter at least one measurement.');return}void entry('measurement',day,value);toast('Measurements queued')}}>
    <div className="section-head"><h2>Log measurements</h2></div>
    <div className="two-cols"><label>Date<input type="date" value={day} max={today} onChange={e=>e.target.value&&setDay(e.target.value)}/></label>
    <NumberField label={'Body weight ('+unit+')'} min={0.1} value={value.weight===undefined?undefined:weight(value.weight,unit)} onChange={n=>setValue({...value,weight:n===undefined?undefined:kgValue(n,unit)})}/></div>
    <details className="details"><summary>More measurements <small>Optional</small></summary><div className="form-stack" style={{paddingBlock:12}}>
      <div className="two-cols">{measurements.slice(1).map(([key,label])=><NumberField key={key} label={label+(key==='bodyFat'?' (%)':' (cm)')} min={0.1} max={key==='bodyFat'?100:650} value={value[key]} onChange={n=>setValue({...value,[key]:n})}/>)}</div>
      <label className="inline-label"><input type="checkbox" checked={value.bodyFatEstimated??false} onChange={e=>setValue({...value,bodyFatEstimated:e.target.checked})}/> Body fat is self-estimated</label>
    </div></details>
    <div className="quick-actions"><button className="button primary"><Check size={17}/> Save measurements</button>{existing&&<button type="button" className="button quiet danger-text" onClick={()=>setDel(true)}>Delete entry</button>}</div>
  </form>{del&&<Modal title="Delete these measurements?" close={()=>setDel(false)}><button className="button danger wide" onClick={()=>{void remove('measurement',day);setValue({});setDel(false)}}>Delete measurements</button></Modal>}</>
}

export function Cardio(){
  const {data,entry,toast}=useApp()
  const today=localDay(data.profile.timezone)
  const [form,setForm]=useState<ActivityLog>({name:'Running',day:today,minutes:0,distance:0,intensity:'Moderate',notes:''})
  const history=getEntries(data,'cardio').sort((a,b)=>b.value.day.localeCompare(a.value.day))
  function save(e:FormEvent){e.preventDefault();void entry('cardio',id(),form);setForm({...form,minutes:0,distance:0,notes:''});toast('Cardio activity queued')}
  return <div className="page stack"><Heading title="Cardio" detail="Record distance, time, and how hard the session felt." back="/workouts"/>
    <form onSubmit={save} className="panel content-card form-stack">
      <div className="two-cols"><label>Activity<select value={form.name} onChange={e=>setForm({...form,name:e.target.value})}>{['Running','Walking','Cycling','Rowing','Elliptical','Swimming','Other'].map(v=><option key={v}>{v}</option>)}</select></label><label>Date<input type="date" required value={form.day} onChange={e=>setForm({...form,day:e.target.value})}/></label></div>
      <div className="two-cols"><NumberField label="Duration (min)" value={form.minutes||undefined} min={0.1} max={1440} required onChange={n=>setForm({...form,minutes:n??0})}/><NumberField label="Distance (km)" value={form.distance||undefined} max={1000} onChange={n=>setForm({...form,distance:n??0})}/></div>
      <label>Intensity<select value={form.intensity} onChange={e=>setForm({...form,intensity:e.target.value})}>{['Easy','Moderate','Hard'].map(v=><option key={v}>{v}</option>)}</select></label>
      <label>Notes<textarea value={form.notes} maxLength={2000} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
      <button className="button primary align-start"><Timer size={17}/> Save activity</button>
    </form>
    <Section title="Cardio history"><div className="panel content-card">{history.map(({id,value:v})=>{
      const mass=data.profile.weight
      const met=v.intensity==='Easy'?3:v.intensity==='Moderate'?5:8
      return <div className="list-line" key={id}><span><Activity size={16}/> {v.name} · {dateLabel(v.day)}</span><strong>{v.minutes} min{v.distance>0?' · '+v.distance+' km · '+num(v.minutes/v.distance,1)+' min/km':''}{mass>0&&<small><Flame size={13}/> {Math.round((met-1)*3.5*mass/200*v.minutes)} kcal est.</small>}</strong></div>
    })}{!history.length&&<p className="muted">No cardio sessions yet.</p>}</div></Section>
  </div>
}
