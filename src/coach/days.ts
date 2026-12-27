/** Dias no fuso de quem treina, como "2026-12-24". */
export const dayKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const fromKey = (key: string): Date => new Date(`${key}T12:00:00`)

export function addDays(key: string, days: number): string {
  const d = fromKey(key)
  d.setDate(d.getDate() + days)
  return dayKey(d)
}

export const daysBetween = (from: string, to: string): number =>
  Math.round((fromKey(to).getTime() - fromKey(from).getTime()) / 86_400_000)

/** Segunda-feira da semana. */
export const weekStart = (key: string): string => addDays(key, -((fromKey(key).getDay() + 6) % 7))

export const weekDays = (key: string): string[] => Array.from({ length: 7 }, (_, i) => addDays(weekStart(key), i))
