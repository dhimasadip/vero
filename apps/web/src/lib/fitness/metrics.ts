import type { Metrics, Movement, Workout } from '../api/types'

export const emptyMetrics = (): Metrics => ({ version: '1.0', sets: 0, completed: 0, volume: 0, warmupVolume: 0, minutes: 0, calories: null, grossCalories: null, mapped: 0, muscles: {}, records: {} })

export function summarize(movements: Movement[], planned = false) {
  const m = emptyMetrics()
  for (const move of movements) {
    const e = move.exercise
    let count = planned ? move.target : 0
    if (!planned) for (const s of move.sets) {
      if (!s.done) continue
      const units = e.load === 'per-hand' ? 2 : e.load === 'total' || e.load === 'added' ? 1 : 0
      const volume = units * s.kg * s.reps
      if (s.type === 'warm-up') { m.warmupVolume += volume; continue }
      count++
      m.volume += volume
      if (!volume) continue
      const record = m.records[e.id] ??= { exerciseId: e.id, name: e.name, kg: 0, reps: 0, e1rm: 0 }
      if (s.kg > record.kg || s.kg === record.kg && s.reps > record.reps) { record.kg = s.kg; record.reps = s.reps }
      if (s.reps > 0 && s.reps <= 10) record.e1rm = Math.max(record.e1rm, Math.round(s.kg * (s.reps === 1 ? 1 : 1 + s.reps / 30) * 10) / 10)
    }
    if (!count) continue
    m.sets += count
    m.completed++
    const primary = new Set(e.primary)
    const mapped = new Set([...e.primary, ...e.secondary])
    if (mapped.size) m.mapped += count
    for (const key of mapped) {
      const part = m.muscles[key] ??= { direct: 0, secondary: 0, exercises: {} }
      if (primary.has(key)) part.direct += count
      else part.secondary += count
      part.exercises[e.name] = (part.exercises[e.name] ?? 0) + count
    }
  }
  return m
}
export function combine(ws: Workout[]) {
  const result = emptyMetrics()
  for (const { metrics: src } of ws) {
    result.volume += src.volume
    result.sets += src.sets
    result.mapped += src.mapped
    result.minutes += src.minutes
    if (src.calories !== null) result.calories = (result.calories ?? 0) + src.calories
    for (const [key, value] of Object.entries(src.muscles)) {
      const dst = result.muscles[key] ??= { direct: 0, secondary: 0, exercises: {} }
      dst.direct += value.direct
      dst.secondary += value.secondary
      for (const [name, count] of Object.entries(value.exercises)) dst.exercises[name] = (dst.exercises[name] ?? 0) + count
    }
    for (const [key, value] of Object.entries(src.records)) {
      const current = result.records[key] ??= { ...value }
      if (value.kg > current.kg || value.kg === current.kg && value.reps > current.reps) {
        current.kg = value.kg; current.reps = value.reps
      }
      current.e1rm = Math.max(current.e1rm, value.e1rm)
    }
  }
  return result
}
