export interface Env {
  DB: D1Database
  /** Lembretes. Criada sozinha na primeira publicação. */
  VAPID_PRIVATE_JWK?: string
  /** Conta. Sem as quatro, o app funciona só no aparelho. */
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  BETTER_AUTH_SECRET?: string
  OWNER_EMAIL?: string
  /** Coach com IA. Só o dono usa, porque é ele quem paga. */
  ANTHROPIC_API_KEY?: string
  /** Só nos testes locais: troca a API por um servidor de mentira. */
  ANTHROPIC_BASE_URL?: string
  /** Busca de vídeos no YouTube. Sem ela, o app abre a busca no site. */
  YOUTUBE_API_KEY?: string
}

export const hash = async (text: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((n) => n.toString(16).padStart(2, '0')).join('')
