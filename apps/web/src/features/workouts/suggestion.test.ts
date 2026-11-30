import { describe, expect, it } from 'vitest'
import type { Exercise, Profile } from '../../lib/api/types'
import { preferredWeekdays, suggestWorkout } from './suggestion'

const profile: Profile = {
  name: 'Tester', unit: 'kg', theme: 'dark', goal: 'Build strength', experience: 'Beginner',
  timezone: 'Asia/Jakarta', weight: 0, height: 0, age: 0, days: 3, minutes: 45,
  equipment: [], limitations: '', onboarded: true, aiConsent: false,
}

function exercise(id: string, name: string, equipment: string, primary: string, pattern = ''): Exercise {
  return { id, name, equipment, primary: [primary], secondary: [], load: 'bodyweight', aliases: '', cue: '', pattern }
}

const catalog = [
  exercise('bench', 'Barbell Bench Press', 'Barbell', 'chest'),
  exercise('cable-row', 'Seated Cable Row', 'Cable', 'lats'),
  exercise('pushup', 'Push-up', 'Bodyweight', 'chest'),
  exercise('prone-raise', 'Prone Reverse Snow Angel', 'Bodyweight', 'rear-delts'),
  exercise('bodyweight-squat', 'Bodyweight Squat', 'Bodyweight', 'quads', 'Squat'),
  exercise('bridge', 'Glute Bridge', 'Bodyweight', 'glutes'),
  exercise('plank', 'Forearm Plank', 'Bodyweight', 'abs'),
]

describe('workout suggestions', () => {
  it('uses the selected focus and goal, varying the first exercise by training day', () => {
    const upper = { ...profile, bodyFocus: 'upper-body' as const, goal: 'Gain muscle', trainingWeekdays: [1, 3, 5] }
    const monday = suggestWorkout(upper, catalog, '2026-11-30')!
    const wednesday = suggestWorkout(upper, catalog, '2026-12-02')!
    expect(monday.name).toBe('Upper body muscle building')
    expect(monday.movements.map(move => move.exercise.id)).toEqual(['bench', 'cable-row', 'prone-raise'])
    expect(wednesday.movements[0].exercise.id).toBe('cable-row')
    expect(monday.movements.every(move => move.low === 8 && move.high === 12 && move.target <= 2)).toBe(true)
  })

  it('fits the session length and filters unavailable or restricted exercises', () => {
    const preferences = { ...profile, bodyFocus: 'lower-body' as const, equipment: ['Bodyweight'], limitations: 'Avoid squats and quads', minutes: 10 }
    const plan = suggestWorkout(preferences, catalog, '2026-11-30')!
    expect(plan.minutes).toBeLessThanOrEqual(10)
    expect(plan.movements.map(move => move.exercise.id)).toEqual(['bridge'])
    expect(suggestWorkout(preferences, catalog.map(item => ({ ...item, archived: true })), '2026-11-30')).toBeUndefined()
  })

  it('suggests a balanced session for an older profile without a focus', () => {
    const plan = suggestWorkout(profile, catalog, '2026-11-30')!
    expect(plan.name).toBe('Full body strength')
    expect(plan.movements.map(move => move.exercise.id)).toEqual(['bodyweight-squat', 'bench', 'cable-row', 'bridge', 'plank'])
    expect(plan.movements.every(move => move.kg === 0)).toBe(true)
  })

  it('preserves preferred weekdays and spreads any remaining training days', () => {
    expect(preferredWeekdays({ days: 3 })).toEqual([1, 3, 5])
    expect(preferredWeekdays({ days: 3, trainingWeekdays: [6] })).toEqual([2, 4, 6])
    expect(preferredWeekdays({ days: 2, trainingWeekdays: [4, 2] })).toEqual([2, 4])
  })
})
