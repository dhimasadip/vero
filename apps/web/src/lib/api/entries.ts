import type { Data, Entries, Entry } from './types'

export const getEntries = <K extends keyof Entries>(d: Data, kind: K) =>
  d.entries.filter(e => e.kind === kind) as Extract<Entry, { kind: K }>[]
export const findEntry = <K extends keyof Entries>(d: Data, kind: K, id: string) =>
  d.entries.find(e => e.kind === kind && e.id === id) as Extract<Entry, { kind: K }> | undefined
