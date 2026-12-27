import { betterAuth } from 'better-auth'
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
}

export async function whoIs(env: Env, request: Request): Promise<Person | null> {
  if (!accountsReady(env)) return null
  const found = await authFor(env, new URL(request.url).origin).api.getSession({ headers: request.headers })
  if (!found) return null
  const { id, name, email } = found.user
  return { id, name, email, owner: isOwner(env, email) }
}
