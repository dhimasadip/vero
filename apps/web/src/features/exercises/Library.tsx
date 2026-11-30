import { useMemo, useState } from 'react'
import { ChevronRight, Dumbbell, Plus, Search, SlidersHorizontal, Star } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Anatomy } from '../../components/Anatomy'
import { useApp } from '../../app/AppProvider'
import { dateLabel } from '../../lib/format/dates'
import { emptyMetrics } from '../../lib/fitness/metrics'
import { findEntry, getEntries } from '../../lib/api/entries'
import { id } from '../../lib/id'
import { muscleNames } from '../../components/muscles'
import { weight } from '../../lib/format/numbers'
import type { Exercise } from '../../lib/api/types'
import { Empty, Heading, Modal, Section } from '../../components/ui'
import { useCatalog } from './catalog'

const equipment=['Barbell','Dumbbell','Cable','Machine','Bodyweight','Other']
export function Library(){
  const catalog=useCatalog()
  const {data}=useApp()
  const [query,setQuery]=useState('')
  const [muscle,setMuscle]=useState('')
  const [gear,setGear]=useState('')
  const [pattern,setPattern]=useState('')
  const [favorites,setFavorites]=useState(false)
  const [filter,setFilter]=useState(false)
  const [edit,setEdit]=useState(false)
  const saved=useMemo(()=>new Set(getEntries(data,'favorite').map(e=>e.id)),[data.entries])
  const matches=useMemo(()=>{
    const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean)
    return catalog.filter(e=>terms.every(t=>(e.name+' '+e.aliases+' '+e.equipment).toLowerCase().includes(t))&&(!muscle||e.primary.includes(muscle)||e.secondary.includes(muscle))&&(!gear||e.equipment===gear)&&(!pattern||e.pattern===pattern)&&(!favorites||saved.has(e.id)))
  },[catalog,query,muscle,gear,pattern,favorites,saved])
  return <div className="page stack"><Heading title="Exercise library" detail="Find the right movement for your equipment and training goals." back="/workouts" action={<button className="button primary" onClick={()=>setEdit(true)}><Plus size={17}/> Create exercise</button>}/>
    <div className="library-tools"><div className="search-box"><Search size={19}/><input type="search" aria-label="Search exercise library" placeholder="Search by exercise or equipment" onChange={e=>setQuery(e.target.value)} value={query}/></div>
      <button className="button secondary" aria-pressed={filter} onClick={()=>setFilter(true)}><SlidersHorizontal size={17}/> Filters{[muscle,gear,pattern].filter(Boolean).length>0?' · '+[muscle,gear,pattern].filter(Boolean).length:''}</button>
      <button className="icon-button bordered" onClick={()=>setFavorites(!favorites)} aria-label="Show favorites" aria-pressed={favorites}><Star size={18} fill={favorites?'currentColor':'none'}/></button></div>
    <div className="panel row-list"><div className="list-caption">{matches.length} {matches.length===1?'exercise':'exercises'}</div>{matches.map(e=><Link key={e.id} className="workout-row" to={'/exercises/'+e.id}>
      <span className="row-icon"><Dumbbell size={18}/></span><span className="row-title"><strong>{e.name}</strong><small>{e.equipment} · {e.primary.map(m=>muscleNames[m]).join(', ')||e.pattern}</small></span>{saved.has(e.id)&&<Star size={15}/>}<ChevronRight size={17}/></Link>)}
      {!matches.length&&<Empty title="No matching exercises" detail="Try another name or clear a filter."/>}</div>
    {filter&&<Modal title="Filter exercises" close={()=>setFilter(false)}><div className="form-stack">
      <label>Muscle<select value={muscle} onChange={e=>setMuscle(e.target.value)}><option value="">All muscles</option>{Object.entries(muscleNames).map(([k,m])=><option value={k} key={k}>{m}</option>)}</select></label>
      <label>Equipment<select value={gear} onChange={e=>setGear(e.target.value)}><option value="">All equipment</option>{equipment.map(m=><option key={m}>{m}</option>)}</select></label>
      <label>Movement pattern<select value={pattern} onChange={e=>setPattern(e.target.value)}><option value="">All patterns</option>{[...new Set(catalog.map(e=>e.pattern))].filter(Boolean).sort().map(m=><option key={m}>{m}</option>)}</select></label>
      <div className="form-actions"><button className="button quiet" onClick={()=>{setMuscle('');setGear('');setPattern('')}}>Clear filters</button><button className="button primary" onClick={()=>setFilter(false)}>Show exercises</button></div>
    </div></Modal>}
    {edit&&<ExerciseForm close={()=>setEdit(false)}/>}
  </div>
}
function ExerciseForm({original,close}:{original?:Exercise;close:()=>void}){
  const {entry,toast}=useApp()
  const [e,setE]=useState<Exercise>(original??{id:id(),name:'',equipment:'Barbell',pattern:'',load:'total',primary:[],secondary:[],aliases:'',cue:''})
  const addMuscle=(field:'primary'|'secondary',muscle:string)=>{if(muscle&&!e[field].includes(muscle))setE({...e,[field]:[...e[field],muscle]})}
  return <Modal title={original?'Edit exercise':'Create exercise'} close={close}><form className="form-stack" onSubmit={event=>{event.preventDefault();void entry('exercise',e.id,e);toast('Exercise changes queued');close()}}>
    <label>Name<input maxLength={80} required value={e.name} onChange={v=>setE({...e,name:v.target.value})}/></label>
    <div className="two-cols"><label>Equipment<select value={e.equipment} onChange={v=>setE({...e,equipment:v.target.value})}>{equipment.map(v=><option key={v}>{v}</option>)}</select></label>
    <label>Load type<select value={e.load} onChange={v=>setE({...e,load:v.target.value as Exercise['load']})}>{['total','per-hand','added','assisted','bodyweight','time'].map(v=><option key={v}>{v}</option>)}</select></label></div>
    <label>Movement pattern<input maxLength={40} value={e.pattern} onChange={v=>setE({...e,pattern:v.target.value})}/></label>
    {(['primary','secondary'] as const).map(field=><div key={field}><label>{field==='primary'?'Primary':'Secondary'} muscles<select value="" onChange={v=>addMuscle(field,v.target.value)}><option value="">Choose a muscle</option>{Object.entries(muscleNames).map(([k,name])=><option value={k} key={k}>{name}</option>)}</select></label><div className="quick-actions wrap">{e[field].map(m=><button key={m} type="button" className="button secondary" onClick={()=>setE({...e,[field]:e[field].filter(v=>v!==m)})}>{muscleNames[m]} ×</button>)}</div></div>)}
    <label>Instructions and cues<textarea maxLength={1500} value={e.cue} onChange={v=>setE({...e,cue:v.target.value})}/></label>
    <button className="button primary">Save exercise</button>
  </form></Modal>
}
export function ExerciseDetail(){
  const {id:key}=useParams()
  const {data,entry,remove}=useApp()
  const [editing,setEditing]=useState(false)
  const custom=key?findEntry(data,'exercise',key):undefined
  const e=custom?.value??data.catalog.find(v=>v.id===key)
  if(!e)return <div className="page"><Heading title="Exercise not found" back="/exercises"/></div>
  const favorites=Boolean(findEntry(data,'favorite',e.id))
  const logs=data.workouts.filter(w=>w.status==='complete'&&w.movements.some(m=>m.exercise.id===e.id&&m.sets.some(s=>s.done)))
  return <div className="page stack">
    <Heading title={e.name} detail={e.equipment+' · '+e.pattern+(e.archived?' · Archived':'')} back="/exercises" action={<button className="button secondary" aria-pressed={favorites} onClick={()=>favorites?void remove('favorite',e.id):void entry('favorite',e.id,true)}><Star size={17} fill={favorites?'currentColor':'none'}/> {favorites?'Saved':'Favorite'}</button>}/>
    <div className="panel content-card"><h2>Technique</h2><p>{e.cue||'No technique cues recorded.'}</p>{custom&&<div className="quick-actions"><button className="button secondary" onClick={()=>setEditing(true)}>Edit exercise</button><button className="button quiet" onClick={()=>void entry('exercise',e.id,{...e,archived:!e.archived})}>{e.archived?'Restore':'Archive'}</button></div>}</div>
    <Section title="Muscles targeted"><div className="panel content-card"><Anatomy metric={emptyMetrics()} exercise={e}/></div></Section>
    <Section title="Your exercise history"><div className="panel content-card">{logs.length?logs.map(w=><Link key={w.id} className="list-line" to={'/workouts/'+w.id}>{dateLabel(w.day)} <strong>{w.metrics.records[e.id]?weight(w.metrics.records[e.id].kg,data.profile.unit)+' '+data.profile.unit+' × '+w.metrics.records[e.id].reps:w.movements.filter(m=>m.exercise.id===e.id).flatMap(m=>m.sets).filter(s=>s.done).length+' sets'}</strong></Link>):<p className="muted">Log this exercise to see your performance here.</p>}</div></Section>
    {editing&&<ExerciseForm original={e} close={()=>setEditing(false)}/>}
  </div>
}
