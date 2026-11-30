import type { Data, Movement, PlanDay } from '../../lib/api/types'
import { getEntries } from '../../lib/api/entries'
import { atUTC, plusDays, localDay } from '../../lib/format/dates'
import { sortWorkouts } from '../workouts/history'

export const weekdays = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']

export type Scheduled = { day: string; originalDay: string; plan: PlanDay; programName: string; version: number; id: string; skipped: boolean }
export function schedule(data: Data, from: string, to: string, includeFuture = false) {
  const revisions = [...getEntries(data, 'program-version').map(e => e.value), ...getEntries(data, 'program').map(e => e.value).filter(p => p.active || p.until)]
  const overrides = new Map(getEntries(data, 'schedule').map(e => [e.id, e.value]))
  const occurrences: Scheduled[] = []
  for (const p of revisions) {
    const days = new Map(p.days.map(d => [d.weekday, d]))
    const end = plusDays(p.start, p.weeks * 7)
    const earliest = p.effective && p.effective > p.start ? p.effective : p.start
    const latest = p.until && p.until < end ? p.until : end
    for (let day = earliest; day < latest; day = plusDays(day, 1)) {
      const plan = days.get(atUTC(day).getUTCDay() || 7)
      if (!plan) continue
      const oid = [p.id, plan.id, day].join('-')
      const edit = overrides.get(oid)
      const effective = edit?.day || day
      if (effective >= from && (effective <= to || includeFuture)) occurrences.push({ day: effective, originalDay: day, plan, programName: p.name, version: p.revision, id: oid, skipped: edit?.skipped ?? false })
    }
  }
  return occurrences.sort((a, b) => a.day.localeCompare(b.day))
}

export function progression(data: Data, move: Movement) {
  if (!['total','per-hand','added'].includes(move.exercise.load)) return null
  const today=localDay(data.profile.timezone)
  const checks=getEntries(data,'checkin').filter(e=>e.id<=today&&e.id>=plusDays(today,-2)).sort((a,b)=>b.id.localeCompare(a.id))
  if (checks[0]?.value.pain || (checks[0]?.value.fatigue??0)>=4) return null
  const comparable = sortWorkouts(data.workouts).filter(w=>w.status==='complete')
    .map(w=>({workout:w, movement:w.movements.find(m=>m.exercise.id===move.exercise.id&&m.exercise.load===move.exercise.load)}))
    .filter(row=>row.movement?.sets.some(s=>s.done&&s.type==='working')).slice(0,3)
  if(comparable.length<2)return null
  const [latest,prior] = comparable
  const priorSets = [latest,prior].map(row=>row.movement!.sets.filter(s=>s.done&&s.type==='working'))
  const load = priorSets[0][0].kg
  if(load<=0 || priorSets.some(sets=>sets.length<move.target||sets.some(s=>s.kg!==load||s.reps<move.high||!s.rpe&&s.rir===undefined||(s.rpe??0)>8||s.rir!==undefined&&s.rir<2)))return null
  const increment=move.exercise.load==='per-hand'?1:2.5
  const next=load+increment
  if(next<=move.kg)return null
  return {from:load,to:next,workouts:[latest.workout,prior.workout]}
}
