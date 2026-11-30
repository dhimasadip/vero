import type { BodyFocus, Exercise, Movement, PlanDay, Profile } from '../../lib/api/types'
import { atUTC } from '../../lib/format/dates'

export const bodyFocusLabels: Record<BodyFocus, string> = {
  'full-body': 'Full body',
  'upper-body': 'Upper body',
  'lower-body': 'Lower body',
  core: 'Core',
}

const push = ['bench', 'incline', 'pushup']
const pull = ['cable-row', 'row-db', 'pulldown', 'assist', 'rear-fly', 'prone-raise', 'pullup']
const squat = ['squat', 'leg-press', 'stepup', 'bodyweight-squat', 'reverse-lunge']
const hinge = ['rdl', 'leg-curl', 'bridge']

const focusExercises: Record<BodyFocus, string[][]> = {
  'upper-body': [push, pull, ['db-press', 'overhead', 'lateral'], ['pulldown', 'assist', 'rear-fly', 'prone-raise'], ['curl', 'triceps']],
  'lower-body': [squat, hinge, ['stepup', 'reverse-lunge', 'leg-press'], ['leg-curl', 'bridge'], ['calf']],
  'full-body': [squat, push, pull, hinge, ['plank', 'dead-bug', 'side-plank']],
  core: [['plank'], ['dead-bug'], ['side-plank']],
}

const focusMuscles = {
  'upper-body': new Set(['chest', 'front-delts', 'side-delts', 'rear-delts', 'biceps', 'triceps', 'forearms', 'traps', 'lats']),
  'lower-body': new Set(['glutes', 'quads', 'hamstrings', 'calves']),
  core: new Set(['abs', 'obliques']),
}

export function preferredWeekdays(profile: Pick<Profile, 'days' | 'trainingWeekdays'>): number[] {
  const days = Math.min(7, Math.max(1, profile.days))
  const selected = [...new Set((profile.trainingWeekdays ?? []).filter(day => day >= 1 && day <= 7))].slice(0, days)
  if (selected.length === 0) {
    return Array.from({ length: days }, (_, index) => 1 + Math.floor(index * 7 / days))
  }
  while (selected.length < days) {
    let next = 0
    let bestDistance = -1
    for (let day = 1; day <= 7; day++) {
      if (selected.includes(day)) continue
      const distance = Math.min(...selected.map(value => {
        const gap = Math.abs(day - value)
        return Math.min(gap, 7 - gap)
      }))
      if (distance > bestDistance) {
        bestDistance = distance
        next = day
      }
    }
    selected.push(next)
  }
  return selected.sort((a, b) => a - b)
}

function workoutStyle(goal: string) {
  switch (goal) {
    case 'Build strength': return { name: 'strength', sets: 3, low: 5, high: 8, rest: 120 }
    case 'Gain muscle': return { name: 'muscle building', sets: 3, low: 8, high: 12, rest: 90 }
    case 'Body recomposition': return { name: 'strength & conditioning', sets: 3, low: 8, high: 12, rest: 75 }
    case 'Lose fat': return { name: 'conditioning', sets: 2, low: 10, high: 15, rest: 75 }
    default: return { name: 'training', sets: 2, low: 8, high: 12, rest: 90 }
  }
}

function existingLimitations(text: string) {
  const commonWords = new Set(['with', 'without', 'bodyweight', 'barbell', 'dumbbell', 'cable', 'machine', 'seated', 'standing'])
  return new Set((text.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter(word => !commonWords.has(word)))
}

export function suggestWorkout(profile: Profile, catalog: Exercise[], day: string): PlanDay | undefined {
  const focus = profile.bodyFocus ?? 'full-body'
  const weekday = atUTC(day).getUTCDay() || 7
  const style = workoutStyle(profile.goal)
  const equipment = new Set(profile.equipment)
  const limits = existingLimitations(profile.limitations)
  const eligible = catalog.filter(exercise =>
    !exercise.archived &&
    (!equipment.size || equipment.has(exercise.equipment)) &&
    (focus === 'full-body' || exercise.primary.some(muscle => focusMuscles[focus].has(muscle))) &&
    ![exercise.name, exercise.pattern, ...exercise.primary].some(label =>
      (label.toLowerCase().match(/[a-z]{3,}/g) ?? []).some(word => limits.has(word)),
    ),
  )
  const byID = new Map(eligible.map(exercise => [exercise.id, exercise]))
  const selected: Exercise[] = []
  const [first, second, ...otherSlots] = focusExercises[focus]
  const sessionIndex = preferredWeekdays(profile).indexOf(weekday)
  const slots = sessionIndex % 2 === 1 ? [second, first, ...otherSlots] : [first, second, ...otherSlots]
  for (const slot of slots) {
    for (const id of slot) {
      const exercise = byID.get(id)
      if (!exercise) continue
      selected.push(exercise)
      byID.delete(id)
      break
    }
  }
  if (selected.length === 0 && focus !== 'full-body') selected.push(...eligible.slice(0, 3))
  if (selected.length === 0) return undefined

  // Allow four minutes for warm-up and two per exercise for setup and the first set.
  // Spread the remaining time across exercises before adding a third set to any of them.
  const movementCount = Math.min(selected.length, Math.floor((profile.minutes - 4) / 2))
  if (movementCount <= 0) return undefined
  let minutes = 4 + movementCount * 2
  const movements: Movement[] = selected.slice(0, movementCount).map(exercise => ({
    id: exercise.id, exercise, target: 1, low: style.low, high: style.high, kg: 0, rest: style.rest, sets: [],
  }))
  const maxSets = profile.experience === 'Beginner' ? 2 : style.sets
  const extraSetMinutes = 1 + style.rest / 60
  for (let set = 1; set < maxSets; set++) {
    for (const movement of movements) {
      if (minutes + extraSetMinutes > profile.minutes) break
      minutes += extraSetMinutes
      movement.target += 1
    }
  }
  return {
    id: 'suggested-' + focus,
    name: bodyFocusLabels[focus] + ' ' + style.name,
    weekday,
    minutes: Math.ceil(minutes),
    movements,
  }
}
