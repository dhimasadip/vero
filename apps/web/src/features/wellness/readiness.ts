import type { CheckIn, Data } from '../../lib/api/types'
import { getEntries } from '../../lib/api/entries'
import { localDay, plusDays } from '../../lib/format/dates'
import { num } from '../../lib/format/numbers'

export function readiness(checkin?: CheckIn, workload = 0) {
  const factors: string[] = []
  let sum = 0
  let weight = 0
  function factor(score: number, influence: number, note: string) { sum += score * influence; weight += influence; factors.push(note) }
  if (checkin?.pain) return { score: null, label: 'Take it easy', factors: ['Pain was reported. Avoid pushing through it and consider speaking with a qualified professional.'] }
  if (checkin?.sleep !== undefined) factor(Math.min(100, checkin.sleep / 8 * 100), 3, num(checkin.sleep, 1) + ' hr of sleep')
  if (checkin?.quality) factor(checkin.quality * 20, 1, 'Sleep quality ' + checkin.quality + '/5')
  if (checkin?.energy) factor(checkin.energy * 20, 2, 'Energy ' + checkin.energy + '/5')
  if (checkin?.fatigue) factor((6 - checkin.fatigue) * 20, 2, 'Fatigue ' + checkin.fatigue + '/5')
  if (checkin?.stress) factor((6 - checkin.stress) * 20, 1, 'Stress ' + checkin.stress + '/5')
  const soreness = Object.values(checkin?.soreness ?? {})
  if (soreness.length) factor(100 - Math.max(...soreness) * 22, 1, 'Reported muscle soreness')
  if (workload && weight) factor(Math.max(25, 100 - workload * 3), 1, workload + ' working sets in the last two days')
  if (weight < 3) return { score: null, label: 'Awaiting check-in', factors }
  const score = Math.round(sum / weight)
  return { score, label: score >= 78 ? 'Ready to train' : score >= 57 ? 'Recovering' : 'High fatigue', factors }
}

export function trainingStatus(data: Data) {
  const today = localDay(data.profile.timezone)
  const recent = data.workouts.filter(w => w.status === 'complete' && w.day >= plusDays(today,-1)).reduce((n,w) => n+w.metrics.sets,0)
  const check = getEntries(data,'checkin').filter(e=>e.id<=today).sort((a,b)=>b.id.localeCompare(a.id))[0]
  return {today, check, recovery: readiness(check && check.id >= plusDays(today,-2) ? check.value : undefined,recent)}
}
