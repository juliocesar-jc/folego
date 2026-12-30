import { Back } from '../components/Back.tsx'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { MESSAGE_MAX, type Friend, type Message } from '../../shared/social.ts'
import { dayKey, daysBetween } from '../coach/days.ts'
import { Avatar } from '../components/Avatar.tsx'
import { Blank } from '../components/Blank.tsx'
import { Icon } from '../components/Icon.tsx'
import { Prop } from '../components/Prop.tsx'
import { byOf, useOpenSong } from '../components/SongCard.tsx'
import { SongCover } from '../components/SongCover.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { findSong } from '../content/songs.ts'
import { loadAcervo, loadPacked, type Listed } from '../library/acervo.ts'
import { packedItems, pick, readyItems, type Item } from '../library/items.ts'
import { isPacked } from '../library/pack.ts'
import { go } from '../router.ts'
import { useChat } from '../social/chat.ts'
import { useSocial } from '../social/social.tsx'
import { useAccount } from '../store/account.tsx'
import { useFavorites } from '../store/favorites.ts'
import { useStore } from '../store/store.tsx'
import './chat.css'

const PROBLEMS: Record<string, string> = {
  'sem conexão': 'Sem internet. O que faltar vai quando ela voltar, com o app aberto.',
  'conversa não existe': 'Vocês não são mais amigos, e a conversa foi apagada.',
  'mensagem inválida': `A mensagem pode ter até ${MESSAGE_MAX} letras.`,
  devagar: 'Muitas mensagens seguidas. Espere um minuto.',
}
const explain = (p: string) => PROBLEMS[p] ?? 'Não deu certo. Tente de novo.'

const hour = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const dayOf = (at: number, today: string) => {
  const n = daysBetween(dayKey(new Date(at)), today)
  return n <= 0 ? 'Hoje' : n === 1 ? 'Ontem' : new Intl.DateTimeFormat('pt-BR', { weekday: n < 7 ? 'long' : undefined, day: 'numeric', month: 'long' }).format(at)
}

export function ChatScreen({ pid }: { pid: string }) {
  const { info, refresh: askAccount } = useAccount()
  const { social, failed, refresh } = useSocial()
  const friend = social?.friends.find((f) => f.pid === pid)
  // A conta pode não ter respondido, e ninguém deve ficar esperando para sempre.
  const [late, setLate] = useState(false)
  useEffect(() => {
    if (info || late) return
    const id = setTimeout(() => setLate(true), 6000)
    return () => clearTimeout(id)
  }, [info, late])
  if (friend) return <Talk friend={friend} />
  const lost = failed || (info === null && late)
  const retry = () => {
    setLate(false)
    void askAccount().then(() => refresh())
  }
  const waiting = (info === null && !late) || (info?.ready && info.person?.agreed && !social && !failed)
  return (
    <main className="page chat-none">
      <Back />
      {waiting ? <p role="status">Abrindo a conversa.</p>
        : lost ? <Blank title="Conversa"><p role="alert">Não consegui falar com o servidor. Confira a internet e tente de novo.</p><button className="primary" onClick={retry}>Tentar de novo</button></Blank>
          : info?.ready && info.person?.agreed === false ? <Blank title="Falta aceitar os textos"><p>Para abrir a conversa, aceite Privacidade e Termos de uso. Nada foi apagado.</p><button className="primary" onClick={() => go('ajustes')}>Ver e aceitar</button></Blank>
          : <Blank title="Esta conversa não existe"><p>As conversas são só entre amigos. Se a amizade acabou, ela foi apagada.</p><button className="primary" onClick={() => go('amigos')}>Ver amigos</button></Blank>}
    </main>
  )
}

function Talk({ friend }: { friend: Friend }) {
  const { today } = useStore()
  const { refresh } = useSocial()
  const { chat, messages, more, problem, pending } = useChat(friend.pid)
  const [text, setText] = useState(chat.draft)
  const [picking, setPicking] = useState(false)
  const [chosen, setChosen] = useState<Message | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const write = (t: string) => {
    chat.draft = t
    setText(t)
  }

  // Ao sair, o número de mensagens novas na lista de amigos já está certo.
  useEffect(() => () => void refresh(), [refresh])

  // Mensagem nova desce a conversa só de quem já estava no fim; quem está relendo não perde o lugar.
  const last = messages?.at(-1)
  const [known, setKnown] = useState<number | null>(null)
  const atEnd = useRef(true)
  const top = useRef(0)
  const below = known !== null && last !== undefined && last.id > known && !last.mine && !atEnd.current
  const toEnd = () => { if (list.current) list.current.scrollTop = list.current.scrollHeight }
  useLayoutEffect(() => {
    if (!atEnd.current) return
    toEnd()
    if (last) setKnown(last.id)
  }, [last?.id, pending.length]) // eslint-disable-line react-hooks/exhaustive-deps
  // Uma capa que carrega ou o campo que cresce empurram o fim: quem estava nele continua nele.
  useEffect(() => {
    const box = list.current
    if (!box) return
    const grown = new ResizeObserver(() => { if (atEnd.current) toEnd() })
    for (const e of [box, ...box.children]) grown.observe(e)
    return () => grown.disconnect()
  }, [last?.id, messages?.length, pending.length])
  // Conversa lida: o aviso dela sai da bandeja do celular.
  useEffect(() => {
    if (!last) return
    void navigator.serviceWorker?.getRegistration()
      .then((r) => r?.getNotifications({ tag: `mensagem-${friend.pid}` }))
      .then((all) => all?.forEach((n) => n.close()), () => undefined)
  }, [last?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const older = async () => {
    const box = list.current!
    const from = box.scrollHeight - box.scrollTop
    await chat.older()
    requestAnimationFrame(() => { box.scrollTop = box.scrollHeight - from })
  }
  const send = (words: string, song: string | null = null) => {
    if (!words.trim() && !song) return
    atEnd.current = true
    chat.say(words, song)
    if (song) return
    write('')
    field.current?.focus()
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    send(text)
  }

  const stuck = pending.find((p) => p.failed)?.failed
  const trouble = stuck ?? problem
  const left = MESSAGE_MAX - text.length
  return (
    <main className="page chat">
      <header className="chat-head">
        <Back />
        <Avatar nick={friend.nick} />
        <h1>{friend.nick}</h1>
      </header>

      {messages === null
        ? <p role="status" className="chat-wait">{problem ? explain(problem) : 'Abrindo a conversa.'}</p>
        : messages.length + pending.length === 0
          ? <Start nick={friend.nick} onSay={(t) => { write(t); field.current?.focus() }} />
          : (
            <ol ref={list} className="chat-list" tabIndex={0} aria-label={`Conversa com ${friend.nick}`} onScroll={(e) => {
              const { scrollHeight, scrollTop, clientHeight } = e.currentTarget
              const near = scrollHeight - scrollTop - clientHeight < 60
              // Só sai do fim quem subiu. O conteúdo crescer também dispara este evento.
              if (near || scrollTop < top.current) atEnd.current = near
              top.current = scrollTop
              if (atEnd.current && last) setKnown(last.id)
            }}>
              {more && <li className="chat-more"><button className="quiet" onClick={() => void older()}>Ver mais antigas</button></li>}
              {messages.map((m, i) => {
                const before = messages[i - 1]
                const day = dayOf(m.at, today)
                const fresh = !before || dayOf(before.at, today) !== day
                return <Said key={m.id} message={m} nick={friend.nick} day={fresh ? day : ''} joined={!fresh && before?.mine === m.mine && m.at - before.at < 300_000} onChoose={() => setChosen(m)} />
              })}
              {pending.map((p) => (
                <li key={p.key} className={`said by-me ${p.failed ? 'stuck' : 'going'}`}>
                  <Bubble who="Você" text={p.text} song={p.song} foot={p.failed ? 'Não enviada' : 'Enviando'} />
                  {p.failed && <button className="round said-x" aria-label={`Descartar: ${p.text ? p.text.slice(0, 40) : 'música'}`} onClick={() => chat.drop(p.key)}><Icon name="trash" /></button>}
                </li>
              ))}
            </ol>
          )}
      <p className="unseen" role="status">{last && !last.mine ? `${friend.nick}: ${last.text || 'mandou uma música'}` : ''}</p>

      <form className="chat-box" onSubmit={submit}>
        {below && <button type="button" className="primary chat-below" onClick={() => { atEnd.current = true; toEnd() }}><Icon name="down" />Mensagem nova</button>}
        {messages !== null && trouble && <p className="problem" role="alert"><span>{explain(trouble)}</span>{stuck && <button type="button" className="link" onClick={chat.retry}>Mandar de novo</button>}</p>}
        <button type="button" className="round" aria-label="Mandar uma música" onClick={() => setPicking(true)}><Icon name="songs" /></button>
        <textarea
          ref={field} rows={1} value={text} maxLength={MESSAGE_MAX} aria-label={`Mensagem para ${friend.nick}`} placeholder="Escreva uma mensagem"
          onChange={(e) => write(e.target.value)}
          onKeyDown={(e) => {
            // No celular, Enter pula linha: lá existe o botão.
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || matchMedia('(pointer: coarse)').matches) return
            e.preventDefault()
            send(text)
          }}
        />
        {left <= 60 && <small className="chat-left" role="status">{left > 0 ? `Cabem mais ${left}` : `Limite de ${MESSAGE_MAX} letras`}</small>}
        <button className="primary chat-send" aria-label="Enviar" disabled={!text.trim()}><Icon name="send" fill /></button>
      </form>

      {picking && <PickSong nick={friend.nick} onClose={() => setPicking(false)} onPick={(id) => { setPicking(false); send('', id) }} />}
      {chosen && (
        <Sheet title="Apagar esta mensagem?" onClose={() => setChosen(null)}>
          <p>Ela some da conversa para vocês dois. {friend.nick} pode já ter lido.</p>
          <div className="actions">
            <button className="primary" onClick={() => { void chat.unsay(chosen.id); setChosen(null) }}>Apagar</button>
            <button className="quiet" onClick={() => setChosen(null)}>Manter</button>
          </div>
        </Sheet>
      )}
    </main>
  )
}

const STARTS = ['O que você está treinando?', 'Bora fechar a meta da semana?', 'Qual música você quer tocar?']
function Start({ nick, onSay }: { nick: string; onSay: (text: string) => void }) {
  return (
    <section className="chat-start">
      <Prop of="jam" />
      <h2>Puxe conversa com {nick}</h2>
      <div className="ask-ideas">{STARTS.map((t) => <button key={t} onClick={() => onSay(t)}>{t}</button>)}</div>
      <p className="hint">Só vocês dois veem a conversa no app. Ela fica no servidor por até um ano e some se a amizade acabar.</p>
    </section>
  )
}

function Said({ message: m, nick, day, joined, onChoose }: { message: Message; nick: string; day: string; joined: boolean; onChoose: () => void }) {
  return (
    <>
      {day && <li className="chat-day">{day}</li>}
      <li className={`said ${m.mine ? 'by-me' : ''} ${joined ? 'joined' : ''}`}>
        <Bubble who={m.mine ? 'Você' : nick} text={m.text} song={m.song} foot={<time dateTime={new Date(m.at).toISOString()}>{hour.format(m.at)}</time>} />
        {m.mine && <button className="round said-x" aria-label={`Apagar: ${m.text ? m.text.slice(0, 40) : 'música enviada'}`} onClick={onChoose}><Icon name="trash" /></button>}
      </li>
    </>
  )
}

function Bubble({ who, text, song, foot }: { who: string; text: string; song: string | null; foot: ReactNode }) {
  return (
    <div className="bubble">
      <span className="unseen">{who}: </span>
      {song && <SentSong id={song} />}
      {text && <p>{text}</p>}
      <small>{foot}</small>
    </div>
  )
}

/** Uma música na conversa é a capa dela: tocar abre a página, já no instrumento de quem recebeu. */
function SentSong({ id }: { id: string }) {
  const { open, busy } = useOpenSong()
  const [, setReady] = useState(0)
  const song = findSong(id)
  useEffect(() => {
    if (song || !isPacked(id)) return
    let on = true
    loadPacked([id]).then(() => on && setReady((n) => n + 1), () => undefined)
    return () => { on = false }
  }, [id, song])
  if (!song || song.own) return <p className="hint">{isPacked(id) ? 'Abrindo a música.' : 'Esta música não está nesta versão do app.'}</p>
  return (
    <button className="sent-song" aria-busy={busy} onClick={(e) => void open(id, e.currentTarget)}>
      <SongCover song={song} size="card" />
      <strong>{song.title}</strong><span>{byOf(song)}</span>
    </button>
  )
}

const SHOWN = 24
function PickSong({ nick, onPick, onClose }: { nick: string; onPick: (id: string) => void; onClose: () => void }) {
  const { instrument: inst, attempts } = useStore()
  const { list: favorites } = useFavorites()
  const [query, setQuery] = useState('')
  const [listed, setListed] = useState<Listed[]>([])
  useEffect(() => {
    let on = true
    loadAcervo().then((l) => on && setListed(l), () => undefined)
    return () => { on = false }
  }, [])
  // Música importada fica de fora: ela é só de quem trouxe.
  const items = useMemo(() => [...readyItems(inst), ...packedItems(listed, inst)].filter((i) => !i.own), [inst, listed])
  const shown = useMemo(() => {
    if (query.trim()) return pick(items, { query, style: null, reach: null, sort: 'known' }, new Set()).slice(0, SHOWN)
    // Sem busca, primeiro o que a pessoa tocou há pouco e as favoritas.
    const first = [...attempts.toReversed().map((a) => a.ref), ...favorites.map((f) => f.id)]
    const rank = new Map<string, number>()
    for (const id of first) if (id && !rank.has(id)) rank.set(id, rank.size)
    const mine: Item[] = items.filter((i) => rank.has(i.id)).sort((a, b) => rank.get(a.id)! - rank.get(b.id)!)
    return [...mine, ...items.filter((i) => !rank.has(i.id))].slice(0, SHOWN)
  }, [items, query, attempts, favorites])
  return (
    <Sheet title={`Uma música para ${nick}`} onClose={onClose}>
      <label className="field"><span>Buscar no app</span><input type="search" value={query} maxLength={80} onChange={(e) => setQuery(e.target.value)} /></label>
      {shown.length === 0
        ? <p role="status">Nenhuma música pronta com esse nome.</p>
        : <ul className="chat-songs">{shown.map((i) => <li key={i.id}><button onClick={() => onPick(i.id)}><SongCover song={i.cover()} size="row" /><span><strong>{i.title}</strong><small>{byOf(i)}</small></span></button></li>)}</ul>}
      <button className="quiet" onClick={onClose}>Fechar</button>
    </Sheet>
  )
}
