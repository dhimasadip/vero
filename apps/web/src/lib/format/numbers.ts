export const weight = (kg: number, unit: 'kg' | 'lb') => Math.round(kg * (unit === 'lb' ? 2.20462262 : 1) * 100) / 100
export const kgValue = (n: number, unit: 'kg' | 'lb') => unit === 'lb' ? Math.round(n / 2.20462262 * 10000) / 10000 : n
export const num = (n: number, fraction = 0) => n.toLocaleString('en-US', { maximumFractionDigits: fraction })

export const clockText = (n: number) => {
  const seconds = Math.max(0, Math.floor(n / 1000))
  return Math.floor(seconds / 60).toString().padStart(2, '0') + ':' + (seconds % 60).toString().padStart(2, '0')
}
