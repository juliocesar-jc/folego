import { betterAuth } from 'better-auth'
import { TERMS_VERSION } from '../shared/account.ts'
import { hash, type Env } from './env.ts'

export const INVITE_COOKIE = 'folego_convite'

const isOwner = (env: Env, email: string) => email.toLowerCase() === env.OWNER_EMAIL?.trim().toLowerCase()

/** Cada convite vale uma vez: quem marcar primeiro entra. */
async function claimInvite(env: Env, cookies: string | null | undefined): Promise<boolean> {
  const code = cookies?.match(new RegExp(`(?:^|; )${INVITE_COOKIE}=([0-9a-f-]{36})`))?.[1]
  if (!code) return false
  const now = Date.now()
  const r = await env.DB.prepare('UPDATE invites SET used = ?1 WHERE id = ?2 AND used IS NULL AND expires > ?1').bind(now, await hash(code)).run()
  return r.meta.changes === 1
}

export const accountsReady = (env: Env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.BETTER_AUTH_SECRET && env.OWNER_EMAIL)

/** Sem dizer quem responde pelos dados, o app não pode chamar o público. */
export const isOpen = (env: Env) => env.SIGNUP === 'aberto' && Boolean(env.CONTROLLER_NAME?.trim())

/**
 * O plano grátis tem limite de pedidos por dia: gente demais deixaria todos sem sincronizar.
 * Conta quem aceitou os Termos: quem só abriu o login não ocupa vaga.
 */
export const ACCOUNTS_LIMIT = 300
const full = async (env: Env) => ((await env.DB.prepare('SELECT COUNT(*) AS n FROM agreements').first<{ n: number }>())?.n ?? 0) >= ACCOUNTS_LIMIT

export function authFor(env: Env, origin: string) {
  return betterAuth({
    database: env.DB,
    baseURL: origin,
    basePath: '/api/auth',
    secret: env.BETTER_AUTH_SECRET!,
    telemetry: { enabled: false },
    session: { expiresIn: 60 * 86_400, updateAge: 86_400 },
    onAPIError: { errorURL: `${origin}/?conta=erro` },
    advanced: { ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] } },
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID!,
        clientSecret: env.GOOGLE_CLIENT_SECRET!,
        prompt: 'select_account',
        disableIdTokenSignIn: true,
        // A foto não é usada, então não é guardada.
        mapProfileToUser: () => ({ image: undefined }),
      },
    },
    account: { updateAccountOnSignIn: false },
    user: {
      validateUserInfo: async ({ user, source }, ctx) => {
        if (source.action !== 'create-user') return
        if (!user.email || !user.emailVerified) return { error: 'email_nao_confirmado' }
        if (isOwner(env, user.email) || (await claimInvite(env, ctx.headers?.get('cookie')))) return
        if (isOpen(env)) return (await full(env)) ? { error: 'sem_vaga' } : undefined
        return { error: 'sem_convite' }
      },
    },
    databaseHooks: {
      user: { create: { before: async (user) => ({ data: { ...user, image: null } }) } },
      // O app só precisa saber quem entrou: as chaves do Google não são guardadas.
      account: { create: { before: async (a) => ({ data: { ...a, accessToken: null, refreshToken: null, idToken: null, scope: null } }) } },
      session: { create: { before: async (s) => ({ data: { ...s, ipAddress: null, userAgent: null } }) } },
    },
  })
}

export interface Person {
  id: string
  name: string
  email: string
  owner: boolean
  agreed: boolean
}

/** `renew` recebe o cookie com o prazo novo: sem ele, a sessão acabaria 60 dias depois do login, mesmo com uso diário. */
export async function whoIs(env: Env, request: Request, renew?: (cookie: string) => void): Promise<Person | null> {
  if (!accountsReady(env)) return null
  const { headers, response: found } = await authFor(env, new URL(request.url).origin).api.getSession({ headers: request.headers, returnHeaders: true })
  for (const cookie of headers?.getSetCookie() ?? []) renew?.(cookie)
  if (!found) return null
  const { id, name, email } = found.user
  const agreed = await env.DB.prepare('SELECT 1 FROM agreements WHERE user_id = ? AND version = ?').bind(id, TERMS_VERSION).first()
  return { id, name, email, owner: isOwner(env, email), agreed: agreed !== null }
}

/** Quem entrou e não confirmou a idade nem aceitou os textos some em uma semana, com o nome e o e-mail. Conta com dados não é tocada. */
export const dropUnfinished = (env: Env, now: number) => [
  env.DB.prepare(`DELETE FROM "user" WHERE "createdAt" < ?1 AND lower(email) != ?2 AND id NOT IN (SELECT user_id FROM agreements)
    AND id NOT IN (SELECT user_id FROM records) AND id NOT IN (SELECT user_id FROM social_profiles)`).bind(new Date(now - 7 * 86_400_000).toISOString(), env.OWNER_EMAIL?.trim().toLowerCase() ?? ''),
  env.DB.prepare('DELETE FROM "session" WHERE "expiresAt" < ?').bind(new Date(now).toISOString()),
  env.DB.prepare('DELETE FROM "verification" WHERE "expiresAt" < ?').bind(new Date(now).toISOString()),
]
