import { useMemo, useState } from 'react'
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronRight, Clock3, Dumbbell, Flame, Moon, Play, Sparkles, Target, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Anatomy } from '../../components/Anatomy'
import { useApp } from '../../app/AppProvider'
import { combine } from '../../lib/fitness/metrics'
import { atUTC, dateLabel, plusDays, weekStart } from '../../lib/format/dates'
import { getEntries } from '../../lib/api/entries'
import { num, weight } from '../../lib/format/numbers'
import { schedule } from '../programs/schedule'
import { Empty, Section, TextLink } from '../../components/ui'
import { useCatalog } from '../exercises/catalog'
import { StartWorkoutDialog } from '../workouts/StartWorkoutDialog'
import { preferredWeekdays, suggestWorkout } from '../workouts/suggestion'
import { WorkoutRow } from '../workouts/WorkoutRow'
import { useStartWorkout } from '../workouts/useStartWorkout'
import { trainingStatus } from '../wellness/readiness'

export function Dashboard() {
  const {data} = useApp()
  const start = useStartWorkout()
  const catalog = useCatalog()
  const [startOptions, setStartOptions] = useState(false)
  const { today,check,recovery } = trainingStatus(data)
  const monday = weekStart(today)
  const week = Array.from({length:7}, (_,i) => plusDays(monday,i))
  const upcoming = useMemo(() => schedule(data,monday,plusDays(today,21)), [data,monday,today])
  const done = useMemo(() => data.workouts.filter(w=>w.status==='complete'), [data.workouts])
  const active = data.workouts.find(w=>w.status!=='complete')
  const completed = new Set(done.map(w=>w.occurrence))
  const plan = upcoming.find(d=>d.day===today && !d.skipped && !completed.has(d.id))
  const weekScheduled = upcoming.filter(d=>d.day<=week[6] && !d.skipped)
  const weekDone = done.filter(w=>w.day>=monday && w.day<=week[6])
  const scheduledDone = weekScheduled.filter(w=>completed.has(w.id)).length
  const thisWeek = combine(weekDone)
  const lastWeek = combine(done.filter(w=>w.day>=plusDays(monday,-7) && w.day<monday))
  const change = lastWeek.volume ? Math.round((thisWeek.volume-lastWeek.volume)/lastWeek.volume*100) : null
  const next = upcoming.find(d=>d.day>today && !d.skipped && !completed.has(d.id))
  const currentProgram = getEntries(data,'program').find(x=>x.value.active)
  const name = data.profile.name.trim().split(' ')[0]
  const hasToday = weekDone.some(w=>w.day===today)
  const recentPain = check?.value.pain && check.id >= plusDays(today, -2)
  const suggested = useMemo(() => recentPain ? undefined : suggestWorkout(data.profile, catalog, today), [data.profile, catalog, today, recentPain])
  const suggestedWeekdays = currentProgram ? [] : preferredWeekdays(data.profile)
  const optionalSuggestion = !suggested || hasToday || !suggestedWeekdays.includes(suggested.weekday)
  const heroWorkout = plan?.plan ?? (currentProgram || hasToday ? undefined : suggested)
  const descriptor = plan ? 'TODAY’S WORKOUT' : optionalSuggestion ? 'OPTIONAL WORKOUT' : 'SUGGESTED TODAY'
  const sleep = check?.value.sleep
  function openStart() {
    if (active) start()
    else setStartOptions(true)
  }
  return <div className="dashboard page">
    <div className="dashboard-greeting">
      <div><div className="overline"><i />{dateLabel(today,{weekday:'long',month:'long',day:'numeric'})}</div>
        <h1>Your training<span>.</span></h1><p>Good to see you, {name}. Here’s what’s on deck.</p></div>
      <Link className="button secondary calendar-button" to="/calendar"><CalendarDays size={17} /> Calendar</Link>
    </div>
    <div className="week-strip panel" aria-label="Training this week">
      <div className="week-summary"><span>This week</span><strong>{weekScheduled.length ? scheduledDone : weekDone.length}<small> / {weekScheduled.length || data.profile.days} sessions</small></strong></div>
      <div className="week-days">
      {week.map(d=>{
        const completedDay=weekDone.some(w=>w.day===d), scheduled=weekScheduled.some(w=>w.day===d)
        const preferred = suggestedWeekdays.includes(atUTC(d).getUTCDay() || 7)
        const label=completedDay?'Completed':scheduled?'Scheduled':preferred?'Preferred training day':d>today?'Upcoming':'Rest'
        return <Link key={d} className={'weekday '+(d===today?'is-today ':'')+(completedDay?'is-complete':'')} to={'/calendar?day='+d} aria-label={dateLabel(d,{weekday:'long',month:'long',day:'numeric'})+' · '+label} aria-current={d===today?'date':undefined}>
          <small>{dateLabel(d,{weekday:'short'})}</small><strong>{Number(d.slice(-2))}</strong><span className="day-mark">{completedDay?<Check size={11} strokeWidth={3} />:scheduled||preferred?<i />:<b />}</span>
        </Link>
      })}
      </div>
      <Link className="week-arrow" to="/calendar" aria-label="Open training calendar"><ChevronRight size={20} /></Link>
    </div>
    <div className="dashboard-pair">
      <section className="workout-hero">
        <div className="hero-photo" />
        <div className="hero-body">
          <div className="hero-label"><i />{active ? 'WORKOUT IN PROGRESS' : heroWorkout ? descriptor : hasToday ? 'TODAY’S TRAINING' : currentProgram ? 'REST DAY' : 'START TRAINING'}</div>
          <h2>{active?.name ?? heroWorkout?.name ?? (hasToday ? 'Workout complete' : currentProgram ? 'Room to recover' : 'Make today count')}</h2>
          {heroWorkout && !active ? <div className="hero-meta">
            <span><Dumbbell size={16} />{heroWorkout.movements.length} {heroWorkout.movements.length === 1 ? 'exercise' : 'exercises'}</span>
            <span><Clock3 size={16} />{plan ? '' : 'About '}{heroWorkout.minutes} min</span>
          </div> : <p>{active ? 'Pick up where you left off.' : next ? 'Next up · '+next.plan.name : 'Choose how you want to train today.'}</p>}
          <div className="hero-actions">
            <button className="button primary" onClick={openStart}>{active && <Play size={15} fill="currentColor" />}{active ? 'Resume workout' : 'Start Workout'}</button>
          </div>
        </div>
      </section>
      <section className="recovery-card panel">
        <div className="recovery-top"><div className="tile-icon recovery-icon"><Moon size={19} /></div>
          <Link to="/recovery" className="icon-button arrow-tile" aria-label="View recovery"><ArrowUpRight size={19} /></Link></div>
        <div className="recovery-title"><h2>Recovery</h2><p>{recovery.score===null?'Daily check-in':recovery.label}</p></div>
        <div className="recovery-content">
          <div className="recovery-ring" role="img" aria-label={recovery.score===null?'Readiness unavailable':'Estimated readiness '+recovery.score+' out of 100'}>
            <svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="36" /><circle cx="42" cy="42" r="36" pathLength="100" strokeDasharray={(recovery.score ?? 0)+' 100'} /></svg>
            <div><strong>{recovery.score ?? '—'}</strong><small>{recovery.score===null?'':'/ 100'}</small></div>
          </div>
          <div className="recovery-facts"><small><Moon size={14} /> Last logged sleep</small><strong>{sleep===undefined?'—':num(sleep,1)+' hr'}</strong>
            <Link className="text-link" to="/check-in">{check?.id===today?'Edit check-in':'Log check-in'} <ArrowRight size={14} /></Link></div>
        </div>
      </section>
    </div>
    <Section className="snapshot-section" title="Training snapshot" action={<TextLink to="/progress">View progress</TextLink>}>
      <div className="stat-grid">
        <div className="stat panel"><div className="stat-title"><span className="tile-icon"><TrendingUp size={19} /></span><span>Training volume</span></div><strong>{num(weight(thisWeek.volume,data.profile.unit))} <small>{data.profile.unit}</small></strong><p>{change!==null && <span className={change>=0?'positive':'negative'}>{change>=0?<ArrowUpRight size={13}/>:<ArrowDownRight size={13}/>} {Math.abs(change)}%</span>} {change===null?'This week':'vs. last week'}</p></div>
        <div className="stat panel"><div className="stat-title"><span className="tile-icon purple"><Target size={18} /></span><span>Working sets</span></div><strong>{thisWeek.sets}</strong><p>Across {weekDone.length} {weekDone.length===1?'workout':'workouts'} this week</p></div>
        <div className="stat panel"><div className="stat-title"><span className="tile-icon orange"><Flame size={19} /></span><span>Active calories</span></div><strong>{thisWeek.calories===null?'—':num(thisWeek.calories)} <small>kcal</small></strong><p>{thisWeek.calories===null?'Estimate unavailable':'Estimated this week'}</p></div>
      </div>
    </Section>
    <div className="dashboard-pair lower-pair">
      <Section title="Recent workouts" action={<TextLink to="/workouts">View history</TextLink>}>
        {done.length ? <div className="panel row-list">{done.slice(0,3).map(w=><WorkoutRow key={w.id} item={w} unit={data.profile.unit} />)}</div> :
          <Empty title="Your history starts here" detail="Finish a session to see it here." action={<button className="button secondary" onClick={openStart}>{active ? 'Resume workout' : 'Start Workout'}</button>} />}
      </Section>
      <Section title="Muscle activity" action={<TextLink to="/progress?tab=muscles">Explore</TextLink>}>
        <div className="panel anatomy-panel"><Anatomy metric={thisWeek} compact label="This week" /></div>
      </Section>
    </div>
    <div className="dashboard-pair dashboard-extras">
      <Link className="panel feature-link" to="/measurements"><span className="tile-icon"><Activity size={18}/></span><span><strong>Body measurements</strong><small>Log weight and measurements</small></span><ChevronRight size={18}/></Link>
      <Link className="panel feature-link" to="/coach"><span className="tile-icon purple"><Sparkles size={18}/></span><span><strong>Vero Coach</strong><small>Review your training and plan ahead</small></span><ChevronRight size={18}/></Link>
    </div>
    {startOptions && <StartWorkoutDialog scheduled={plan} suggested={suggested} optional={optionalSuggestion} close={() => setStartOptions(false)} />}
  </div>
}
