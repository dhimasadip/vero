import { useEffect, useRef, useState } from 'react'
import { Dumbbell, Play, Plus, Search, Timer } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

import { useStartWorkout } from './useStartWorkout'
import { api } from '../../lib/api/client'
import { useApp } from '../../app/AppProvider'
import { getEntries } from '../../lib/api/entries'
import type { Workout } from '../../lib/api/types'
import { Empty, Heading, Section, TextLink } from '../../components/ui'
import { WorkoutRow } from './WorkoutRow'

export function Workouts() {
  const {data} = useApp()
  const start = useStartWorkout()
  const { hash } = useLocation()
  const templateList = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (hash === '#templates') templateList.current?.scrollIntoView()
  }, [hash])
  const [query,setQuery]=useState('')
  const [older,setOlder]=useState<Workout[]>([])
  const [cursor,setCursor]=useState<string|null>(null)
  const [loading,setLoading]=useState(false)
  const [error,setError]=useState('')
  const active=data.workouts.find(w=>w.status!=='complete')
  const done=[...new Map([...older,...data.workouts].map(w=>[w.id,w])).values()].filter(w=>w.status==='complete').sort((a,b)=>b.day.localeCompare(a.day)||b.started-a.started)
  const templates=getEntries(data,'template')
  const list=done.filter(w=>(w.name+' '+w.movements.map(m=>m.exercise.name).join(' ')).toLowerCase().includes(query.toLowerCase().trim()))
  async function loadOlder(){
    setLoading(true);setError('')
    try {
      const last=done.at(-1)
      const key=cursor ?? (last ? last.day+'~'+last.id : '')
      const result=await api<{items:Workout[],next:string}>('/workouts?before='+encodeURIComponent(key))
      setOlder([...older,...result.items]);setCursor(result.next)
    } catch (err) {setError((err as Error).message)} finally {setLoading(false)}
  }
  return <div className="page stack">
    <Heading title="Workouts" detail="Start a session, revisit your lifts, or train from a template." action={<button className="button primary" onClick={()=>start()}><Plus size={18}/>{active?'Resume workout':'New workout'}</button>} />
    <div className="quick-actions"><Link to="/exercises" className="button secondary"><Dumbbell size={17}/> Exercise library</Link><Link to="/cardio" className="button secondary"><Timer size={17}/> Log cardio</Link></div>
    <Section title="Workout templates">
      <div id="templates" ref={templateList} className="three-cols">{[...templates.map(t=>t.value),...data.starterDays].map(t=><div key={t.id} className="panel content-card template-tile"><div className="tile-icon"><Dumbbell size={18}/></div><h3>{t.name}</h3><p>{t.movements.length} exercises · {t.minutes} min</p><button className="button secondary" onClick={()=>start(t)}><Play size={14}/> Use template</button></div>)}</div>
    </Section>
    <Section title="History" action={<TextLink to="/calendar">Calendar</TextLink>}>
      <div className="panel row-list"><div className="search-box"><Search size={17}/><input aria-label="Search workouts" placeholder="Search workouts" value={query} onChange={e=>setQuery(e.target.value)}/></div>
      {list.map(w=><WorkoutRow key={w.id} item={w} unit={data.profile.unit}/>)}
      {!list.length&&<Empty title={query?'No matches':'No completed workouts yet'} detail={query?'Try an exercise or a different workout name.':'Your completed workouts will show up here.'}/>}
      {(done.length>=99||cursor) && cursor!=='' && <button className="button secondary" onClick={()=>void loadOlder()} disabled={loading}>{loading?'Loading…':'Load older workouts'}</button>}
      {error && <p role="alert">{error}</p>}</div>
    </Section>
  </div>
}
