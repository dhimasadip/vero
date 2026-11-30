export class APIError extends Error { constructor(public status: number, message: string) { super(message) } }
export async function api<T>(path: string, value?: unknown, method = 'POST'): Promise<T> {
  const res = await fetch('/api/v1' + path, value === undefined ? { signal: AbortSignal.timeout(30000) } : {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value), signal: AbortSignal.timeout(30000),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new APIError(res.status, body.error ?? 'Request failed. Try again.')
  }
  return res.json()
}
