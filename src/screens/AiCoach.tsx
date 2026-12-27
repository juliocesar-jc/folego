import { useEffect, useRef, useState } from 'react'
import { TEXT_LIMIT, type CoachProblem, type Turn } from '../../shared/coach.ts'
import { askCoach, blocksOf, factsOf, melodyNotes, tuneOf, workoutOptions } from '../coach/ai.ts'
import { weekStart } from '../coach/days.ts'
import { describeBlock, type Block, type Plan } from '../coach/plan.ts'
import { Icon } from '../components/Icon.tsx'
import type { Tune } from '../import/tune.ts'
import { Preview } from '../library/Preview.tsx'
import { back, go } from '../router.ts'
import { useAccount } from '../store/account.tsx'
import { useStore } from '../store/store.tsx'
import { clock } from './Today.tsx'
import { planOf } from './Workout.tsx'

type Wish = 'question' | 'workout' | 'melody'
type Entry =
  | { who: 'me'; text: string }
  | { who: 'coach'; text: string; answer?: boolean }
  | { who: 'coach'; text: string; name: string; blocks: Block[] }
  | { who: 'coach'; text: string; tune: Tune }

const WISHES: Record<Wish, { name: string; hint: string; ideas: string[] }> = {
  question: { name: 'Tirar dúvida', hint: 'O que você quer entender?', ideas: ['Por que minha nota sai abafada?', 'Como treinar ritmo sem barulho?', 'O que eu treino para mudar de nível?'] },
  workout: { name: 'Montar treino', hint: 'Como quer treinar?', ideas: ['Quero relaxar hoje', 'Só tenho 5 minutos', 'Quero caprichar no que mais erro'] },
  melody: { name: 'Criar melodia', hint: 'O que a melodia deve treinar?', ideas: ['Notas longas e calmas', 'Trocar de nota sem esbarrar na vizinha', 'Um ritmo mais animado'] },
}
const PROBLEM: Record<CoachProblem, string> = {
  limit: 'O limite de gasto deste mês acabou. Volto no dia 1º. O resto do app continua igual.',
  declined: 'Não posso ajudar com este pedido. Tente perguntar de outro jeito.',
  busy: 'Não consegui responder agora. Tente de novo em alguns instantes.',
  off: 'O coach com IA não está disponível nesta conta.',
}

interface Props {
  onStart: (p: Plan) => void
  onEdit: (from: { name: string; blocks: Block[] }) => void
}

export function AiCoach({ onStart, onEdit }: Props) {
  const { coach, settings, set, instrument: inst, saveSong, saveWorkout } = useStore()
  const { info, refresh } = useAccount()
  const [wish, setWish] = useState<Wish>('question')
  const [text, setText] = useState('')
  const [talk, setTalk] = useState<Entry[]>([])
  const [busy, setBusy] = useState(false)
  const [tune, setTune] = useState<Tune | null>(null)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => void (talk.length && end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })), [talk, busy])

  const available = info?.ready ? info.ai : null
  const header = (
    <header className="page-head">
      <button className="round" aria-label="Voltar" onClick={back}><Icon name="back" /></button>
      <div><h1>Coach com IA</h1>{available && settings.ai && <p className="hint">{money(available.spent)} de {money(available.cap)} neste mês</p>}</div>
    </header>
  )

  if (!available) {
    return (
      <main className="page chat">{header}
        <section className="card">
          <h2>Ainda não está ligado</h2>
          <p>O coach com IA precisa da conta e de uma chave que quem cuida do app configura no servidor. Sem ele, as lições, os treinos e as correções funcionam normalmente.</p>
          <button className="quiet" onClick={() => go('ajustes')}>Ir para Ajustes</button>
        </section>
      </main>
    )
  }
  if (!settings.ai) {
    return (
      <main className="page chat">{header}
        <section className="card">
          <h2>Quer ligar o coach com IA?</h2>
          <p>Ele tira dúvidas, comenta a sua semana, monta treinos e cria melodias. As lições e a avaliação das notas continuam sem IA.</p>
          <ul className="facts">
            <li>Cada pedido envia à Anthropic o que você escrever e um resumo do progresso: nível, técnicas, erros frequentes e músicas do catálogo.</li>
            <li>Áudio, nome, e-mail e músicas que você adicionou não vão. Evite escrever dados pessoais no pedido.</li>
            <li>A Anthropic guarda os pedidos por 30 dias.</li>
            <li>O gasto para em {money(available.cap)} por mês.</li>
          </ul>
          <p className="hint">A IA pode errar. Se sentir dor ou tontura ao tocar, pare e procure um profissional de saúde.</p>
          <div className="actions"><button className="primary" onClick={() => set({ ai: true })}>Ligar</button><button className="quiet" onClick={back}>Agora não</button></div>
        </section>
      </main>
    )
  }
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

  const send = async (words: string) => {
    const said = words.trim()
    if (!said || busy) return
    const add = (e: Entry) => setTalk((t) => [...t, e])
    add({ who: 'me', text: said })
    setText('')
    setBusy(true)
    const facts = factsOf(coach, settings)
    const notes = melodyNotes(coach, settings)
    const answer = await askCoach(
      wish === 'question' ? { kind: wish, text: said, facts, before: turnsOf(talk) }
        : wish === 'workout' ? { kind: wish, text: said, facts, options: workoutOptions(coach) }
          : { kind: wish, text: said, facts, notes },
    )
    if ('text' in answer) add({ who: 'coach', text: answer.text, answer: true })
    else if ('workout' in answer) {
      const blocks = blocksOf(answer.workout, inst)
      if (blocks.length) add({ who: 'coach', text: answer.workout.why, name: answer.workout.name.slice(0, 60), blocks })
      else add({ who: 'coach', text: 'O treino que montei tinha exercícios que não existem aqui. Peça de novo, de outro jeito.' })
    } else if ('melody' in answer) {
      const made = tuneOf(answer.melody, notes)
      add(made ? { who: 'coach', text: answer.melody.why, tune: made } : { who: 'coach', text: 'A melodia que criei não cabia no que você já toca. Peça de novo.' })
    } else add({ who: 'coach', text: PROBLEM[answer.problem] })
    setBusy(false)
    void refresh()
  }

  const { hint, ideas } = WISHES[wish]
  return (
    <main className="page chat">
      {header}
      <WeekNote />
      <ol className="talk" aria-live="polite">
        {talk.map((e, i) => (
          <li key={i} className={e.who === 'me' ? 'me' : ''}>
            {e.text}
            {'blocks' in e && (
              <>
                <strong className="talk-title">{e.name}</strong>
                <ul>{e.blocks.map((b, n) => <li key={n}>{describeBlock(b).title}, {clock(b.seconds)}</li>)}</ul>
                <div className="actions">
                  <button className="primary" onClick={() => onStart(planOf(e.name, e.blocks))}>Começar</button>
                  <button className="quiet" onClick={() => onEdit({ name: e.name, blocks: e.blocks })}>Ajustar</button>
                  <button className="quiet" onClick={() => { saveWorkout({ id: crypto.randomUUID(), name: e.name, instrument: inst.id, blocks: e.blocks }); go('') }}>Guardar</button>
                </div>
              </>
            )}
            {'tune' in e && <div className="actions"><button className="primary" onClick={() => setTune(e.tune)}>Ver “{e.tune.title}”</button></div>}
          </li>
        ))}
        {busy && <li>Pensando. Pode levar até um minuto.</li>}
      </ol>
      <div className="chips" role="group" aria-label="O que você quer">
        {(Object.keys(WISHES) as Wish[]).map((w) => <button key={w} className="chip-button" aria-pressed={w === wish} onClick={() => setWish(w)}>{WISHES[w].name}</button>)}
      </div>
      {!talk.length && <div className="tiles">{ideas.map((idea) => <button key={idea} className="option" onClick={() => void send(idea)}><strong>{idea}</strong></button>)}</div>}
      <form className="ask-form" onSubmit={(e) => { e.preventDefault(); void send(text) }}>
        <textarea aria-label={hint} placeholder={hint} value={text} maxLength={TEXT_LIMIT} rows={2} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text) } }} />
        <button className="primary" disabled={busy || !text.trim()}>Enviar</button>
      </form>
      <button className="link" onClick={() => set({ ai: false })}>Desligar o coach com IA</button>
      <div ref={end} />
    </main>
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
  const { info, refresh } = useAccount()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const week = weekStart(today)
  if (!settings.ai || !info?.ready || !info.ai || !attempts.length) return null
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
