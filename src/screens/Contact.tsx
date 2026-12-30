import { useEffect, useState, type FormEvent } from 'react'
import { CONTACT_KINDS, CONTACT_MAX, CONTACT_MIN, EMAIL, type ContactKind, type Letter } from '../../shared/contact.ts'
import type { StoredError } from '../../shared/errors.ts'
import { Back } from '../components/Back.tsx'
import { findSong } from '../content/songs.ts'
import { useSocial } from '../social/social.tsx'
import { useAccount } from '../store/account.tsx'

const HINTS: Record<ContactKind, string> = {
  dados: 'Diga o que você quer: ver, corrigir, apagar ou entender o uso dos seus dados. Se tiver conta, informe o e-mail dela para resposta.',
  direitos: 'Diga qual é a obra, onde ela aparece no app, por que o uso não é permitido e qual é a sua relação com ela. Deixe um e-mail, porque pode faltar alguma informação.',
  protecao: 'Conte o que aconteceu, com quem e onde no app, e deixe um e-mail. Se houver perigo agora, ligue 190. Para denunciar uma violação, o Disque 100 atende a qualquer hora.',
  abuso: 'Diga o apelido da pessoa e o que ela fez. Para bloquear na hora, use a tela de Amigos.',
  erro: 'Diga em qual tela, música ou vídeo aconteceu e o que você esperava.',
  outro: 'Escreva à vontade.',
}

/** Funciona sem conta: a lei pede um canal para qualquer pessoa. */
export function Contact({ about }: { about?: string }) {
  const { info } = useAccount()
  const [kind, setKind] = useState<ContactKind>(about && about in CONTACT_KINDS ? (about as ContactKind) : 'dados')
  const [text, setText] = useState('')
  const [reply, setReply] = useState('')
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle')
  const [problem, setProblem] = useState('')
  const wrong = reply.trim() !== '' && !EMAIL.test(reply.trim())
  const short = text.trim().length < CONTACT_MIN

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (short) return setProblem('Conte um pouco mais, para dar para entender o pedido.')
    if (wrong) return setProblem('Confira o e-mail: falta alguma parte dele.')
    setState('busy')
    setProblem('')
    const r = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, text, reply: reply.trim() }) }).catch(() => null)
    if (r?.ok) return setState('sent')
    setState('idle')
    setProblem(r?.status === 429 ? 'Chegaram muitos recados hoje. O seu texto continua aqui: tente de novo amanhã.' : 'Não consegui enviar. O seu texto continua aqui: confira a internet e tente de novo.')
  }

  return (
    <main className="page text-page contact">
      <header className="page-head"><Back /><div><h1>Fale com quem cuida do app</h1>{info?.ready && info.by && <p className="hint">{info.by}</p>}</div></header>
      {state === 'sent' ? (
        <div role="status" className="contact-sent">
          <h2>Recado enviado</h2>
          <p>{reply.trim() ? `A resposta vai para ${reply.trim()}.` : 'Você não deixou e-mail, então não há como responder, mas o recado vai ser lido.'}</p>
          <button className="quiet" onClick={() => { setText(''); setState('idle') }}>Escrever outro</button>
        </div>
      ) : (
        <form onSubmit={(e) => void send(e)} noValidate>
          <label className="field"><span>Assunto</span>
            <select value={kind} onChange={(e) => setKind(e.target.value as ContactKind)}>{(Object.keys(CONTACT_KINDS) as ContactKind[]).map((k) => <option key={k} value={k}>{CONTACT_KINDS[k]}</option>)}</select>
          </label>
          <p className="hint" id="contact-hint">{HINTS[kind]}</p>
          <label className="field"><span>Recado</span><textarea rows={7} maxLength={CONTACT_MAX} value={text} aria-describedby="contact-hint" onChange={(e) => setText(e.target.value)} /></label>
          <label className="field"><span>E-mail para resposta, se quiser uma</span><input type="email" autoComplete="email" maxLength={250} value={reply} aria-invalid={wrong} onChange={(e) => setReply(e.target.value)} /></label>
          {problem && <p className="problem" role="alert">{problem}</p>}
          <button className="primary" disabled={state === 'busy'}>{state === 'busy' ? 'Enviando' : 'Enviar'}</button>
          <p className="hint">O recado e o e-mail servem só para tratar deste assunto. Saem do servidor quando ele se resolve ou em até um ano; a resposta vai por e-mail. Veja a <a href="#/privacidade">Privacidade</a>.</p>
        </form>
      )}
    </main>
  )
}

const DATE = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

/** As denúncias entre amigos. Decidir apaga a cópia das mensagens. */
function Reports() {
  const { refresh } = useAccount()
  const { social, act } = useSocial()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const judge = async (id: string, close: boolean, done: string) => {
    setBusy(true)
    const wrong = await act('POST', '/judge', { id, close })
    setBusy(false)
    setNote(wrong === 'é você' ? 'Esta denúncia é sobre você: não dá para fechar o próprio perfil.' : wrong ? 'Não deu certo. Confira a internet e tente de novo.' : done)
    void refresh()
  }
  if (!social?.reports.length) return note ? <p role="status">{note}</p> : null
  return (
    <section>
      <h2>Denúncias</h2>
      <p className="hint">Fechar o perfil tira a pessoa de Amigos e a impede de abrir outro. Decidir apaga a denúncia e as mensagens dela.</p>
      {note && <p role="status">{note}</p>}
      <ul className="letters">
        {social.reports.map((r) => (
          <li key={r.id}>
            <h3>{r.nick}</h3>
            <p>{r.reason[0]!.toUpperCase() + r.reason.slice(1)}</p>
            <p className="hint">{DATE.format(r.at)}</p>
            {r.messages.length > 0 && (
              <details className="evidence">
                <summary>Ler as mensagens denunciadas</summary>
                <ol>{r.messages.map((m, i) => <li key={i}><b>{m.mine ? 'Quem denunciou' : r.nick}:</b> {m.text || (m.song && `música ${findSong(m.song)?.title ?? m.song}`)}</li>)}</ol>
              </details>
            )}
            <div className="actions">
              <button className="quiet" disabled={busy} onClick={() => void judge(r.id, true, `O perfil de ${r.nick} foi fechado.`)}>Fechar perfil</button>
              <button className="quiet" disabled={busy} onClick={() => void judge(r.id, false, 'Denúncia descartada.')}>Descartar</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** O que só o dono pode fazer por outra pessoa, a pedido dela ou por proteção. */
function Tools() {
  const [email, setEmail] = useState('')
  const [sure, setSure] = useState(false)
  const [note, setNote] = useState('')
  const good = EMAIL.test(email.trim())
  const run = async (path: string, done: string, none: string) => {
    const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email.trim() }) }).catch(() => null)
    setSure(false)
    setNote(r?.ok ? done : r?.status === 404 ? none : 'Não deu certo. Confira a internet e tente de novo.')
  }
  return (
    <details className="owner-tools">
      <summary>Agir na conta de alguém</summary>
      <p>Use quando a conta é de um menor de idade ou quando a pessoa perdeu o acesso. Antes, confirme por e-mail que o pedido é mesmo dela.</p>
      <label className="field"><span>E-mail da conta</span><input type="email" autoComplete="off" value={email} onChange={(e) => { setEmail(e.target.value); setSure(false); setNote('') }} /></label>
      {sure
        ? <div className="card tint"><p>Apagar a conta de {email.trim()}? Treinos, amigos e mensagens somem do servidor e não voltam.</p><div className="actions"><button className="primary" onClick={() => void run('/api/erase', 'Conta apagada.', 'Não há conta com esse e-mail.')}>Apagar a conta</button><button className="quiet" autoFocus onClick={() => setSure(false)}>Cancelar</button></div></div>
        : <div className="actions">
          <button className="quiet" disabled={!good} onClick={() => setSure(true)}>Apagar a conta</button>
          <button className="quiet" disabled={!good} onClick={() => void run('/api/social/reopen', 'Perfil de amigos reaberto.', 'Não há perfil fechado com esse e-mail.')}>Reabrir o perfil de amigos</button>
        </div>}
      {note && <p role="status">{note}</p>}
    </details>
  )
}

/** O que quebrou no app de alguém. Some sozinho 30 dias depois da última vez. */
function Failures() {
  const { refresh } = useAccount()
  const [list, setList] = useState<StoredError[]>([])
  const [problem, setProblem] = useState('')
  useEffect(() => {
    fetch('/api/errors').then(async (r) => (r.ok ? setList((await r.json()) as StoredError[]) : Promise.reject(new Error()))).catch(() => setProblem('Não consegui buscar os erros do app.'))
  }, [])
  const erase = async (id: string) => {
    const r = await fetch(`/api/errors/${id}`, { method: 'DELETE' }).catch(() => null)
    if (!r?.ok) return setProblem('Não consegui tirar da lista. Tente de novo.')
    setProblem('')
    setList((l) => l.filter((x) => x.id !== id))
    void refresh()
  }
  if (!list.length) return problem ? <p className="problem" role="alert">{problem}</p> : null
  return (
    <section>
      <h2>Erros do app</h2>
      <p className="hint">Defeitos que aconteceram com alguém, sem dizer com quem. Copie os detalhes para quem for corrigir.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <ul className="letters">
        {list.map((e) => (
          <li key={e.id}>
            <h3>{e.screen === 'servidor' || e.screen === 'limpeza' || e.screen === 'lembretes' ? `No servidor: ${e.screen}` : `Na tela “${e.screen}”`}</h3>
            <p className="hint">{e.times === 1 ? 'Uma vez' : `${e.times} vezes`}, a última em {DATE.format(e.last_at)}</p>
            <details className="evidence"><summary>Detalhes</summary><pre>{`${e.message}\n${e.stack}`}</pre></details>
            <div className="actions"><button className="quiet" onClick={() => void erase(e.id)}>Já resolvi</button></div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Os recados que chegaram, só para o dono. */
export function Letters() {
  const { info, refresh } = useAccount()
  const owner = Boolean(info?.ready && info.person?.owner)
  const [list, setList] = useState<Letter[] | null>(null)
  const [problem, setProblem] = useState('')
  const [sure, setSure] = useState('')
  useEffect(() => {
    if (!owner) return
    fetch('/api/letters').then(async (r) => (r.ok ? setList((await r.json()) as Letter[]) : Promise.reject(new Error()))).catch(() => setProblem('Não consegui buscar os recados. Confira a internet e abra de novo.'))
  }, [owner])
  const erase = async (id: string) => {
    const r = await fetch(`/api/letters/${id}`, { method: 'DELETE' }).catch(() => null)
    if (!r?.ok) return setProblem('Não consegui apagar. Tente de novo.')
    setProblem('')
    setList((l) => l?.filter((x) => x.id !== id) ?? null)
    void refresh()
  }
  return (
    <main className="page text-page contact">
      <header className="page-head"><Back /><div><h1>Recados</h1></div></header>
      {info && !owner && <p>Esta página é só para quem cuida do app.</p>}
      {problem && <p className="problem" role="alert">{problem}</p>}
      {owner && <Reports />}
      {owner && <Failures />}
      {owner && !list && !problem && <p role="status">Buscando os recados.</p>}
      {list?.length === 0 && <p>Nenhum recado por aqui.</p>}
      {list && list.length > 0 && (
        <>
          <p className="hint">Pedidos sobre dados pessoais têm prazo na lei: responda o quanto antes, em até 15 dias. Apague o recado quando o assunto se resolver.</p>
          <ul className="letters">
            {list.map((l) => (
              <li key={l.id}>
                <h2>{CONTACT_KINDS[l.kind]}</h2>
                <p className="hint">{DATE.format(l.at)}</p>
                <p className="letter-text">{l.text}</p>
                <div className="actions">
                  {l.reply && <a className="quiet" href={`mailto:${encodeURIComponent(l.reply)}?subject=${encodeURIComponent('Seu recado para o Fôlego')}`}>Responder a {l.reply}</a>}
                  {sure === l.id
                    ? <button className="primary" onClick={() => void erase(l.id)}>Apagar de vez</button>
                    : <button className="quiet" onClick={() => setSure(l.id)}>Apagar</button>}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {owner && <Tools />}
    </main>
  )
}
