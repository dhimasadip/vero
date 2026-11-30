import { expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Operation } from '../api/types'
import { drainOperations } from './outbox'

vi.mock('../api/client', () => ({ api: vi.fn() }))

it('keeps the original operation ID and queued order when a save must be retried', async () => {
  const first: Operation = { id: 'first', type: 'workout.delete', entity: 'workout-1', base: 1, value: null }
  const second: Operation = { id: 'second', type: 'workout.delete', entity: 'workout-2', base: 1, value: null }
  const queue = [first, second]
  const saved = vi.fn(async (_operation: Operation, _value: unknown) => {})
  const request = vi.mocked(api)
  request.mockResolvedValueOnce({ value: 'confirmed' })
  request.mockRejectedValueOnce(new Error('Connection lost'))
  request.mockResolvedValueOnce({ value: 'retry confirmed' })

  await expect(drainOperations(queue, saved)).rejects.toThrow('Connection lost')
  expect(queue).toEqual([second])
  expect(saved).toHaveBeenCalledExactlyOnceWith(first, 'confirmed')

  await drainOperations(queue, saved)
  expect(queue).toEqual([])
  expect(request.mock.calls).toEqual([
    ['/operations', first],
    ['/operations', second],
    ['/operations', second],
  ])
  expect(saved).toHaveBeenLastCalledWith(second, 'retry confirmed')
})
