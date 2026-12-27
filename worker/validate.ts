import type { PushState } from '../shared/reminder.ts'

export interface Subscription {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

/** Só serviços de push conhecidos: o servidor não pode ser usado para chamar outros endereços. */
const HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/]

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const isInt = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max

export function validSubscription(v: unknown): v is Subscription {
  if (!isObject(v) || typeof v.endpoint !== 'string' || v.endpoint.length > 1000 || !isObject(v.keys)) return false
  const { p256dh, auth } = v.keys
  if (typeof p256dh !== 'string' || typeof auth !== 'string' || p256dh.length > 200 || auth.length > 60) return false
  try {
    const url = new URL(v.endpoint)
    return url.protocol === 'https:' && url.port === '' && HOSTS.some((h) => h.test(url.hostname))
  } catch {
    return false
  }
}

function validZone(zone: unknown): zone is string {
  if (typeof zone !== 'string' || zone.length > 60) return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

export function validState(v: unknown): v is PushState {
  return isObject(v)
    && validZone(v.zone)
    && typeof v.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.time)
    && Array.isArray(v.days) && v.days.length <= 7 && v.days.every((d) => isInt(d, 0, 6))
    && isInt(v.goal, 1, 7) && isInt(v.minutes, 1, 120)
    && Array.isArray(v.trained) && v.trained.length <= 20 && v.trained.every(isDay)
    && Array.isArray(v.pauses) && v.pauses.length <= 20 && v.pauses.every((p) => isObject(p) && isDay(p.from) && isDay(p.to))
    && (v.focus === null || (typeof v.focus === 'string' && v.focus.length <= 60))
}
