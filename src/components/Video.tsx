import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import type { FoundVideo, VideoWant } from '../../shared/videos.ts'
import { artOfKnown, type Artwork } from '../library/artwork.ts'
import { canSearch, describe, embedUrl, hiddenHere, hiddenIds, hiddenKey, myOriginalKey, myVideoKey, searchUrl, searchVideos, useVideos, videoCode, videosOf, watchUrl, type Video as Clip, type VideoSong } from '../library/videos.ts'
import type { InstrumentId } from '../music/instrument.ts'
import { usePlayer } from '../player.tsx'
import type { MyVideo } from '../store/db.ts'
import { useStore } from '../store/store.tsx'
import { Icon } from './Icon.tsx'
import { Art } from './SongCover.tsx'
import './video.css'

const ON: Record<InstrumentId, string> = { gaita: 'Na gaita', flauta: 'Na flauta', escaleta: 'Na escaleta' }
const PLAYER = 'https://www.youtube-nocookie.com'
const LIMIT = 500

type Shown = { tab: string; label: string; mine?: boolean } & Omit<Clip, 'kind'>

const online = () => navigator.onLine
const network = (l: () => void) => {
  addEventListener('online', l)
  addEventListener('offline', l)
  return () => {
    removeEventListener('online', l)
    removeEventListener('offline', l)
  }
}

interface Props {
  song: VideoSong
  instrument: InstrumentId
  /** A capa que a página já mostra. Sem ela, vale a capa das músicas conhecidas. */
  art?: Artwork
}

/** Ouvir no YouTube: o original e alguém tocando no instrumento da pessoa. */
export function Video(props: Props) {
  // Outra música começa do zero: sem o vídeo, o campo ou o aviso da anterior.
  return <Player key={myVideoKey(props.song, props.instrument)} {...props} />
}

function Player({ song, instrument, art = artOfKnown(song.title, song.artist) }: Props) {
  const { settings: { videos: saved }, set } = useStore()
  const ready = useVideos()
  const connected = useSyncExternalStore(network, online)
  const [picked, setPicked] = useState<string | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  /** O vídeo que está sendo trocado: o original ou o do instrumento. */
  const [changing, setChanging] = useState<VideoWant | null>(null)
  /** O que acabou de ser escondido, para dizer o que houve e poder desfazer. */
  const [hid, setHid] = useState<{ id: string; kind: string } | null>(null)
  const undo = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (hid) undo.current?.focus() }, [hid])
  const key = myVideoKey(song, instrument)
  const mine = saved[key]
  const myOriginal = saved[myOriginalKey(song)]
  const hidden = hiddenIds(saved, song)
  const clips = videosOf(song, instrument, hidden)
  const buried = hiddenHere(song, instrument, hidden)
  const covered = !!mine || clips.some((v) => v.kind === instrument)

  const tabs: Shown[] = [
    ...(mine ? [{ ...mine, tab: 'mine', label: 'Seu vídeo', mine: true }] : []),
    ...(myOriginal ? [{ ...myOriginal, tab: 'myOriginal', label: 'Original', mine: true }] : []),
    ...clips.filter((v) => !myOriginal || v.kind === instrument).map((v) => ({ ...v, tab: v.kind, label: v.kind === 'original' ? 'Original' : v.kind === 'recording' ? 'Gravação' : ON[v.kind] })),
  ]
  const now = tabs.find((t) => t.tab === picked) ?? tabs[0]
  const wantOf = (tab: string): VideoWant => (tab === 'original' || tab === 'recording' || tab === 'myOriginal' ? 'original' : instrument)

  const choose = (tab: string) => {
    setPicked(tab)
    setPlaying(null)
    setHid(null)
    setChanging(null)
  }
  const store = (next: typeof saved) => set({ videos: Object.fromEntries(Object.entries(next).slice(0, LIMIT)) })
  const hide = (clip: Shown) => {
    const video: MyVideo = { id: clip.id, title: clip.title, channel: clip.channel, channelUrl: clip.channelUrl }
    store({ [hiddenKey(song, clip.id)]: video, ...saved })
    setPicked(clip.tab)
    setPlaying(null)
    setHid({ id: clip.id, kind: clip.tab })
    const next = videosOf(song, instrument, new Set([...hidden, clip.id])).some((v) => v.kind === clip.tab)
    // Sem outro para mostrar, o caminho é colar um link: já abre o campo.
    setChanging(next ? null : wantOf(clip.tab))
  }
  const unhide = (only?: string) => {
    const ids = only ? [only] : buried
    const gone = new Set(ids.map((id) => hiddenKey(song, id)))
    store(Object.fromEntries(Object.entries(saved).filter(([k]) => !gone.has(k))))
    if (hid) setPicked(hid.kind)
    setPlaying(null)
    setHid(null)
    setChanging(null)
  }
  const want = changing ?? instrument
  const keep = (video: MyVideo) => {
    const place = want === 'original' ? myOriginalKey(song) : key
    const { [place]: _, ...rest } = saved
    set({ videos: Object.fromEntries([[place, video], ...Object.entries(rest)].slice(0, LIMIT)) })
    choose(want === 'original' ? 'myOriginal' : 'mine')
  }
  const drop = (tab: string) => {
    const { [tab === 'myOriginal' ? myOriginalKey(song) : key]: _, ...rest } = saved
    set({ videos: rest })
    setPicked(null)
    setPlaying(null)
    setChanging(null)
  }

  const another = !!hid && clips.some((v) => v.kind === hid.kind)
  const missing = hid?.kind === 'original' ? 'outro original' : hid?.kind === 'recording' ? 'outra gravação' : `outro ${ON[instrument].toLowerCase()}`
  const notice = hid && (
    <p className="video-hid" role="status">
      <span>{another ? 'Escondido. Este é o próximo que temos.' : `Escondido. Não temos ${missing}: cole o link de um que você conheça.`}</span>
      <button ref={undo} className="link" onClick={() => unhide(hid.id)}>Desfazer</button>
    </p>
  )

  if (!now) {
    return (
      <section className="video video-none" aria-label="Vídeo" aria-busy={!ready}>
        <h2>Ouvir no YouTube</h2>
        {notice}
        {!hid && buried.length > 0 && <p className="video-hid"><button className="link" onClick={() => unhide()}>Mostrar o vídeo escondido</button></p>}
        <Choose key={want} song={song} want={want} onChoose={keep} />
      </section>
    )
  }
  /** O escondido não tem substituto: a tela pede um, em vez de tocar outro vídeo por baixo do aviso. */
  const empty = !!hid && !another

  return (
    <section className="video" aria-label="Vídeo" style={{ '--ground': art.ground } as React.CSSProperties}>
      <header>
        <h2>Ouvir no YouTube</h2>
        {(tabs.length > 1 || empty) && (
          <div className="segmented" role="group" aria-label="Qual vídeo">
            {tabs.map((t) => <button key={t.tab} aria-pressed={!empty && t === now} onClick={() => choose(t.tab)}>{t.label}</button>)}
          </div>
        )}
      </header>

      {notice}

      {empty ? <Choose key={want} song={song} want={want} onChoose={keep} /> : <>
      {playing === now.id
        ? <Screen key={now.id} clip={now} />
        : (
          <button className="video-frame video-front" disabled={!connected} onClick={() => setPlaying(now.id)}>
            {connected && <span className="unseen">Tocar no YouTube: </span>}
            <Art of={art} size="big" />
            <i className="video-play" aria-hidden="true"><Icon name={connected ? 'play' : 'world'} fill={connected} /></i>
            <span className="video-plate"><strong>{connected ? now.title || song.title : 'Sem internet'}</strong>{' '}<span>{connected ? now.channel || 'Escolhido por você' : 'O vídeo volta quando a conexão voltar.'}</span></span>
          </button>
        )}

      <div className="video-foot">
        <p>
          {now.lesson ? 'Aula' : 'Vídeo'}{now.channel && <> de {now.channelUrl ? <a href={now.channelUrl} target="_blank" rel="noreferrer">{now.channel}</a> : now.channel}</>}.{' '}
          <a href={watchUrl(now.id)} target="_blank" rel="noreferrer">Abrir no YouTube</a>
          {!now.mine && <button className="video-wrong" onClick={() => hide(now)}>Vídeo errado?</button>}
          {!hid && buried.length > 0 && <button className="video-wrong" onClick={() => unhide()}>Mostrar o escondido</button>}
        </p>
        <div className="actions">
          <button className="quiet" aria-expanded={changing !== null} onClick={() => setChanging(changing ? null : now.mine ? wantOf(now.tab) : instrument)}>{now.mine ? 'Trocar' : covered ? 'Usar outro vídeo' : `Achar um ${ON[instrument].toLowerCase()}`}</button>
          {now.mine && <button className="quiet" onClick={() => drop(now.tab)}>Remover</button>}
        </div>
      </div>

      {changing && <Choose key={want} song={song} want={want} onChoose={keep} focus={!hid} />}
      </>}
    </section>
  )
}

/** O player do YouTube, inteiro e sem nada por cima. Só existe depois do play. */
function Screen({ clip }: { clip: Shown }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [broken, setBroken] = useState(false)
  const app = usePlayer()
  const player = useRef(app)
  player.current = app

  const say = useCallback((message: object) => frame.current?.contentWindow?.postMessage(JSON.stringify(message), PLAYER), [])
  const command = useCallback((func: string, args: unknown[] = []) => say({ event: 'command', func, args }), [say])

  /** Um som por vez: o vídeo cala a música do app e as gravações da pessoa. */
  const hush = useCallback(() => {
    const { id, playing, toggle } = player.current
    if (id && playing) toggle(id)
    document.querySelectorAll('audio').forEach((a) => a.pause())
  }, [])
  useEffect(() => {
    hush()
    frame.current?.focus()
  }, [hush])
  // Começou outro som depois: o vídeo pausa e fica no ponto em que estava.
  useEffect(() => { if (app.playing) command('pauseVideo') }, [app.playing, command])
  useEffect(() => {
    const other = (e: Event) => e.target instanceof HTMLMediaElement && command('pauseVideo')
    document.addEventListener('play', other, true)
    return () => document.removeEventListener('play', other, true)
  }, [command])

  useEffect(() => {
    let answered = false
    // O player só conta o que acontece depois de ser chamado, e demora um instante para escutar.
    const call = setInterval(() => {
      if (answered) return clearInterval(call)
      say({ event: 'listening', id: clip.id })
      command('addEventListener', ['onError'])
      command('addEventListener', ['onStateChange'])
    }, 400)
    const hear = (e: MessageEvent) => {
      if (e.origin !== PLAYER || e.source !== frame.current?.contentWindow) return
      let said: { event?: string; info?: unknown }
      try {
        said = JSON.parse(String(e.data)) as typeof said
      } catch {
        return
      }
      if (said.event === 'onReady' || said.event === 'initialDelivery') answered = true
      if (said.event === 'onError') setBroken(true)
      if (said.event === 'onStateChange' && said.info === 1) hush()
    }
    addEventListener('message', hear)
    return () => {
      clearInterval(call)
      removeEventListener('message', hear)
    }
  }, [clip.id, say, command, hush])

  return (
    <>
      {/* O título do iframe é o que o leitor de tela anuncia: a única exceção à regra de não usar `title`. */}
      <iframe
        ref={frame} className="video-frame" src={embedUrl(clip.id, location.origin)} title={`Vídeo: ${clip.title || clip.label}`}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen
      />
      {broken && <p className="problem" role="status">O dono deste vídeo não deixa tocar fora do YouTube, ou ele saiu do ar. Abra no YouTube ou use outro vídeo.</p>}
    </>
  )
}

const WRONG = {
  link: 'Isso não parece um link do YouTube. Copie o endereço do vídeo e cole de novo.',
  gone: 'Esse vídeo não existe mais ou é privado.',
  blocked: 'O dono desse vídeo não deixa tocar fora do YouTube. Escolha outro.',
  net: 'Não consegui falar com o YouTube. Veja a internet e tente de novo.',
  limit: 'As buscas de hoje acabaram. Procure no YouTube e cole o link.',
  none: 'O YouTube não achou vídeos para esta busca.',
}

/** Colar um link ou, quando o servidor sabe procurar, escolher em uma lista. */
function Choose({ song, want, onChoose, focus = false }: { song: VideoSong; want: VideoWant; onChoose: (v: MyVideo) => void; focus?: boolean }) {
  const [link, setLink] = useState('')
  const [wrong, setWrong] = useState<keyof typeof WRONG | null>(null)
  const [busy, setBusy] = useState(false)
  const [server, setServer] = useState(false)
  const [found, setFound] = useState<FoundVideo[] | null>(null)
  const field = useRef<HTMLInputElement>(null)
  const note = useId()
  useEffect(() => { if (focus) field.current?.focus() }, [focus])
  useEffect(() => {
    let on = true
    void canSearch().then((yes) => on && setServer(yes))
    return () => { on = false }
  }, [])

  const use = async (id: string) => {
    setBusy(true)
    setWrong(null)
    const video = await describe(id).catch(() => 'net' as const)
    setBusy(false)
    if (typeof video === 'string') setWrong(video)
    else onChoose(video)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const id = videoCode(link)
    if (id) void use(id)
    else {
      setWrong('link')
      field.current?.focus()
    }
  }
  const search = async () => {
    setBusy(true)
    setWrong(null)
    const answer = await searchVideos(song, want)
    setBusy(false)
    if ('videos' in answer) {
      setFound(answer.videos)
      if (!answer.videos.length) setWrong('none')
    } else {
      setServer(false)
      setWrong(answer.problem === 'limit' ? 'limit' : 'net')
    }
  }

  return (
    <div className="video-choose">
      <div className="video-find">
        {server && <button className="quiet" disabled={busy} onClick={() => void search()}><Icon name="search" />Procurar {want === 'original' ? 'o original' : ON[want].toLowerCase()}</button>}
        {!server && <a className="quiet" href={searchUrl(song, want)} target="_blank" rel="noreferrer">Buscar no YouTube<Icon name="out" /></a>}
      </div>
      {!!found?.length && (
        <>
          <ul>
            {found.map((v) => <li key={v.id}><button disabled={busy} onClick={() => void use(v.id)}><Icon name="play" fill /><span><strong>{v.title}</strong><span>{v.channel}</span></span></button></li>)}
          </ul>
          <p className="hint">Resultados do YouTube. <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">Termos do YouTube</a> e <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">privacidade do Google</a>.</p>
        </>
      )}
      <form onSubmit={submit} noValidate>
        <label className="field">
          <span>Link do YouTube</span>
          <input ref={field} type="url" inputMode="url" autoComplete="off" placeholder="https://youtu.be/…" value={link} aria-invalid={wrong === 'link'} aria-describedby={wrong ? note : undefined}
            onChange={(e) => { setLink(e.target.value); setWrong(null) }} />
        </label>
        <button className="primary small" disabled={busy || !link.trim()}>{busy ? 'Conferindo' : 'Usar este'}</button>
      </form>
      {wrong && <p className="problem" id={note} role="alert">{WRONG[wrong]}</p>}
    </div>
  )
}
