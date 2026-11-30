export type BodyFocus = 'full-body' | 'upper-body' | 'lower-body' | 'core'

export interface Profile {
  name: string; unit: 'kg' | 'lb'; theme: 'dark' | 'light' | 'system'; goal: string;
  experience: string; timezone: string; weight: number; height: number; age: number;
  days: number; minutes: number; bodyFocus?: BodyFocus; trainingWeekdays?: number[]; equipment: string[]; limitations: string; onboarded: boolean; aiConsent: boolean;
}
export interface Exercise {
  id: string; name: string; equipment: string; pattern: string;
  load: 'total' | 'per-hand' | 'added' | 'assisted' | 'bodyweight' | 'time';
  primary: string[]; secondary: string[]; aliases: string; cue: string; archived?: boolean;
}
export interface SetLog {
  id: string; kg: number; reps: number; seconds: number; type: 'working' | 'warm-up' | 'drop' | 'failure';
  rpe?: number; rir?: number; notes?: string; done: boolean; doneAt?: number;
}
export interface Movement {
  id: string; exercise: Exercise; target: number; low: number; high: number; kg: number; rest: number;
  group?: string; sets: SetLog[];
}
export interface MuscleCount { direct: number; secondary: number; exercises: Record<string, number> }
export interface StrengthRecord { exerciseId: string; name: string; kg: number; reps: number; e1rm: number }
export interface Metrics {
  version: string; sets: number; completed: number; volume: number; warmupVolume: number; minutes: number;
  calories: number | null; grossCalories: number | null; mapped: number;
  muscles: Record<string, MuscleCount>; records: Record<string, StrengthRecord>;
}
export interface Workout {
  id: string; name: string; day: string; status: 'active' | 'paused' | 'complete'; occurrence?: string;
  programVersion?: number; started: number; paused?: number; pausedTotal?: number; ended?: number; restEnd?: number;
  notes?: string; revision: number; movements: Movement[]; bodyKg?: number; metrics: Metrics;
}
export interface PlanDay { id: string; name: string; weekday: number; minutes: number; movements: Movement[] }
export interface Program { id: string; name: string; start: string; effective?: string; until?: string; weeks: number; active: boolean; revision: number; days: PlanDay[] }
export interface CheckIn {
  sleep?: number; quality?: number; energy?: number; fatigue?: number; stress?: number; motivation?: number;
  soreness?: Record<string, number>; pain?: boolean; notes?: string;
}
export interface Measurement {
  weight?: number; waist?: number; chest?: number; shoulders?: number; arms?: number; forearms?: number;
  hips?: number; thighs?: number; calves?: number; bodyFat?: number; bodyFatEstimated?: boolean;
}
export interface Cardio { name: string; day: string; minutes: number; distance: number; intensity: string; notes: string }
export interface ScheduleEdit { day: string; skipped?: boolean }
export interface ChatMessage { role: 'user' | 'assistant'; text: string }
export interface Entries {
  program: Program; 'program-version': Program; template: PlanDay; exercise: Exercise; favorite: boolean;
  checkin: CheckIn; measurement: Measurement; schedule: ScheduleEdit; cardio: Cardio; conversation: ChatMessage[];
}
export type Entry = { [K in keyof Entries]: { kind: K; id: string; revision: number; value: Entries[K] } }[keyof Entries];
export interface Data {
  id: string; admin: boolean; email: string; profile: Profile; workouts: Workout[]; catalog: Exercise[];
  entries: Entry[]; starterDays: PlanDay[]; aiConfigured: boolean;
}
export type Operation = { id: string; type: 'workout.put' | 'workout.delete' | 'profile.put' | 'entry.put' | 'entry.delete'; entity: string; base: number; value: unknown }
