/** Formato da sincronização, igual no app e no servidor. */

export const KINDS = ['attempt', 'practice', 'song', 'workout', 'setting', 'note'] as const
export type Kind = (typeof KINDS)[number]

export interface Change {
  kind: Kind
  id: string
  updated: number
  data: unknown
}

export interface SyncAnswer {
  changes: Change[]
  /** Última posição lida. Volta no próximo pedido. */
  cursor: number
  more: boolean
}

export const PUSH_LIMIT = 200
export const PULL_LIMIT = 500
/** Tamanho máximo de um registro, em caracteres. Uma música longa ocupa cerca de 60 mil. */
export const RECORD_LIMIT = 150_000
export const ID_LIMIT = 100
export const BODY_LIMIT = 900_000
/** Tamanho ideal de cada viagem: o plano gratuito dá pouco processamento por pedido. */
export const TRIP = 200_000
