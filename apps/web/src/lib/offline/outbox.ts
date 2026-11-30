import { api } from '../api/client'
import type { Operation } from '../api/types'

export async function drainOperations(queue: Operation[], onSaved: (operation: Operation, value: unknown) => Promise<void>) {
  while (queue.length > 0) {
    const operation = queue[0]
    const { value } = await api<{ value: unknown }>('/operations', operation)
    queue.shift()
    await onSaved(operation, value)
  }
}
