import type { Data, Movement, Workout } from '../../lib/api/types'

export const sortWorkouts = (ws: Workout[]) => [...ws].sort((a, b) => b.day.localeCompare(a.day) || b.started - a.started)

export function previousSets(data: Data, active: Workout) {
  const result = new Map<string, Movement>()
  for (const w of sortWorkouts(data.workouts)) {
    if (w.id === active.id || w.status !== 'complete' || w.started > active.started) continue
    for (const m of w.movements) if (!result.has(m.exercise.id) && m.sets.some(s => s.done && s.type !== 'warm-up')) result.set(m.exercise.id, m)
  }
  return result
}
