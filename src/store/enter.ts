/** O Google volta para o app com o motivo no endereço. */
function readReturn(): string {
  const q = new URLSearchParams(location.search)
  const error = q.get('error')
  if (q.has('convite')) return 'Convite aceito. Entre com a sua conta Google para usar.'
  if (error?.includes('sem_convite')) return 'Esta conta Google ainda não tem convite. Peça um link a quem cuida do app.'
  if (error?.includes('sem_vaga')) return 'As contas novas estão esgotadas por enquanto. Tudo funciona sem conta, neste aparelho.'
  if (error?.includes('email_nao_confirmado')) return 'O e-mail desta conta Google ainda não foi confirmado.'
  return q.has('conta') || error ? 'Não consegui entrar desta vez. Tente de novo.' : ''
}
export const cameBack = readReturn()
if (cameBack) history.replaceState(null, '', location.pathname + (location.hash || '#/ajustes'))

/** Leva para o Google. Na volta, a pessoa cai em Ajustes, onde fica a conta. */
export async function enterWithGoogle(): Promise<void> {
  const r = await fetch('/api/auth/sign-in/social', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ provider: 'google', callbackURL: '/#/ajustes', errorCallbackURL: '/?conta=erro' }),
  })
  const { url } = (await r.json()) as { url?: string }
  if (!r.ok || !url) throw new Error('sem endereço')
  location.assign(url)
}
