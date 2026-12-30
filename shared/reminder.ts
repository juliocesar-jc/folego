/** Regras dos lembretes, iguais no app e no servidor. */

export interface PushState {
  zone: string
  /** "19:00" */
  time: string
  /** 0 é domingo. */
  days: number[]
  goal: number
  minutes: number
  /** Dias treinados nesta semana e na anterior. */
  trained: string[]
  pauses: { from: string; to: string }[]
  /** Técnica em foco, só o nome. */
  focus: string | null
}

export interface PushLog {
  /** Dia do último aviso, para nunca mandar dois. */
  lastDay: string | null
  /** Semana (segunda-feira) do último resumo. */
  lastSummary: string | null
  /** Avisos seguidos sem treino depois. */
  ignored: number
  snoozeDay: string | null
}

export type Kind = 'daily' | 'risk' | 'summary' | 'time'

export interface Notice {
  kind: Kind
  title: string
  body: string
}

export const SNOOZE_TIME = '21:00'
/** Com tantos avisos sem resposta, o horário provavelmente não serve. */
const IGNORED_LIMIT = 4

export interface Local {
  day: string
  weekday: number
  minutes: number
}

export function localTime(now: Date, zone: string): Local {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now).map((p) => [p.type, p.value]),
  )
  const day = `${parts.year}-${parts.month}-${parts.day}`
  return { day, weekday: new Date(`${day}T12:00:00Z`).getUTCDay(), minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}

const shift = (day: string, by: number) => new Date(Date.parse(`${day}T12:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10)
export const mondayOf = (l: Pick<Local, 'day' | 'weekday'>) => shift(l.day, -((l.weekday + 6) % 7))
export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))

/** Janela de uma hora: se o servidor atrasar, o aviso ainda sai; depois disso, não vale mais. */
export const WINDOW = 60

export function decide(state: PushState, log: PushLog, now: Local): Notice | null {
  if (log.lastDay === now.day && log.snoozeDay !== now.day) return null
  if (state.pauses.some((p) => p.from <= now.day && p.to >= now.day)) return null
  if (state.trained.includes(now.day)) return null
  const due = toMinutes(log.snoozeDay === now.day ? SNOOZE_TIME : state.time)
  if (now.minutes < due || now.minutes >= due + WINDOW) return null

  const monday = mondayOf(now)
  const done = state.trained.filter((d) => d >= monday && d <= now.day).length
  const missing = state.goal - done
  const daysLeft = 7 - ((now.weekday + 6) % 7)
  const planned = state.days.includes(now.weekday)

  if (now.weekday === 1 && log.lastSummary !== monday) {
    const from = shift(monday, -7)
    const last = state.trained.filter((d) => d >= from && d < monday).length
    return {
      kind: 'summary',
      title: last >= state.goal ? 'Semana cumprida!' : 'Uma semana nova começou',
      body: `${last === 0 ? 'A semana passada foi de descanso.' : `Você treinou ${last} ${last === 1 ? 'dia' : 'dias'} na semana passada.`} ${state.focus ? `Foco agora: ${state.focus.toLowerCase()}.` : 'O treino de hoje já está pronto.'}`,
    }
  }
  if (missing <= 0) return null
  if (log.ignored >= IGNORED_LIMIT && planned) {
    return { kind: 'time', title: 'Este horário funciona para você?', body: 'Talvez outro momento do dia seja melhor. Dá para mudar nos Ajustes.' }
  }
  // Ainda dá para cumprir, mas todo dia que resta conta.
  if (missing === daysLeft && done > 0) {
    return { kind: 'risk', title: 'Ainda dá para cumprir a meta', body: missing === 1 ? 'Falta só um treino nesta semana. Pode ser um de 5 minutos.' : `Faltam ${missing} treinos, um por dia até domingo.` }
  }
  if (!planned) return null
  return {
    kind: 'daily', title: 'Hora do treino',
    body: `${state.minutes} minutos${state.focus ? `, com foco em ${state.focus.toLowerCase()}` : ''}. ${done === 0 ? 'Vamos abrir a semana?' : `Você já fez ${done} de ${state.goal}.`}`,
  }
}
