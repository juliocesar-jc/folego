/** Amigos: o que o app e o servidor trocam. */

export const NICK = /^[\p{L}\p{N}](?:[\p{L}\p{N} _-]{0,22}[\p{L}\p{N}])$/u
export const CODE = /^[a-z2-9]{12}$/
export const FRIENDS_LIMIT = 100
export const POSTS_LIMIT = 20
/** Por quanto tempo uma conquista aparece. */
export const POST_DAYS = 90

export interface NewPost {
  /** `musica`: ref é o id do catálogo e value, as estrelas. Música importada nunca aparece. `semana`: ref é a segunda-feira e value, os treinos. `nivel`: ref é o instrumento e value, o nível. */
  kind: 'musica' | 'semana' | 'nivel'
  ref: string
  value: number
  at: number
}

export interface Post extends NewPost {
  id: string
  /** null quando é da própria pessoa. */
  who: string | null
  claps: number
  clapped: boolean
}

export interface Friend {
  pid: string
  nick: string
  /** Segunda-feira da última semana informada e quantos treinos ela teve. */
  week: string | null
  days: number
  /** Meta de treinos por semana. 0 para quem não mostra a semana. */
  goal: number
  /** Mensagens desta pessoa que você ainda não abriu. */
  unread: number
}

export const MESSAGE_MAX = 500
export const MESSAGE_DAYS = 365
/** Quantas chegam por vez, da mais nova para trás. */
export const MESSAGE_PAGE = 50
/** Por minuto, contando todas as conversas. */
export const MESSAGE_RATE = 30

export interface Message {
  id: number
  mine: boolean
  /** Vazio quando é só uma música. */
  text: string
  /** Id de uma música do catálogo. */
  song: string | null
  at: number
  /** Só nas suas: mostra ao aparelho que o envio chegou, mesmo se a resposta se perdeu. */
  key?: string
}
export interface Chat {
  /** Da mais antiga para a mais nova. */
  messages: Message[]
  /** Há outras antes destas. */
  more: boolean
}

/** Mensagens que acompanham uma denúncia sobre a conversa. */
export const CASE_MESSAGES = 30
/** Por quanto tempo uma denúncia sem decisão e um perfil fechado ficam registrados. */
export const CASE_DAYS = 365
export const BAN_DAYS = 730
/** Motivos em que as mensagens vão junto: sem elas, não há o que analisar. */
export const withMessages = (reason: string) => reason === 'mensagem ofensiva' || reason === 'outro motivo'

export const REASONS = ['apelido ofensivo', 'mensagem ofensiva', 'não conheço esta pessoa', 'outro motivo'] as const

export interface Social {
  profile: { nick: string; code: string; since: number; share: boolean } | null
  /** O dono fechou o perfil depois de uma denúncia. */
  closed: boolean
  /** O motivo, para a pessoa poder pedir revisão. */
  why: string | null
  friends: Friend[]
  /** Pedidos que esperam a sua resposta. */
  asks: { pid: string; nick: string }[]
  blocked: { pid: string; nick: string }[]
  feed: Post[]
  /** Só para o dono do app. */
  reports: { id: string; nick: string; reason: string; at: number; messages: { mine: number; text: string; song: string | null; at: number }[] }[]
}

/** Música importada nunca sai do aparelho e da conta de quem trouxe. */
export const publicSong = (ref: unknown): ref is string => typeof ref === 'string' && /^[a-z0-9-]{1,60}$/.test(ref) && !ref.startsWith('minha-')

/** O texto como vai ser guardado, ou null se não serve. Quebra de linha vale; outros caracteres de controle, não. */
export function cleanText(text: unknown): string | null {
  if (typeof text !== 'string' || text.length > MESSAGE_MAX * 4) return null
  const clean = text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n]/gu, '').replace(/\n{3,}/g, '\n\n').trim()
  return clean.length <= MESSAGE_MAX ? clean : null
}

const WEEK = /^\d{4}-\d{2}-\d{2}$/
export function validPost(p: unknown): p is NewPost {
  if (typeof p !== 'object' || p === null) return false
  const { kind, ref, value, at } = p as Partial<NewPost>
  if (!Number.isSafeInteger(value) || !Number.isSafeInteger(at) || typeof ref !== 'string') return false
  if (kind === 'musica') return publicSong(ref) && value! >= 1 && value! <= 3
  if (kind === 'semana') return WEEK.test(ref) && value! >= 1 && value! <= 7
  return kind === 'nivel' && ['gaita', 'flauta', 'escaleta'].includes(ref) && value! >= 1 && value! <= 5
}
const upTo7 = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= 7
export const validWeek = (week: unknown, days: unknown, goal: unknown): boolean => typeof week === 'string' && WEEK.test(week) && upTo7(days) && upTo7(goal) && goal !== 0
