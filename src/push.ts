import { addDays, dayKey, weekStart } from './coach/days.ts'
import { allSkills, trainedDays, type Attempt, type Practice } from './coach/progress.ts'
import { SKILLS } from './content/lessons.ts'
import type { PushState } from '../shared/reminder.ts'
import type { Settings } from './store/db.ts'

export type PushProblem = 'unsupported' | 'denied' | 'offline' | 'full'

/** Identificador aleatório deste aparelho. Também é a senha dele no servidor, então não aparece em lugar nenhum. */
function deviceId(): string {
  const saved = localStorage.getItem('folego:aparelho')
  if (saved) return saved
  const id = crypto.randomUUID() + crypto.randomUUID()
  localStorage.setItem('folego:aparelho', id)
  return id
}

/** Só devolve o segredo a quem já ligou os lembretes aqui. */
export const deviceSecret = () => localStorage.getItem('folego:aparelho')

/** Aviso de mensagem ligado neste aparelho: guarda a conta, para não valer para outra pessoa. */
export const ALERTS = 'folego:avisar-mensagens'

const call = (path: string, method: string, body?: unknown) =>
  fetch(`/api/push/${path}`, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${deviceId()}` },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })

/** Só o necessário para decidir se vale avisar: nada de áudio, nome ou histórico completo. */
export function pushState(settings: Settings, attempts: Attempt[], practice: Practice[]): PushState {
  const today = dayKey(new Date())
  const since = addDays(weekStart(today), -7)
  const review = allSkills(attempts, today).find((s) => s.state === 'review' || s.state === 'training')
  return {
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    time: settings.reminder.time,
    days: settings.reminder.days,
    goal: settings.goal,
    minutes: settings.minutes,
    trained: [...trainedDays(practice)].filter((d) => d >= since).toSorted(),
    pauses: settings.pauses.filter((p) => p.to >= since),
    focus: review ? SKILLS[review.id].name : null,
  }
}

export async function turnOn(state: PushState): Promise<PushProblem | null> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported'
  if ((await Notification.requestPermission()) !== 'granted') return 'denied'
  try {
    const key = await call('key', 'GET')
    if (!key.ok || !key.headers.get('content-type')?.includes('json')) return 'offline'
    const { publicKey } = (await key.json()) as { publicKey: string }
    const worker = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((r) => setTimeout(() => r(null), 5000)),
    ])
    if (!worker) return 'unsupported'
    const subscription = (await worker.pushManager.getSubscription())
      ?? (await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey }))
    const saved = await call('subscribe', 'POST', { subscription: subscription.toJSON(), state })
    // Para o botão “Lembrar às 21h” funcionar com o app fechado.
    await (await caches.open('folego-aparelho')).put('/aparelho', new Response(deviceId()))
    if (!saved.ok) return saved.status === 429 ? 'full' : 'offline'
    localStorage.removeItem(OWED)
    // O servidor recomeça sem aviso de mensagem; a chave na tela também.
    localStorage.removeItem(ALERTS)
    return null
  } catch {
    return 'offline'
  }
}

/** O servidor ainda não soube que os lembretes foram desligados. */
const OWED = 'folego:apagar-lembrete'
/** Tenta de novo a cada abertura do app, até o servidor apagar o que guardava. */
export async function finishTurnOff(): Promise<void> {
  if (!localStorage.getItem(OWED)) return
  const r = await call('subscribe', 'DELETE').catch(() => null)
  if (r?.ok) localStorage.removeItem(OWED)
}

export async function turnOff(): Promise<void> {
  const worker = await navigator.serviceWorker?.getRegistration()
  await (await worker?.pushManager.getSubscription())?.unsubscribe()
  localStorage.setItem(OWED, '1')
  await finishTurnOff()
  localStorage.removeItem(ALERTS)
}

/** Este aparelho deixa de avisar mensagens, de qualquer conta. Falha se não houver internet. */
export async function stopAlerts(): Promise<void> {
  if (!localStorage.getItem(ALERTS)) return
  const r = await call('messages', 'DELETE')
  if (!r.ok) throw new Error('não desligou')
  localStorage.removeItem(ALERTS)
}

export const sync = (state: PushState) => void call('state', 'PUT', state).catch(() => undefined)
export const test = async () => (await call('test', 'POST').catch(() => null))?.ok ?? false
