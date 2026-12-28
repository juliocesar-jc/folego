import { useEffect, useRef, useState } from 'react'
import { stopAlerts, turnOff } from '../push.ts'
import { useAccount } from '../store/account.tsx'
import { wipe } from '../store/db.ts'
import { forgetLink } from '../store/sync.ts'
import { Sheet } from './Sheet.tsx'

const TIME = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const post = (path: string, body: object = {}) => fetch(`/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

/** O Google volta para o app com o motivo no endereço. */
function readReturn(): string {
  const q = new URLSearchParams(location.search)
  const error = q.get('error')
  if (q.has('convite')) return 'Convite aceito. Entre com a sua conta Google para usar.'
  if (error?.includes('sem_convite')) return 'Esta conta Google ainda não tem convite. Peça um link a quem cuida do app.'
  if (error?.includes('email_nao_confirmado')) return 'O e-mail desta conta Google ainda não foi confirmado.'
  return q.has('conta') || error ? 'Não consegui entrar desta vez. Tente de novo.' : ''
}
const cameBack = readReturn()
if (cameBack) history.replaceState(null, '', location.pathname + (location.hash || '#/ajustes'))

export function AccountCard() {
  const { info, sync, last, tooBig, refresh, syncAccount } = useAccount()
  const [note, setNote] = useState(cameBack)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState<'leave' | 'delete' | null>(null)
  const [invite, setInvite] = useState('')

  // Quem volta do Google ou precisa decidir algo não deve procurar o cartão na tela.
  const card = useRef<HTMLElement>(null)
  const urgent = Boolean(info?.ready) && (Boolean(cameBack) || sync === 'other')
  useEffect(() => void (urgent && card.current?.scrollIntoView({ block: 'center' })), [urgent])

  if (!info?.ready) return null

  const attempt = async (work: () => Promise<void>) => {
    setBusy(true)
    setNote('')
    try {
      await work()
    } catch {
      setNote('Não consegui falar com o servidor. Confira a internet e tente de novo.')
    }
    setBusy(false)
  }
  const enter = () => attempt(async () => {
    const r = await post('auth/sign-in/social', { provider: 'google', callbackURL: '/#/ajustes', errorCallbackURL: '/?conta=erro' })
    const { url } = (await r.json()) as { url?: string }
    if (!r.ok || !url) throw new Error('sem endereço')
    location.assign(url)
  })
  const clean = async () => {
    await turnOff().catch(() => undefined)
    await wipe()
    localStorage.clear()
    location.replace('/')
  }
  const leave = (clear: boolean) => attempt(async () => {
    if (clear) {
      if ((await syncAccount()) !== 'done') throw new Error('faltou subir')
    }
    // Fora da conta, este aparelho não pode continuar recebendo quem escreve para ela.
    await stopAlerts()
    if (!(await post('auth/sign-out')).ok) throw new Error('não saiu')
    if (clear) return clean()
    setAsking(null)
    await refresh()
  })
  const erase = (clear: boolean) => attempt(async () => {
    if (!(await fetch('/api/mine', { method: 'DELETE' })).ok) throw new Error('não apagou')
    forgetLink()
    if (clear) return clean()
    setAsking(null)
    await refresh()
    setNote('Conta apagada do servidor. O progresso continua neste aparelho.')
  })
  const makeInvite = () => attempt(async () => {
    const r = await post('invites')
    if (!r.ok) throw new Error('sem convite')
    setInvite(((await r.json()) as { link: string }).link)
  })

  if (!info.person) {
    return (
      <section className="card" ref={card}>
        <h2>Conta</h2>
        <p>Entre para ver o mesmo progresso no celular, no tablet e no computador. Sem conta, tudo continua funcionando neste aparelho.</p>
        <button className="primary" disabled={busy} onClick={() => void enter()}>Entrar com Google</button>
        <p className="hint">Guardo seu nome, e-mail, treinos, ajustes e músicas adicionadas. Gravações não saem do aparelho. <a href="#/privacidade">Privacidade</a> e <a href="#/termos">termos</a>.</p>
        {note && <p role="status">{note}</p>}
      </section>
    )
  }
  const { name, email, owner } = info.person
  return (
    <section className="card" ref={card}>
      <h2>Conta</h2>
      <p><strong>{name}</strong><br />{email}</p>
      {sync === 'other' ? (
        <div className="tint card">
          <p>Este aparelho já foi usado com outra conta. O que fazer com os treinos que estão aqui?</p>
          <div className="actions">
            <button className="primary" disabled={busy} onClick={() => void attempt(async () => void (await syncAccount(true)))}>Juntar a esta conta</button>
            <button className="quiet" disabled={busy} onClick={() => void attempt(async () => { await turnOff().catch(() => undefined); await wipe(); forgetLink(); location.reload() })}>Apagar daqui e usar os desta conta</button>
          </div>
        </div>
      ) : (
        <p role="status" className="hint">
          {sync === 'working' ? 'Sincronizando.' : sync === 'offline' ? 'Sem conexão. O que você treinar sobe quando a internet voltar.' : sync === 'full' ? 'A conta chegou ao limite de registros. O progresso novo fica só neste aparelho.' : last ? `Tudo sincronizado às ${TIME.format(last)}.` : 'Preparando a sincronização.'}
          {tooBig > 0 && ` ${tooBig === 1 ? 'Uma música é grande demais e fica' : `${tooBig} músicas são grandes demais e ficam`} só aqui.`}
        </p>
      )}
      <div className="actions">
        <button className="quiet" disabled={busy || sync === 'working' || sync === 'other'} onClick={() => void syncAccount()}>Sincronizar agora</button>
        <button className="quiet" disabled={busy} onClick={() => setAsking('leave')}>Sair</button>
      </div>
      {owner && (
        <>
          <h3>Convidar alguém</h3>
          <p className="hint">Cada link serve para uma pessoa e vale 14 dias. Antes de convidar, veja o que falta revisar no guia do projeto.</p>
          {invite
            ? <div className="actions"><input className="invite" readOnly value={invite} aria-label="Link do convite" onFocus={(e) => e.target.select()} /><button className="quiet" onClick={() => void navigator.clipboard.writeText(invite).then(() => setNote('Link copiado.'))}>Copiar</button></div>
            : <button className="quiet" disabled={busy} onClick={() => void makeInvite()}>Criar um convite</button>}
        </>
      )}
      <div className="links">
        <a className="link" href="#/amigos">Amigos</a>
        <a className="link" href="/api/mine" download>Baixar o que está na conta</a>
        <button className="link" onClick={() => setAsking('delete')}>Apagar a conta</button>
        <a className="link" href="#/privacidade">Privacidade</a>
        <a className="link" href="#/termos">Termos</a>
      </div>
      {note && <p role="status">{note}</p>}
      {asking && (
        <Sheet title={asking === 'leave' ? 'Sair da conta' : 'Apagar a conta'} onClose={() => setAsking(null)}>
          <p>{asking === 'leave' ? 'Quer manter os treinos neste aparelho? Em um aparelho emprestado, é melhor limpar.' : 'Tudo o que está no servidor será apagado agora e não dá para desfazer. Seus outros aparelhos param de sincronizar.'}</p>
          <p className="hint">Limpar o aparelho também apaga as gravações, que só existem aqui.</p>
          <div className="actions">
            <button className="primary" disabled={busy} onClick={() => void (asking === 'leave' ? leave(false) : erase(false))}>{asking === 'leave' ? 'Sair e manter' : 'Apagar só a conta'}</button>
            <button className="quiet" disabled={busy} onClick={() => void (asking === 'leave' ? leave(true) : erase(true))}>{asking === 'leave' ? 'Sair e limpar' : 'Apagar a conta e este aparelho'}</button>
            <button className="quiet" onClick={() => setAsking(null)}>Cancelar</button>
          </div>
          {note && <p role="alert">{note}</p>}
        </Sheet>
      )}
    </section>
  )
}
