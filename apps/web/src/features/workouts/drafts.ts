import type { Data, Exercise, Movement, PlanDay, Workout } from '../../lib/api/types'
import type { Scheduled } from '../programs/schedule'
import { emptyMetrics } from '../../lib/fitness/metrics'
import { id } from '../../lib/id'
import { localDay } from '../../lib/format/dates'
import { previousSets } from './history'

export const seedMove = (exercise: Exercise): Movement => ({ id: id(), exercise, target: 3, low: 8, high: 10, kg: 0, rest: 90, sets: [] })

export function createWorkout(data: Data, plan?: PlanDay, scheduled?: Scheduled): Workout {
  const now = Date.now()
  const draft: Workout = {
    id: id(), name: plan?.name ?? 'Open workout', status: 'active', day: localDay(data.profile.timezone),
    started: now, revision: 0, bodyKg: data.profile.weight, metrics: emptyMetrics(), movements: [],
    occurrence: scheduled?.id, programVersion: scheduled?.version,
  }
  const prior = previousSets(data, draft)
  draft.movements = (plan?.movements ?? []).map(m => ({
    ...m, id: id(),
    sets: Array.from({length:m.target}, (_,i) => {
      const last = prior.get(m.exercise.id)?.sets.filter(s => s.done && s.type !== 'warm-up')[i]
      return { id:id(), kg:m.kg || last?.kg || 0, reps:last?.reps ?? m.low, seconds:m.exercise.load==='time' ? last?.seconds || 30 : 0, type:'working', done:false }
    }),
  }))
  return draft
}
