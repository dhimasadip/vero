import { openDB } from 'idb'
import type { Data, Operation } from '../api/types'

export type Pending = { owner: string; operations: Operation[]; data: Data & { demo?: boolean }; locked?: boolean }
let database: ReturnType<typeof openDB> | undefined
const db = () => database ??= openDB('vero-device-v1', 1, { upgrade(store) { store.createObjectStore('state') } })
export const drafts = {
  async read<T>(key: string): Promise<T | undefined> { try { return await (await db()).get('state', key) } catch { return undefined } },
  async put(key: string, value: unknown) { await (await db()).put('state', value, key) },
  async clear() { try { await (await db()).clear('state') } catch { /* Browser storage may be unavailable. */ } },
}
