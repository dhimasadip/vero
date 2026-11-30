import type { Data, Entries, Entry, Operation, Profile, Workout } from '../lib/api/types'
import { sortWorkouts } from '../features/workouts/history'
import { summarize } from '../lib/fitness/metrics'

export function updateData(data: Data, operation: Operation, server?: unknown): Data {
  const key = operation.entity
  if (operation.type === 'profile.put') return { ...data, profile: (server ?? operation.value) as Profile }
  if (operation.type === 'workout.delete') return { ...data, workouts: data.workouts.filter(w => w.id !== key) }
  if (operation.type === 'workout.put') {
    const input = operation.value as Workout
    const optimistic = { ...input, revision: operation.base + 1, metrics: { ...summarize(input.movements), minutes: input.metrics.minutes, calories: input.metrics.calories } }
    const value = (server ?? optimistic) as Workout
    return { ...data, workouts: sortWorkouts([value, ...data.workouts.filter(w => w.id !== key)]) }
  }
  const { kind, value } = operation.value as { kind: keyof Entries; value: unknown }
  let entries = data.entries.filter(e => e.kind !== kind || e.id !== key)
  if (operation.type === 'entry.put') {
    const next = (server ?? { kind, id: key, revision: operation.base + 1, value }) as Entry
    if (next.kind === 'program' && next.value.active) {
      entries = entries.map(e => e.kind === 'program' && e.value.active ? { ...e, value: { ...e.value, active: false } } : e)
    }
    entries = [next, ...entries]
  }
  return { ...data, entries }
}
