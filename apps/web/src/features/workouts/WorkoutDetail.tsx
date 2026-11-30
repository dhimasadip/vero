import { useEffect, useState } from 'react'
import { Clock3, Dumbbell, Plus, Trash2, Trophy } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Anatomy } from '../../components/Anatomy'
import { createWorkout } from './drafts'
import { api } from '../../lib/api/client'
import { useApp } from '../../app/AppProvider'
import { dateLabel } from '../../lib/format/dates'
import { num, weight } from '../../lib/format/numbers'
import type { Workout } from '../../lib/api/types'
import { Heading, Modal, Section } from '../../components/ui'
import { WorkoutSharing } from '../social/WorkoutSharing'

import { WorkoutEditor } from './WorkoutEditor'

export function WorkoutDetail() {
  const { id: key }=useParams()
  const {data,workout,deleteWorkout,status}=useApp()
  const navigate=useNavigate()
  const [loaded,setLoaded]=useState<Workout>()
  const [error,setError]=useState('')
  const [editing,setEditing]=useState(false)
  const [deleting,setDeleting]=useState(false)
  const local=data.workouts.find(v=>v.id===key)
  const w=local??loaded
  useEffect(()=>{if(!local&&key)void api<Workout>('/workouts/'+key).then(setLoaded,e=>setError(e.message))},[key,local])
  if(!w)return <div className="page"><Heading title="Workout details" back="/workouts"/><p>{error||'Loading workout…'}</p></div>
  if(w.status!=='complete')return <div className="page stack"><Heading title={w.name} back="/workouts"/><Link className="button primary" to="/workouts/active">Resume workout</Link></div>
  if(editing)return <WorkoutEditor item={w} historical closeEditor={()=>setEditing(false)}/>
  const {metrics}=w
  const unit=data.profile.unit
  const earlier=data.workouts.filter(x=>x.status==='complete'&&x.started<w.started)
  const prs=Object.values(metrics.records).filter(r=>r.kg>Math.max(0,...earlier.map(p=>p.metrics.records[r.exerciseId]?.kg??0)))
  return <div className="page stack">
    <Heading title={w.name} back="/workouts" detail={'Workout summary · '+dateLabel(w.day,{weekday:'long',month:'long',day:'numeric'})}
      action={<button className="button secondary" onClick={()=>setEditing(true)}>Edit workout</button>}/>
    <div className="stat-grid">
      <div className="panel stat"><div className="stat-title"><Clock3 size={18}/> Duration</div><strong>{metrics.minutes} <small>min</small></strong></div>
      <div className="panel stat"><div className="stat-title"><Dumbbell size={18}/> Working volume</div><strong>{num(weight(metrics.volume,unit))} <small>{unit}</small></strong><p>{metrics.sets} working sets</p></div>
      <div className="panel stat"><div className="stat-title">Estimated active calories</div><strong>{metrics.calories??'—'} <small>kcal</small></strong><p>{metrics.grossCalories===null?'Body weight needed':metrics.grossCalories+' kcal gross estimate'}</p></div>
    </div>
    <WorkoutSharing key={w.id} workout={w}/>
    <Section title="Muscles trained"><div className="panel content-card"><Anatomy metric={metrics}/></div></Section>
    {prs.length>0&&<Section title="Load records"><div className="panel content-card">{prs.map(p=><div className="list-line" key={p.exerciseId}><span><Trophy size={16}/> {p.name}</span><strong>{weight(p.kg,unit)} {unit}</strong></div>)}</div></Section>}
    <Section title="Exercise breakdown"><div className="panel content-card">{w.movements.map(m=><details key={m.id} className="details"><summary>{m.exercise.name} <small>{m.sets.filter(s=>s.done).length} sets</small></summary>
      {m.sets.filter(s=>s.done).map((s,i)=><div key={s.id} className="list-line"><span>Set {i+1} · {s.type}</span><strong>{m.exercise.load==='time'?s.seconds+' s':(s.kg?weight(s.kg,unit)+' '+unit+' × ':'')+s.reps+' reps'}</strong></div>)}</details>)}
      {w.notes&&<p>{w.notes}</p>}</div></Section>
    <div className="quick-actions"><button className="button secondary" onClick={()=>{if(!data.workouts.some(x=>x.status!=='complete'))void workout(createWorkout(data,{id:w.id,name:w.name,minutes:metrics.minutes,weekday:1,movements:w.movements}));navigate('/workouts/active')}}><Plus size={16}/> Repeat workout</button>
      <Link className="button secondary" to={'/coach?review='+w.id}>Ask Coach for a review</Link>
      <button className="button quiet danger-text" onClick={()=>setDeleting(true)}><Trash2 size={16}/> Delete workout</button><span className="save-status">{status}</span></div>
    {deleting&&<Modal title="Delete workout?" close={()=>setDeleting(false)}><p>This session will be removed from history and its sets will no longer count toward progress. Any shared post for this workout will also be removed.</p><button className="button danger wide" onClick={()=>{void deleteWorkout(w);navigate('/workouts')}}>Delete workout</button></Modal>}
  </div>
}
