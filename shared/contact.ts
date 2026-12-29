/** O canal aberto a qualquer pessoa, com ou sem conta. */
export const CONTACT_KINDS = {
  dados: 'Meus dados pessoais',
  direitos: 'Uso indevido de uma obra',
  protecao: 'Proteção de crianças e adolescentes',
  abuso: 'Abuso ou ofensa de alguém',
  erro: 'Erro no app, em uma música ou em um vídeo',
  outro: 'Outro assunto',
} as const
export type ContactKind = keyof typeof CONTACT_KINDS

export const CONTACT_MAX = 2000
export const CONTACT_MIN = 10
/** Por quanto tempo um recado fica guardado, se não for apagado antes. */
export const CONTACT_DAYS = 365

export interface Letter {
  id: string
  at: number
  kind: ContactKind
  text: string
  /** Só se a pessoa quis resposta. */
  reply: string | null
}

export const EMAIL = /^[^\s@<>"',;:()[\]\\]{1,64}@[a-z0-9.-]{1,180}\.[a-z]{2,24}$/i
