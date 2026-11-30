import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Data, Entries, Operation, Profile, Workout } from '../lib/api/types'
import { findEntry } from '../lib/api/entries'
import { id } from '../lib/id'
import { APIError, api } from '../lib/api/client'
import { drafts } from '../lib/offline/drafts'
import type { Pending } from '../lib/offline/drafts'
import { drainOperations } from '../lib/offline/outbox'
import { updateData } from './optimistic'

interface AppStore {
  data: Data; status: string; message: string; toast: (s: string) => void; retry: () => void; resetPending: () => Promise<void>;
  workout: (w: Workout) => Promise<void>; deleteWorkout: (w: Workout) => Promise<void>; profile: (p: Profile) => Promise<void>;
  workoutPending: (id: string) => boolean;
  entry: <K extends keyof Entries>(kind: K, key: string, value: Entries[K]) => Promise<void>;
  remove: (kind: keyof Entries, key: string) => Promise<void>;
  auth: (action: string, form: object) => Promise<void>;
}
const Store = createContext<AppStore | null>(null)
const Session = createContext<{ data: Data | null; auth: AppStore['auth'] } | null>(null)
export const useApp = () => useContext(Store)!
export const useSession = () => useContext(Session)!
const dataURL = '/dashboard'

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null)
  const [signedOut, setSignedOut] = useState(false)
  const [status, setStatus] = useState('Loading')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const latest = useRef<Data | null>(null)
  const writes = useRef<Operation[]>([])
  const running = useRef(false)
  const errorRef = useRef(false)
  const notice = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const publish = useCallback((next: Data | null) => { latest.current = next; setData(next) }, [])
  const toast = useCallback((text: string) => {
    clearTimeout(notice.current); setMessage(text)
    notice.current = setTimeout(() => setMessage(''), 4300)
  }, [])
  async function cache(locked = false) {
    if (!latest.current) return
    try {
      // Copy the queue so later user actions cannot mutate what is being stored.
      await drafts.put('current', { owner: latest.current.id, operations: [...writes.current], data: latest.current, locked } satisfies Pending)
    } catch {
      if (writes.current.length) toast('Browser storage is unavailable. Keep this tab open until your changes sync.')
    }
  }
  async function drain() {
    if (running.current || !latest.current || errorRef.current) return
    if (!navigator.onLine) { setStatus('Offline · saved on device'); return }
    running.current = true
    setStatus(writes.current.length ? 'Saving…' : 'All changes saved')
    try {
      await drainOperations(writes.current, async (op, value) => {
        let next = updateData(latest.current!, op, value)
        // Reapply newer drafts over the acknowledgement that just arrived.
        for (const later of writes.current) next = updateData(next, later)
        publish(next)
        await cache()
        if (!writes.current.length && op.type === 'entry.put' && (op.value as { kind: string }).kind === 'program') {
          const fresh = await api<Data>(dataURL).catch(() => null)
          if (fresh?.id === latest.current?.id && fresh) {
            publish(writes.current.reduce(updateOptimistic, fresh))
            await cache()
          }
        }
      })
      setStatus('All changes saved')
    } catch (err) {
      if (err instanceof APIError && err.status === 401) {
        await cache(true)
        leaveSession()
      } else if (err instanceof APIError && err.status < 500) {
        errorRef.current = true
        setError(err.message)
        setStatus(err.status === 409 ? 'Needs review' : 'Sync issue')
        toast(err.message)
      } else {
        setStatus(navigator.onLine ? 'Sync paused · retry' : 'Offline · saved on device')
      }
    } finally {
      running.current = false
    }
  }
  const updateOptimistic = (base: Data, op: Operation) => updateData(base, op)
  function leaveSession() {
    writes.current = []
    errorRef.current = false
    setError('')
    setMessage('')
    setStatus('Signed out')
    setSignedOut(true)
    publish(null)
  }
  async function load(allowOffline = true) {
    setError('')
    let local = await drafts.read<Pending>('current')
    if (local?.data.demo) {
      await drafts.clear()
      local = undefined
    }
    try {
      const fresh = await api<Data>(dataURL)
      if (local && local.owner !== fresh.id) await drafts.clear()
      writes.current = local?.owner === fresh.id ? local.operations : []
      errorRef.current = false
      setSignedOut(false)
      publish(writes.current.reduce(updateOptimistic, fresh))
      await cache()
      await drain()
      return latest.current !== null
    } catch (err) {
      if (err instanceof APIError && err.status === 401) {
        if (local && !local.locked) await drafts.put('current', { ...local, locked: true }).catch(() => {})
        leaveSession()
      } else if (allowOffline && local && !local.locked) {
        writes.current = local.operations
        publish(local.data)
        setStatus(navigator.onLine ? 'Sync paused · retry' : 'Offline · saved on device')
        return true
      } else {
        setStatus('Unavailable')
        setError(err instanceof Error ? err.message : 'The connection is unavailable.')
      }
      return false
    }
  }
  useEffect(() => {
    void load()
    const online = () => { if (latest.current) void drain(); else void load() }
    const offline = () => setStatus('Offline · saved on device')
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    return () => { window.removeEventListener('online', online); window.removeEventListener('offline', offline); clearTimeout(notice.current) }
  }, [])
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: light)')
    const apply = () => {
      const light = data?.profile.theme === 'light' || data?.profile.theme === 'system' && mq.matches
      document.documentElement.dataset.theme = light ? 'light' : 'dark'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f5f6ef' : '#111210')
    }
    apply(); mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [data?.profile.theme])
  async function enqueue(op: Omit<Operation, 'id'>) {
    if (!latest.current) return
    const full = { ...op, id: id() }
    writes.current.push(full)
    publish(updateData(latest.current, full))
    await cache()
    void drain()
  }
  async function workout(value: Workout) {
    const base = latest.current?.workouts.find(w => w.id === value.id)?.revision ?? 0
    await enqueue({ type: 'workout.put', entity: value.id, base, value })
  }
  async function deleteWorkout(value: Workout) {
    const base = latest.current?.workouts.find(w => w.id === value.id)?.revision ?? value.revision
    await enqueue({ type: 'workout.delete', entity: value.id, base, value: null })
  }
  async function entry<K extends keyof Entries>(kind: K, key: string, value: Entries[K]) {
    const base = latest.current ? findEntry(latest.current, kind, key)?.revision ?? 0 : 0
    await enqueue({ type: 'entry.put', entity: key, base, value: { kind, value } })
  }
  async function remove(kind: keyof Entries, key: string) {
    const base = latest.current ? findEntry(latest.current, kind, key)?.revision ?? 0 : 0
    await enqueue({ type: 'entry.delete', entity: key, base, value: { kind, value: null } })
  }
  async function resetPending() {
    if (running.current) return
    const fresh = await api<Data>(dataURL)
    writes.current = []; errorRef.current = false; setError(''); publish(fresh); await cache(); setStatus('All changes saved')
  }
  async function auth(action: string, form: object) {
    const leaving = action === 'logout' || action === 'delete'
    if (leaving && (running.current || writes.current.length)) throw new Error('Sync pending changes before signing out.')
    await api(action === 'delete' ? '/me' : '/auth/' + action, form, action === 'delete' ? 'DELETE' : 'POST')
    if (leaving) {
      await drafts.clear()
      leaveSession()
    } else if (!(await load(false))) {
      throw new Error('Your training log could not be loaded. Try signing in again.')
    }
  }
  if (!data && !signedOut) return <div className="app-loading"><img src="/brand.svg" alt="" width="48" height="48" /><strong>vero.</strong>
    {error ? <><p>{error}</p><button className="button primary" onClick={() => void load()}>Try again</button></> : <p>Loading your training log…</p>}</div>
  const store: AppStore | null = data ? {
    data, status, message, toast, retry: () => { errorRef.current = false; setError(''); void drain() },
    workoutPending: id => writes.current.some(op => op.entity === id && (op.type === 'workout.put' || op.type === 'workout.delete')),
    resetPending, workout, deleteWorkout, profile: value => enqueue({ type: 'profile.put', entity: 'profile', base: 0, value }), entry, remove, auth,
  } : null
  return <Session.Provider value={{ data, auth }}><Store.Provider value={store}>{children}</Store.Provider></Session.Provider>
}
