import { Back } from '../components/Back.tsx'
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { aboutHealth, aboutTime, findLessons, followsUp, screenFor } from '../coach/library.ts'
import { allSkills } from '../coach/progress.ts'
import { TEXT_LIMIT, type ScreenId } from '../coach/talk.ts'
import { cancel, MEGABYTES, open, turnOff, turnOn, understand, useReader } from '../coach/understand.ts'
import { LessonArt } from '../components/BlockArt.tsx'
import { Prop, type PropName } from '../components/Prop.tsx'
import { SKILLS, type Lesson } from '../content/lessons.ts'
import type { InstrumentId } from '../music/instrument.ts'
import { go } from '../router.ts'
import { useStore } from '../store/store.tsx'
import './coach.css'

/** Uma conversa por instrumento. Mora fora desta tela: abrir a lição sugerida e voltar não apaga a resposta. */
export type Talks = Partial<Record<InstrumentId, { list: Entry[]; busy: boolean }>>

type Entry =
  | { who: 'me'; text: string }
  | { who: 'coach'; text: string; lessons?: Lesson[]; screen?: ScreenId | null; quote?: { title: string; text: string } }

const FIRST: Record<InstrumentId, string> = { gaita: 'Como faço o primeiro bend?', flauta: 'Por que a flauta apita?', escaleta: 'Como passar o polegar?' }
const ALSO: Record<InstrumentId, string> = { gaita: 'Por que minha nota sai abafada?', flauta: 'Como chegar nas notas graves?', escaleta: 'Como tocar mais forte e mais fraco?' }
const DOOR: Record<ScreenId, { name: string; prop: PropName }> = {
  'laboratorio/bend': { name: 'Medir o bend', prop: 'laboratorio' },
  'laboratorio/vibrato': { name: 'Medir o vibrato', prop: 'laboratorio' },
  'laboratorio/articulacao': { name: 'Medir a articulação', prop: 'laboratorio' },
  improvisar: { name: 'Improvisar com a banda', prop: 'improvisar' },
  leitura: { name: 'Ler à primeira vista', prop: 'read' },
  notas: { name: 'Ver notas e escalas', prop: 'notas' },
  afinador: { name: 'Abrir o afinador', prop: 'limpa' },
  metronomo: { name: 'Abrir o metrônomo', prop: 'drill' },
  montar: { name: 'Montar um treino', prop: 'drill' },
}

interface Props {
  talks: Talks
  setTalks: Dispatch<SetStateAction<Talks>>
}

const QUIET: Entry[] = []
const STOP = 'Pare de tocar por agora e descanse. Isso não se resolve com técnica. Se continuar ou voltar quando você tocar, procure um profissional de saúde.'

const WORDS: Record<InstrumentId, string> = { gaita: '“bend”, “respiração” ou “furo limpo”', flauta: '“polegar”, “notas agudas” ou “respiração”', escaleta: '“acordes”, “polegar” ou “respiração”' }

export function AskCoach({ talks, setTalks }: Props) {
  const { coach, settings, today, instrument: inst } = useStore()
  const reader = useReader()
  const [text, setText] = useState('')
  const { list: talk, busy } = talks[inst.id] ?? { list: QUIET, busy: false }
  const latest = useRef<HTMLLIElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const seen = useRef(talk.length)
  const ready = reader.is === 'on'
  // Carrega antes da primeira pergunta. Sem conseguir, a busca comum responde.
  useEffect(() => { if (ready) void open().catch(() => undefined) }, [ready])
  // A pergunta fica no alto e a resposta embaixo dela: rolar até o fim esconderia o começo do texto.
  // Quem volta da lição encontra a página onde deixou, então só uma fala nova rola.
  useEffect(() => {
    if (talk.length > seen.current) {
      latest.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
      // O botão tocado some ou se apaga. O foco vai para a pergunta, e não para o campo, que abriria o teclado do celular em cima da resposta.
      if (document.activeElement !== field.current) latest.current?.querySelector('h2')?.focus({ preventScroll: true })
    }
    seen.current = talk.length
  }, [talk.length])

  const weak = useMemo(() => allSkills(coach.attempts, today, inst.id).filter((s) => s.state === 'training' || s.state === 'review').sort((a, b) => (a.recent ?? 0) - (b.recent ?? 0))[0], [coach.attempts, today, inst.id])

  const search = async (said: string) => (await understand(inst.id, said)) ?? findLessons(inst.id, said)
  const answer = async (said: string): Promise<Entry> => {
    if (aboutHealth(said)) return { who: 'coach', text: STOP }
    if (aboutTime(said)) return { who: 'coach', text: `Quinze minutos, cinco vezes por semana, já criam ritmo: pouco e sempre rende mais que muito de uma vez. A sua meta é de ${settings.minutes} minutos, ${settings.goal} vezes por semana. Dá para mudar em Ajustes.` }
    const screen = screenFor(inst.id, said)
    if (screen === 'montar') return { who: 'coach', text: 'Diga no que quer focar e quanto tempo tem, e o app monta o treino com os exercícios do seu nível.', screen }
    const last = talk.findLast((e) => e.who === 'me')?.text ?? ''
    const own = await search(said)
    const found = own.length || !last || !followsUp(said) ? own : await search(`${last} ${said}`)
    if (!found.length) return { who: 'coach', text: 'Não achei isso nas lições. Tente com outras palavras, como ' + WORDS[inst.id] + '.', screen }
    const { lesson, card } = found[0]!
    return { who: 'coach', text: `Na lição ${lesson.title}:`, quote: card, lessons: found.map((f) => f.lesson), screen }
  }

  const send = async (words: string) => {
    const said = words.trim()
    if (!said || busy) return
    // A resposta pode chegar com a tela já fechada ou em outro instrumento: ela entra na conversa de onde partiu.
    const change = (by: (t: { list: Entry[]; busy: boolean }) => { list: Entry[]; busy: boolean }) => setTalks((all) => ({ ...all, [inst.id]: by(all[inst.id] ?? { list: [], busy: false }) }))
    change((t) => ({ list: [...t.list, { who: 'me', text: said }], busy: true }))
    setText('')
    const told = await answer(said)
    change((t) => ({ list: [...t.list, told], busy: false }))
  }

  const hint = 'O que está travando?'
  const shown = [weak ? `Como melhorar em ${SKILLS[weak.id].name.toLowerCase()}?` : FIRST[inst.id], ALSO[inst.id], 'Como treinar ritmo sem barulho?']
  const said = talk.at(-1)
  const spoken = said?.who === 'coach' ? `${said.text} ${'quote' in said && said.quote ? `${said.quote.title}. ${said.quote.text}` : ''}` : ''
  const lastAsked = talk.findLastIndex((e) => e.who === 'me')
  return (
    <main className={`page ask-page ${talk.length ? 'going' : ''}`}>
      <header className="ask-head">
        <Back />
        <h1>Pergunte ao coach</h1>
        {talk.length > 0 && !busy && <button className="link ask-new" onClick={() => setTalks((all) => ({ ...all, [inst.id]: undefined }))}>Limpar<span> conversa</span></button>}
      </header>

      {/* Sempre na página: o leitor de tela só anuncia o que muda em uma região que já existia. */}
      <p className="unseen" role="status">{busy ? 'Procurando nas lições' : spoken}</p>

      {talk.length > 0 && (
        <ol className="ask-talk">
          {talk.map((e, i) => (
            <li key={i} ref={i === lastAsked ? latest : null} className={e.who === 'me' ? 'asked' : 'told'}>
              {e.who === 'me' ? <h2 tabIndex={-1}>{e.text}</h2> : <p>{e.text}</p>}
              {'quote' in e && e.quote && <blockquote><strong>{e.quote.title}</strong><p>{e.quote.text}</p></blockquote>}
              {'lessons' in e && !!(e.lessons?.length || e.screen) && (
                <div className="ask-doors">
                  {e.lessons?.map((l) => (
                    <button key={l.id} onClick={(ev) => go(`licao/${l.id}`, ev.currentTarget)}>
                      <span className="ask-art" aria-hidden="true"><LessonArt lesson={l} inst={inst} /></span>
                      <span><strong>{l.title}</strong><small>{l.goal}</small></span>
                    </button>
                  ))}
                  {e.screen && (
                    <button onClick={(ev) => go(e.screen!, ev.currentTarget)}>
                      <span className="ask-art" aria-hidden="true"><Prop of={DOOR[e.screen].prop} size="mini" /></span>
                      <span><strong>{DOOR[e.screen].name}</strong><small>Para treinar isto agora</small></span>
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
          {busy && <li className="told waiting"><p>Procurando nas lições</p></li>}
        </ol>
      )}

      <section className="ask-box">
        {!talk.length && <div className="ask-prop" aria-hidden="true"><Prop of="lesson" /></div>}
        <form onSubmit={(e) => { e.preventDefault(); void send(text) }}>
          <textarea ref={field} aria-label={hint} placeholder={hint} value={text} maxLength={TEXT_LIMIT} rows={talk.length ? 1 : 2} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text) } }} />
          <button className="primary" disabled={busy || !text.trim()}>Enviar</button>
        </form>
        {!talk.length && <ul className="ask-ideas">{shown.map((idea) => <li key={idea}><button onClick={() => void send(idea)}>{idea}</button></li>)}</ul>}
      </section>

      {!talk.length && <Understanding />}
    </main>
  )
}

/** De onde vem a resposta, e a IA que ajuda a achar. */
export function Understanding({ titled = true }: { titled?: boolean }) {
  const reader = useReader()
  const title = useRef<HTMLHeadingElement>(null)
  if (reader.is === 'on') {
    return (
      <section className="ask-ai">
        {titled && <h2 ref={title} tabIndex={-1}>A IA está ligada neste aparelho</h2>}
        <p>Ela acha a lição pelo sentido da pergunta, mesmo sem internet. A resposta é sempre o texto da lição.</p>
        <button className="link" onClick={() => void turnOff()}>Desligar e liberar {MEGABYTES} MB</button>
      </section>
    )
  }
  return (
    <section className="ask-ai">
      {titled && <h2 ref={title} tabIndex={-1}>Fale do seu jeito</h2>}
      <p>Uma IA pequena entende “o som sai com um pano na frente” e acha a lição certa. É grátis e roda dentro do aparelho: nada do que você escreve sai daqui.</p>
      {reader.is === 'downloading' ? (
        <div className="ask-load">
          <div className="load-bar" role="progressbar" aria-label="Baixando a IA do coach" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(reader.at * 100)}><i style={{ transform: `scaleX(${reader.at})` }} /></div>
          <span className="hint">{Math.round(reader.at * MEGABYTES)} de {MEGABYTES} MB</span>
          <button className="link" onClick={cancel}>Cancelar</button>
        </div>
      ) : (
        <button className="quiet" onClick={() => void turnOn().then(() => title.current?.focus({ preventScroll: true }))}>Baixar a IA, {MEGABYTES} MB</button>
      )}
      <p className="ask-problem" role="status">{reader.is === 'off' ? reader.problem : ''}</p>
      <p className="hint">Sem ela, o coach também responde: procura nas lições pelas palavras.</p>
    </section>
  )
}
