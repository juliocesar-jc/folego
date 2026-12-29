import { Back } from '../components/Back.tsx'
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { TEXT_LIMIT, type CoachProblem, type ScreenId, type Turn } from '../../shared/coach.ts'
import { askCoach, blocksOf, factsOf, lessonsFor, melodyNotes, tuneOf, workoutOptions } from '../coach/ai.ts'
import { weekStart } from '../coach/days.ts'
import { aboutHealth, aboutTime, findLessons, followsUp, screenFor } from '../coach/library.ts'
import { describeBlock, type Block, type Plan } from '../coach/plan.ts'
import { allSkills } from '../coach/progress.ts'
import { LessonArt } from '../components/BlockArt.tsx'
import { Prop, type PropName } from '../components/Prop.tsx'
import { lessonById, SKILLS, type Lesson } from '../content/lessons.ts'
import type { Tune } from '../import/tune.ts'
import { Preview } from '../library/Preview.tsx'
import type { InstrumentId } from '../music/instrument.ts'
import { go } from '../router.ts'
import { useAccount } from '../store/account.tsx'
import { useStore } from '../store/store.tsx'
import { clock } from './Today.tsx'
import { planOf } from './Workout.tsx'
import './coach.css'

/** Uma conversa por instrumento. Mora fora desta tela: abrir a lição sugerida e voltar não apaga a resposta. */
export type Talks = Partial<Record<InstrumentId, { list: Entry[]; busy: boolean }>>

type Wish = 'question' | 'workout' | 'melody'
type Entry =
  | { who: 'me'; text: string }
  | { who: 'coach'; text: string; answer?: boolean; lessons?: Lesson[]; screen?: ScreenId | null; quote?: { title: string; text: string } }
  | { who: 'coach'; text: string; name: string; blocks: Block[] }
  | { who: 'coach'; text: string; tune: Tune }

const WISHES: Record<Wish, { name: string; hint: string; ideas: string[] }> = {
  question: { name: 'Tirar dúvida', hint: 'O que está travando?', ideas: [] },
  workout: { name: 'Montar treino', hint: 'Como você quer treinar?', ideas: ['Quero relaxar hoje', 'Só tenho 5 minutos', 'Quero caprichar no que mais erro'] },
  melody: { name: 'Criar melodia', hint: 'O que a melodia deve treinar?', ideas: ['Notas longas e calmas', 'Trocar de nota sem esbarrar na vizinha', 'Um ritmo mais animado'] },
}
const FIRST: Record<InstrumentId, string> = { gaita: 'Como faço o primeiro bend?', flauta: 'Por que a flauta apita?', escaleta: 'Como passar o polegar?' }
const ALSO: Record<InstrumentId, string> = { gaita: 'Por que minha nota sai abafada?', flauta: 'Como chegar nas notas graves?', escaleta: 'Como tocar mais forte e mais fraco?' }
const PROBLEM: Record<CoachProblem, string> = {
  limit: 'O limite de gasto deste mês acabou. Volto no dia 1º. O resto do app continua igual.',
  declined: 'Não posso ajudar com este pedido. Tente perguntar de outro jeito.',
  busy: 'Não consegui responder agora. Tente de novo em alguns instantes.',
  off: 'O coach com IA não está disponível nesta conta.',
}
const DOOR: Record<ScreenId, { name: string; prop: PropName }> = {
  'laboratorio/bend': { name: 'Medir o bend', prop: 'laboratorio' },
  'laboratorio/vibrato': { name: 'Medir o vibrato', prop: 'laboratorio' },
  'laboratorio/articulacao': { name: 'Medir a articulação', prop: 'laboratorio' },
  improvisar: { name: 'Improvisar com a banda', prop: 'improvisar' },
  leitura: { name: 'Ler à primeira vista', prop: 'read' },
  notas: { name: 'Ver notas e escalas', prop: 'notas' },
  afinador: { name: 'Abrir o afinador', prop: 'limpa' },
  metronomo: { name: 'Abrir o metrônomo', prop: 'drill' },
}

interface Props {
  onStart: (p: Plan) => void
  onEdit: (from: { name: string; blocks: Block[] }) => void
  talks: Talks
  setTalks: Dispatch<SetStateAction<Talks>>
}

const QUIET: Entry[] = []
const STOP = 'Pare de tocar por agora e descanse. Isso não se resolve com técnica. Se continuar ou voltar quando você tocar, procure um profissional de saúde.'

const WORDS: Record<InstrumentId, string> = { gaita: '“bend”, “respiração” ou “furo limpo”', flauta: '“polegar”, “notas agudas” ou “respiração”', escaleta: '“acordes”, “polegar” ou “respiração”' }

export function AiCoach({ onStart, onEdit, talks, setTalks }: Props) {
  const { coach, settings, today, instrument: inst, saveSong, saveWorkout } = useStore()
  const { ai, refresh } = useAccount()
  const [wanted, setWish] = useState<Wish>('question')
  const [text, setText] = useState('')
  const { list: talk, busy } = talks[inst.id] ?? { list: QUIET, busy: false }
  const [tune, setTune] = useState<Tune | null>(null)
  const latest = useRef<HTMLLIElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const seen = useRef(talk.length)
  /** Sem a IA, as dúvidas continuam: a resposta sai direto das lições. */
  const on = !!ai && settings.ai
  const wish = on ? wanted : 'question'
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

  if (tune) {
    return (
      <main className="page">
        <Preview
          tune={tune} origin="Criada pelo coach com IA"
          onSave={(s) => { saveSong(s); go(`musica/${s.id}`) }}
          onEdit={(s) => { saveSong(s); go(`adicionar/editor/${s.id}`) }}
          onCancel={() => setTune(null)}
        />
      </main>
    )
  }

  const fromLessons = (said: string): Entry => {
    if (aboutHealth(said)) return { who: 'coach', text: STOP }
    if (aboutTime(said)) return { who: 'coach', text: `Quinze minutos, cinco vezes por semana, já criam ritmo: pouco e sempre rende mais que muito de uma vez. A sua meta é de ${settings.minutes} minutos, ${settings.goal} vezes por semana. Dá para mudar em Ajustes.` }
    const last = talk.findLast((e) => e.who === 'me')?.text ?? ''
    const own = findLessons(inst.id, said)
    const found = own.length || !followsUp(said) ? own : findLessons(inst.id, `${last} ${said}`)
    if (!found.length) return { who: 'coach', text: 'Não achei isso nas lições. Tente com outras palavras, como ' + WORDS[inst.id] + '.', screen: screenFor(inst.id, said) }
    const { lesson, card } = found[0]!
    return { who: 'coach', text: `Na lição ${lesson.title}:`, quote: card, lessons: found.map((f) => f.lesson), screen: screenFor(inst.id, said) }
  }

  const send = async (words: string) => {
    const said = words.trim()
    if (!said || busy) return
    // A resposta pode chegar com a tela já fechada ou em outro instrumento: ela entra na conversa de onde partiu.
    const change = (by: (t: { list: Entry[]; busy: boolean }) => { list: Entry[]; busy: boolean }) => setTalks((all) => ({ ...all, [inst.id]: by(all[inst.id] ?? { list: [], busy: false }) }))
    const add = (e: Entry) => change((t) => ({ ...t, list: [...t.list, e] }))
    const setBusy = (now: boolean) => change((t) => ({ ...t, busy: now }))
    add({ who: 'me', text: said })
    setText('')
    if (!on) return add(fromLessons(said))
    setBusy(true)
    const facts = factsOf(coach, settings)
    const notes = melodyNotes(coach, settings)
    const before = turnsOf(talk)
    const answer = await askCoach(
      wish === 'question' ? { kind: wish, text: said, facts, before, lessons: lessonsFor(inst.id, said, before.at(-1)?.me) }
        : wish === 'workout' ? { kind: wish, text: said, facts, options: workoutOptions(coach) }
          : { kind: wish, text: said, facts, notes },
    )
    if ('text' in answer) {
      const lesson = answer.lesson ? lessonById(answer.lesson) : undefined
      add({ who: 'coach', text: answer.text, answer: true, lessons: lesson ? [lesson] : [], screen: answer.screen && answer.screen in DOOR ? answer.screen : null })
    } else if ('workout' in answer) {
      const blocks = blocksOf(answer.workout, inst)
      if (blocks.length) add({ who: 'coach', text: answer.workout.why, name: answer.workout.name.slice(0, 60), blocks })
      else add({ who: 'coach', text: 'O treino que montei tinha exercícios que não existem aqui. Peça de novo, de outro jeito.' })
    } else if ('melody' in answer) {
      const made = tuneOf(answer.melody, notes)
      add(made ? { who: 'coach', text: answer.melody.why, tune: made } : { who: 'coach', text: 'A melodia que criei não cabia no que você já toca. Peça de novo.' })
    } else {
      // Sem resposta da IA, a dúvida não fica no vazio.
      const local = wish === 'question' ? fromLessons(said) : null
      if (local && aboutHealth(said)) add(local)
      else add(local && 'quote' in local && local.quote ? { ...local, text: `${PROBLEM[answer.problem]} Enquanto isso, na lição ${local.lessons![0]!.title}:` } : { who: 'coach', text: PROBLEM[answer.problem] })
    }
    setBusy(false)
    void refresh()
  }

  const { hint, ideas } = WISHES[wish]
  const shown = wish === 'question' ? [weak ? `Como melhorar em ${SKILLS[weak.id].name.toLowerCase()}?` : FIRST[inst.id], ALSO[inst.id], 'Como treinar ritmo sem barulho?'] : ideas
  const said = talk.at(-1)
  const spoken = said?.who === 'coach' ? `${said.text} ${'quote' in said && said.quote ? `${said.quote.title}. ${said.quote.text}` : ''}` : ''
  const lastAsked = talk.findLastIndex((e) => e.who === 'me')
  return (
    <main className={`page ask-page ${talk.length ? 'going' : ''}`}>
      <header className="ask-head">
        <Back />
        <h1>Pergunte ao coach</h1>
        {on && <p className="hint">{money(ai.spent)} de {money(ai.cap)} neste mês</p>}
        {talk.length > 0 && !busy && <button className="link ask-new" onClick={() => setTalks((all) => ({ ...all, [inst.id]: undefined }))}>Limpar<span> conversa</span></button>}
      </header>

      {/* Sempre na página: o leitor de tela só anuncia o que muda em uma região que já existia. */}
      <p className="unseen" role="status">{busy ? 'Pensando' : spoken}</p>

      {talk.length > 0 && (
        <ol className="ask-talk">
          {talk.map((e, i) => (
            <li key={i} ref={i === lastAsked ? latest : null} className={e.who === 'me' ? 'asked' : 'told'}>
              {e.who === 'me' ? <h2 tabIndex={-1}>{e.text}</h2> : <p>{e.text}</p>}
              {'quote' in e && e.quote && <blockquote><strong>{e.quote.title}</strong><p>{e.quote.text}</p></blockquote>}
              {'blocks' in e && (
                <>
                  <h3>{e.name}</h3>
                  <ol className="ask-blocks">{e.blocks.map((b, n) => <li key={n}><span>{describeBlock(b).title}</span><b>{clock(b.seconds)}</b></li>)}</ol>
                  <div className="actions">
                    <button className="primary" onClick={() => onStart(planOf(e.name, e.blocks))}>Começar</button>
                    <button className="quiet" onClick={() => onEdit({ name: e.name, blocks: e.blocks })}>Ajustar</button>
                    <button className="quiet" onClick={() => { saveWorkout({ id: crypto.randomUUID(), name: e.name, instrument: inst.id, blocks: e.blocks }); go('') }}>Guardar</button>
                  </div>
                </>
              )}
              {'tune' in e && <div className="actions"><button className="primary" onClick={() => setTune(e.tune)}>Ver “{e.tune.title}”</button></div>}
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
          {busy && <li className="told waiting"><p>Pensando. Pode levar até um minuto.</p></li>}
        </ol>
      )}

      <section className="ask-box">
        {!talk.length && <div className="ask-prop" aria-hidden="true"><Prop of="lesson" /></div>}
        {on && (
          <div className="segmented" role="group" aria-label="O que você quer">
            {(Object.keys(WISHES) as Wish[]).map((w) => <button key={w} aria-pressed={w === wish} onClick={() => setWish(w)}>{WISHES[w].name}</button>)}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); void send(text) }}>
          <textarea ref={field} aria-label={hint} placeholder={hint} value={text} maxLength={TEXT_LIMIT} rows={talk.length ? 1 : 2} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text) } }} />
          <button className="primary" disabled={busy || !text.trim()}>Enviar</button>
        </form>
        {!talk.length && <ul className="ask-ideas">{shown.map((idea) => <li key={idea}><button onClick={() => void send(idea)}>{idea}</button></li>)}</ul>}
      </section>

      {!talk.length && <WeekNote />}
      {!talk.length && <Terms on={on} ai={ai} />}
    </main>
  )
}

/** De onde vem a resposta, e o que muda ao ligar a IA. */
function Terms({ on, ai }: { on: boolean; ai: { cap: number } | null }) {
  const { set } = useStore()
  if (on) return <button className="link ask-off" onClick={() => set({ ai: false })}>Desligar o coach com IA</button>
  if (!ai) {
    return (
      <p className="hint ask-foot">As respostas saem das lições do app, sem internet e sem IA. Quem cuida do app pode ligar uma IA para conversar sobre o seu caso.</p>
    )
  }
  return (
    <section className="ask-terms">
      <h2>Quer ligar o coach com IA?</h2>
      <p>Hoje, as respostas saem direto das lições. Com a IA, o coach conversa sobre o seu caso, comenta a semana, monta treinos e cria melodias. A avaliação das notas continua sem IA.</p>
      <ul className="facts">
        <li>Cada pedido envia à Anthropic o que você escrever e um resumo do progresso: nível, técnicas, dias treinados, meta e minutos por dia, medidas do Laboratório, da leitura e de Improvisar, erros frequentes e músicas do catálogo.</li>
        <li>Áudio, nome, e-mail, diário e músicas que você adicionou não vão. Evite escrever dados pessoais no pedido.</li>
        <li>A Anthropic guarda os pedidos por 30 dias.</li>
        <li>O gasto para em {money(ai.cap)} por mês.</li>
      </ul>
      <p className="hint">A IA pode errar. Se sentir dor ou tontura ao tocar, pare e procure um profissional de saúde.</p>
      <button className="primary" onClick={() => set({ ai: true })}>Ligar</button>
    </section>
  )
}

const money = (usd: number) => `US$ ${usd.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** Últimas perguntas respondidas, para o coach entender “e na gaita em Sol?”. */
function turnsOf(talk: Entry[]): Turn[] {
  return talk.flatMap((e, i) => {
    const asked = talk[i - 1]
    return 'answer' in e && e.answer && asked?.who === 'me' ? [{ me: asked.text, coach: e.text.slice(0, 4000) }] : []
  }).slice(-3)
}

/** Um comentário por semana, só quando a pessoa pede: cada um tem custo. */
export function WeekNote() {
  const { coach, settings, set, today, attempts } = useStore()
  const { ai, refresh } = useAccount()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const week = weekStart(today)
  if (!settings.ai || !ai || !attempts.length) return null
  const note = settings.weekNote?.week === week ? settings.weekNote.text : null
  const write = async () => {
    setBusy(true)
    setProblem('')
    const answer = await askCoach({ kind: 'week', facts: factsOf(coach, settings) })
    if ('text' in answer) set({ weekNote: { week, text: answer.text } })
    else setProblem(PROBLEM['problem' in answer ? answer.problem : 'busy'])
    setBusy(false)
    void refresh()
  }
  return (
    <section className="card tint week-note">
      <h2>Comentário da semana</h2>
      {note ? <p>{note}</p> : <p>Posso olhar os seus treinos e dizer o que vejo.</p>}
      {!note && <button className="quiet" disabled={busy} onClick={() => void write()}>{busy ? 'Escrevendo' : 'Pedir o comentário'}</button>}
      {problem && <p role="alert">{problem}</p>}
    </section>
  )
}
