import { useEffect, useState, type FormEvent } from 'react'
import { CASE_MESSAGES, CODE, NICK, REASONS, withMessages, type Friend, type Post, type Social } from '../../shared/social.ts'
import { dayKey, daysBetween, weekStart } from '../coach/days.ts'
import { trainedDays } from '../coach/progress.ts'
import { Avatar } from '../components/Avatar.tsx'
import { Blank } from '../components/Blank.tsx'
import { Icon, Stars } from '../components/Icon.tsx'
import { Ring } from '../components/Ring.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { SongCover } from '../components/SongCover.tsx'
import { findSong } from '../content/songs.ts'
import { INSTRUMENTS, type InstrumentId } from '../music/instrument.ts'
import { go } from '../router.ts'
import { deviceSecret } from '../push.ts'
import { teamWeek } from '../social/milestones.ts'
import { keepCode, useSocial } from '../social/social.tsx'
import { useAccount } from '../store/account.tsx'
import { useStore } from '../store/store.tsx'
import './chat.css'

const PROBLEMS: Record<string, string> = {
  'sem conexão': 'Não consegui falar com o servidor. Confira a internet e tente de novo.',
  'código inválido': 'Este link não vale mais. Peça um novo a quem enviou.',
  'é você': 'Este link é o seu. Mande para um amigo.',
  'apelido inválido': 'Use de 2 a 24 letras, números, espaços ou hífens.',
  'perfil fechado': 'Um perfil seu foi fechado por descumprir os Termos de uso. Para pedir revisão, abra Ajustes, Conta, Falar com quem cuida do app.',
  'conta não existe': 'Não achei um perfil fechado com esse e-mail.',
  limite: 'Um de vocês chegou ao limite de amigos ou de pedidos.',
}
const explain = (problem: string) => PROBLEMS[problem] ?? 'Não deu certo. Tente de novo.'

const when = (at: number, today: string) => {
  const n = daysBetween(dayKey(new Date(at)), today)
  return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : n < 7 ? `há ${n} dias` : new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' }).format(at)
}

/** `code`: veio pelo link de um amigo. */
export function Friends({ code }: { code?: string }) {
  const { info } = useAccount()
  const { social, failed, refresh } = useSocial()
  const invited = code && CODE.test(code) ? code : undefined
  useEffect(() => void (social && refresh()), []) // eslint-disable-line react-hooks/exhaustive-deps
  // Um link cortado ao copiar não pode passar em silêncio, como se fosse a tela comum.
  if (code && !invited) return <Blank title="Este link não abriu"><p>{PROBLEMS['código inválido']}</p><button className="primary" onClick={() => go('amigos')}>Ir para Amigos</button></Blank>

  if (!info?.ready || !info.person?.agreed) {
    return (
      <div className="friends-join">
      <Blank title={invited ? 'Um amigo chamou você' : 'Treinar com amigos'}>
        <p>{info?.ready
          ? info.person ? 'Falta confirmar a sua idade e aceitar os Termos de uso em Ajustes.' : 'Entre na sua conta para ver a semana dos amigos e as músicas que eles aprenderam. Tudo o que você treina continua funcionando sem conta.'
          : 'Esta parte precisa da conta, que só funciona no endereço publicado do app e com internet.'}</p>
        {info?.ready && <button className="primary" onClick={() => { if (invited) keepCode(invited); go('ajustes') }}>{info.person ? 'Ir para Ajustes' : 'Entrar na conta'}</button>}
      </Blank>
      <Shared />
      </div>
    )
  }
  if (!social) {
    return failed
      ? <Blank title="Amigos"><p role="alert">{PROBLEMS['sem conexão']}</p><button className="primary" onClick={() => void refresh()}>Tentar de novo</button></Blank>
      : <Blank title="Amigos"><p role="status">Abrindo.</p></Blank>
  }
  if (social.closed) return <Blank title="Perfil fechado"><p>Quem cuida do app analisou uma denúncia e fechou o seu perfil por descumprir os <a href="#/termos">Termos de uso</a>.{social.why && ` Motivo: ${social.why}.`} As lições, as músicas e os treinos continuam funcionando.</p><p>Se você acha que foi um engano, peça uma revisão. Informe o e-mail da sua conta.</p><button className="primary" onClick={() => go('contato/outro')}>Pedir revisão</button></Blank>
  if (!social.profile) return <Join invited={invited} />
  return <Group social={social} profile={social.profile} invited={invited} />
}

/** O que os amigos veem e o que nunca aparece. */
function Shared() {
  return (
    <div className="see">
      <div><h2>Seus amigos veem</h2><ul className="facts"><li>Quantos treinos você fez na semana e a sua meta.</li><li>Músicas do catálogo que você aprendeu.</li><li>Metas cumpridas e níveis novos.</li></ul></div>
      <div><h2>Nunca aparece</h2><ul className="facts"><li>Nome, e-mail e gravações.</li><li>As mensagens que você troca com outra pessoa.</li><li>Músicas que você importou.</li><li>Notas baixas, erros e dias sem treino.</li></ul></div>
    </div>
  )
}

function Join({ invited }: { invited?: string }) {
  const { act } = useSocial()
  const [nick, setNick] = useState('')
  const [problem, setProblem] = useState('')
  const create = async (e: FormEvent) => {
    e.preventDefault()
    if (!NICK.test(nick.trim())) return setProblem('apelido inválido')
    setProblem((await act('PUT', '/profile', { nick, share: true })) ?? '')
  }
  return (
    <form className="friends-join" onSubmit={(e) => void create(e)}>
      <Blank title={invited ? 'Um amigo chamou você' : 'Treinar com amigos'}>
        <p>Uma meta da semana em grupo, as conquistas de cada um e conversa entre amigos. Sem ranking: ninguém fica em último.</p>
      </Blank>
      <section className="card">
        <label className="field"><span>Seu apelido</span><input value={nick} maxLength={24} autoComplete="nickname" onChange={(e) => setNick(e.target.value)} aria-describedby="nick-help" /></label>
        <p className="hint" id="nick-help">É o único nome que os amigos veem. Dá para mudar depois.</p>
        {problem && <p className="problem" role="alert">{explain(problem)}</p>}
        <button className="primary">Criar perfil</button>
      </section>
      <Shared />
    </form>
  )
}

type Asking = { friend: { pid: string; nick: string } } | 'link' | 'profile'

function Group({ social, profile, invited }: { social: Social; profile: NonNullable<Social['profile']>; invited?: string }) {
  const { act } = useSocial()
  const { practice, settings, today } = useStore()
  const [problem, setProblem] = useState('')
  const [note, setNote] = useState('')
  const [asking, setAsking] = useState<Asking | null>(null)
  const [busy, setBusy] = useState(false)
  const run = async (method: 'POST' | 'PUT' | 'DELETE', path: string, body?: object, done = '') => {
    setBusy(true)
    const wrong = await act(method, path, body)
    setBusy(false)
    setProblem(wrong ?? '')
    setNote(wrong ? '' : done)
    // O aviso fica na página, atrás da janela aberta.
    if (wrong) setAsking(null)
    return !wrong
  }

  const week = weekStart(today)
  const mine = { pid: '', nick: profile.nick, week, goal: settings.goal, unread: 0, days: [...trainedDays(practice)].filter((d) => weekStart(d) === week).length }
  const everyone: Friend[] = [mine, ...social.friends]
  const team = teamWeek(everyone, week)
  const alone = social.friends.length === 0

  return (
    <div className="friends">
      <header className="page-head">
        <h1>Amigos</h1>
        <div className="actions"><button className="quiet" onClick={() => setAsking('profile')}><Icon name="settings" />Meu perfil</button><button className="primary" onClick={() => setAsking('link')}><Icon name="plus" />Chamar amigo</button></div>
      </header>
      {problem && <p className="problem" role="alert">{explain(problem)}</p>}
      <p role="status" className="hint">{note}</p>

      {invited && invited !== profile.code && (
        <section className="card tint">
          <h2>Um amigo chamou você</h2>
          <p>Se ele aceitar o pedido, vocês passam a ver as conquistas um do outro.</p>
          <div className="actions">
            <button className="primary" disabled={busy} onClick={() => void run('POST', '/ask', { code: invited }, 'Pedido enviado. Quando a outra pessoa aceitar, ela aparece aqui.').then((ok) => ok && go('amigos'))}>Pedir amizade</button>
            <button className="quiet" onClick={() => go('amigos')}>Agora não</button>
          </div>
        </section>
      )}
      {social.asks.length > 0 && (
        <section className="card">
          <h2>Querem ser seus amigos</h2>
          <ul className="people">
            {social.asks.map((a) => (
              <li key={a.pid}><Avatar nick={a.nick} /><strong>{a.nick}</strong>
                <div className="actions">
                  <button className="primary" disabled={busy} onClick={() => void run('POST', '/answer', { pid: a.pid, yes: true }, `Você e ${a.nick} agora são amigos.`)}>Aceitar</button>
                  <button className="quiet" disabled={busy} onClick={() => void run('POST', '/answer', { pid: a.pid, yes: false })}>Recusar</button>
                  <button className="link" onClick={() => setAsking({ friend: a })}>Mais</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card team">
        <div className="team-sum">
          <Ring value={team.goal ? team.done / team.goal : 0}>{team.done}</Ring>
          <div><h2>{alone ? 'A sua semana' : team.done >= team.goal ? 'A turma fechou a semana' : 'A semana da turma'}</h2><p>{team.done} de {team.goal} treinos</p></div>
        </div>
        <ul className="team-people">
          {everyone.map((f) => {
            const days = f.week === week ? f.days : 0
            return (
              <li key={f.pid || 'eu'}>
                <Avatar nick={f.nick} />
                <span><strong>{f.pid ? f.nick : 'Você'}</strong>{f.week === null ? <small>Não mostra a semana</small> : <span className="dots" role="img" aria-label={`${days} de ${f.goal} treinos`}>{Array.from({ length: Math.max(f.goal, days) }, (_, i) => <i key={i} className={i < days ? 'on' : ''} />)}</span>}</span>
                {f.pid && <button className="chip-button friend-talk" aria-label={f.unread ? `Conversar com ${f.nick}, ${f.unread} ${f.unread === 1 ? 'mensagem nova' : 'mensagens novas'}` : `Conversar com ${f.nick}`} onClick={(e) => go(`conversa/${f.pid}`, e.currentTarget)}><Icon name="chat" fill={f.unread > 0} />{f.unread > 0 ? <span className="news-count" aria-hidden="true">{f.unread > 99 ? '99+' : f.unread}</span> : 'Conversar'}</button>}
                {f.pid && <button className="round" aria-label={`Opções de ${f.nick}`} onClick={() => setAsking({ friend: f })}><Icon name="settings" /></button>}
              </li>
            )
          })}
        </ul>
        {alone && <p>Chame alguém que também toca, ou que quer começar. A meta passa a somar os treinos de vocês.</p>}
      </section>

      <section>
        <h2>Conquistas</h2>
        {social.feed.length === 0
          ? <p className="hint">Uma música aprendida, uma meta cumprida ou um nível novo aparecem aqui.</p>
          : <ul className="feed">{social.feed.map((p) => <FeedRow key={p.id} post={p} today={today} onClap={(on) => void run('POST', '/clap', { id: p.id, on })} />)}</ul>}
      </section>

      {asking === 'link' && <LinkSheet code={profile.code} busy={busy} onNew={() => run('POST', '/code')} onClose={() => setAsking(null)} />}
      {asking === 'profile' && <ProfileSheet profile={profile} blocked={social.blocked} busy={busy} run={run} onClose={() => setAsking(null)} />}
      {asking !== null && typeof asking === 'object' && <FriendSheet friend={asking.friend} asked={social.asks.some((a) => a.pid === asking.friend.pid)} busy={busy} run={run} onClose={() => setAsking(null)} />}
    </div>
  )
}

function FeedRow({ post: p, today, onClap }: { post: Post; today: string; onClap: (on: boolean) => void }) {
  const song = p.kind === 'musica' ? findSong(p.ref) : undefined
  // Uma música que saiu do catálogo não deixa um item sem nome.
  if (p.kind === 'musica' && !song) return null
  const verb = p.who ? '' : 'Você '
  const what = p.kind === 'musica'
    ? <>{verb}{p.value === 3 ? 'tirou três estrelas em' : 'aprendeu'} <strong>{song!.title}</strong></>
    : p.kind === 'semana' ? <>{verb}cumpriu a meta: <strong>{p.value} treinos na semana</strong></>
      : <>{verb}chegou ao <strong>nível {p.value} {INSTRUMENTS[p.ref as InstrumentId].the.replace('a ', 'na ')}</strong></>
  return (
    <li>
      {song ? <SongCover song={song} size="row" /> : <span className={`feat ${p.kind}`}><Icon name={p.kind === 'semana' ? 'check' : 'path'} /></span>}
      <span className="feed-text">{p.who && <b>{p.who} </b>}{what}<small>{when(p.at, today)}</small></span>
      {song && <Stars count={p.value} />}
      {p.who
        ? <button className="chip-button clap" aria-pressed={p.clapped} aria-label={p.claps > 0 ? `${p.claps}, aplaudir ${p.who}` : `Aplaudir ${p.who}`} onClick={() => onClap(!p.clapped)}><Icon name="clap" fill={p.clapped} />{p.claps > 0 ? p.claps : 'Aplaudir'}</button>
        : p.claps > 0 && <span className="claps"><Icon name="clap" fill />{p.claps === 1 ? '1 aplauso' : `${p.claps} aplausos`}</span>}
    </li>
  )
}

function LinkSheet({ code, busy, onNew, onClose }: { code: string; busy: boolean; onNew: () => Promise<boolean>; onClose: () => void }) {
  const { info } = useAccount()
  const [said, setSaid] = useState('')
  const link = `${location.origin}/#/amigos/${code}`
  const copy = () => navigator.clipboard.writeText(link).then(() => setSaid('Link copiado.'), () => setSaid('Selecione o link e copie.'))
  return (
    <Sheet title="Chamar amigo" onClose={onClose}>
      <p>Mande este link. Quem abrir pede amizade, e você decide se aceita.</p>
      <input className="invite" readOnly value={link} aria-label="Link de amizade" onFocus={(e) => e.target.select()} />
      <div className="actions">
        {'share' in navigator && <button className="primary" onClick={() => void navigator.share({ title: 'Fôlego', text: 'Vamos treinar juntos no Fôlego?', url: link }).catch(() => undefined)}>Compartilhar</button>}
        <button className={'share' in navigator ? 'quiet' : 'primary'} onClick={() => void copy()}>Copiar link</button>
        <button className="quiet" disabled={busy} onClick={() => void onNew().then((ok) => ok && setSaid('Link novo. O antigo não funciona mais.'))}>Trocar o link</button>
      </div>
      <p role="status" className="hint">{said || `A outra pessoa também precisa de uma conta no app${info?.ready && !info.open ? ', que é por convite' : ''}.`}</p>
      <button className="quiet" onClick={onClose}>Fechar</button>
    </Sheet>
  )
}

type Run = (method: 'POST' | 'PUT' | 'DELETE', path: string, body?: object, done?: string) => Promise<boolean>

function ProfileSheet({ profile, blocked, busy, run, onClose }: { profile: NonNullable<Social['profile']>; blocked: Social['blocked']; busy: boolean; run: Run; onClose: () => void }) {
  const [nick, setNick] = useState(profile.nick)
  const [share, setShare] = useState(profile.share)
  const [sure, setSure] = useState(false)
  const good = NICK.test(nick.trim())
  const save = () => void run('PUT', '/profile', { nick, share }, 'Perfil salvo.').then((ok) => ok && onClose())
  return (
    <Sheet title="Meu perfil" onClose={onClose}>
      <form className="profile-form" onSubmit={(e) => { e.preventDefault(); if (good && !busy) save() }}>
      <label className="field"><span>Apelido</span><input value={nick} maxLength={24} enterKeyHint="done" onChange={(e) => setNick(e.target.value)} /></label>
      {!good && <p className="problem" role="alert">{PROBLEMS['apelido inválido']}</p>}
      <label className="keep"><input type="checkbox" role="switch" checked={share} onChange={(e) => setShare(e.target.checked)} /><span>Mostrar minhas conquistas e a minha semana aos amigos</span></label>
      <div className="actions">
        <button type="submit" className="primary" disabled={busy || !good}>Salvar</button>
        <button type="button" className="quiet" onClick={onClose}>Cancelar</button>
      </div>
      </form>
      <MessageAlert busy={busy} />
      {blocked.length > 0 && (
        <>
          <h3>Bloqueados</h3>
          <ul className="people">{blocked.map((b) => <li key={b.pid}><Avatar nick={b.nick} /><strong>{b.nick}</strong><button className="quiet" disabled={busy} onClick={() => void run('POST', '/leave', { pid: b.pid, how: 'unblock' })}>Desbloquear</button></li>)}</ul>
        </>
      )}
      {sure
        ? <div className="card tint"><p>Seu apelido, amigos, conversas, conquistas e aplausos somem do servidor. Os treinos continuam.</p><div className="actions"><button className="primary" disabled={busy} onClick={() => void run('DELETE', '/profile').then((ok) => ok && onClose())}>Apagar perfil</button><button className="quiet" onClick={() => setSure(false)}>Manter</button></div></div>
        : <button className="link" onClick={() => setSure(true)}>Apagar meu perfil de amigos</button>}
    </Sheet>
  )
}

/** O aviso usa a mesma permissão dos lembretes, então depende deles neste aparelho. */
function MessageAlert({ busy }: { busy: boolean }) {
  const { alerts, setAlerts } = useSocial()
  const { settings } = useStore()
  const [problem, setProblem] = useState('')
  if (!settings.reminder.on || !deviceSecret()) return <p className="hint">Para receber aviso de mensagem neste aparelho, ligue antes os lembretes em Ajustes.</p>
  return (
    <>
      <label className="keep"><input type="checkbox" role="switch" checked={alerts} disabled={busy} onChange={(e) => void setAlerts(e.target.checked).then((p) => setProblem(p ?? ''))} /><span>Avisar neste aparelho quando chegar mensagem</span></label>
      {problem && <p className="problem" role="alert">{problem === 'sem lembrete' ? 'Este aparelho não tem lembrete ligado. Desligue e ligue de novo em Ajustes.' : explain(problem)}</p>}
    </>
  )
}

function FriendSheet({ friend, asked, busy, run, onClose }: { friend: { pid: string; nick: string }; asked: boolean; busy: boolean; run: Run; onClose: () => void }) {
  const [reason, setReason] = useState<string>('')
  /** Apaga a conversa dos dois lados: pede um segundo toque. */
  const [sure, setSure] = useState<'remove' | 'block' | null>(null)
  const leave = (how: 'remove' | 'block' | 'report', done: string) => void run('POST', '/leave', { pid: friend.pid, how, ...(how === 'report' ? { reason } : {}) }, done).then((ok) => ok && onClose())
  return (
    <Sheet title={friend.nick} onClose={onClose}>
      <p>{asked ? 'Bloquear impede novos pedidos desta pessoa.' : 'Ao desfazer a amizade ou bloquear, vocês deixam de ver as conquistas um do outro e a conversa é apagada para os dois.'} A pessoa não recebe aviso.</p>
      {sure
        ? <div className="card tint"><p>{sure === 'block' ? `Bloquear ${friend.nick}?` : `Desfazer a amizade com ${friend.nick}?`}{!asked && ' A conversa de vocês some e não volta.'}</p><div className="actions">
          <button className="primary" disabled={busy} onClick={() => (sure === 'block' ? leave('block', `${friend.nick} está na sua lista de bloqueados.`) : leave('remove', `Você e ${friend.nick} não são mais amigos.`))}>{sure === 'block' ? 'Bloquear' : 'Desfazer amizade'}</button>
          <button className="quiet" autoFocus onClick={() => setSure(null)}>Manter</button>
        </div></div>
        : <div className="actions">
          {!asked && <button className="quiet" disabled={busy} onClick={() => setSure('remove')}>Desfazer amizade</button>}
          <button className="quiet" disabled={busy} onClick={() => setSure('block')}>Bloquear</button>
        </div>}
      <label className="field"><span>Denunciar</span>
        <select value={reason} onChange={(e) => setReason(e.target.value)}><option value="">Escolha o motivo</option>{REASONS.map((r) => <option key={r}>{r}</option>)}</select>
      </label>
      <p className="hint">{withMessages(reason) ? `Quem cuida do app recebe o apelido, o motivo e as últimas ${CASE_MESSAGES} mensagens entre vocês, para poder analisar.` : 'Quem cuida do app recebe o apelido e o motivo.'} A denúncia também bloqueia a pessoa e apaga a conversa para os dois.</p>
      <div className="actions">
        <button className="quiet" disabled={busy || !reason} onClick={() => leave('report', 'Denúncia enviada.')}>Enviar denúncia</button>
        <button className="quiet" onClick={onClose}>Fechar</button>
      </div>
    </Sheet>
  )
}
