export interface Env {
  DB: D1Database
  /** Lembretes. Criada sozinha na primeira publicação. */
  VAPID_PRIVATE_JWK?: string
  /** Conta. Sem as quatro, o app funciona só no aparelho. */
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  BETTER_AUTH_SECRET?: string
  OWNER_EMAIL?: string
  /** Quem responde pelos dados, como a lei pede que apareça em Privacidade. */
  CONTROLLER_NAME?: string
  /** `aberto`: qualquer pessoa cria conta. Só vale com CONTROLLER_NAME. Fora isso, só com convite. */
  SIGNUP?: string
  /** Busca de vídeos no YouTube. Sem ela, o app abre a busca no site. */
  YOUTUBE_API_KEY?: string
}

/** Reconhece a mesma pessoa sem guardar o e-mail dela. */
export const secretKey = (env: Env, use: string, text: string) => hash(`${use}|${text.trim().toLowerCase()}|${env.BETTER_AUTH_SECRET ?? ''}`)

export const hash = async (text: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((n) => n.toString(16).padStart(2, '0')).join('')
