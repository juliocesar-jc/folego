/** Amigos: o que o app e o servidor trocam. Sem texto livre além do apelido, para não virar um lugar de moderar conversa. */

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
  /** Meta de treinos por semana. */
  goal: number
}

export const REASONS = ['apelido ofensivo', 'não conheço esta pessoa', 'outro motivo'] as const

export interface Social {
  profile: { nick: string; code: string; since: number; share: boolean } | null
  /** O dono fechou o perfil depois de uma denúncia. */
  closed: boolean
  friends: Friend[]
  /** Pedidos que esperam a sua resposta. */
  asks: { pid: string; nick: string }[]
  blocked: { pid: string; nick: string }[]
  feed: Post[]
  /** Só para o dono do app. */
  reports: { id: string; nick: string; reason: string; at: number }[]
}

const WEEK = /^\d{4}-\d{2}-\d{2}$/
export function validPost(p: unknown): p is NewPost {
  if (typeof p !== 'object' || p === null) return false
  const { kind, ref, value, at } = p as Partial<NewPost>
  if (!Number.isSafeInteger(value) || !Number.isSafeInteger(at) || typeof ref !== 'string') return false
  if (kind === 'musica') return /^[a-z0-9-]{1,60}$/.test(ref) && !ref.startsWith('minha-') && value! >= 1 && value! <= 3
  if (kind === 'semana') return WEEK.test(ref) && value! >= 1 && value! <= 7
  return kind === 'nivel' && ['gaita', 'flauta', 'escaleta'].includes(ref) && value! >= 1 && value! <= 5
}
const upTo7 = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= 7
export const validWeek = (week: unknown, days: unknown, goal: unknown): boolean => typeof week === 'string' && WEEK.test(week) && upTo7(days) && upTo7(goal) && goal !== 0
