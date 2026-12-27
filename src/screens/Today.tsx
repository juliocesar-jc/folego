import { useLayoutEffect, useMemo, useState } from 'react'
import { isBlock } from '../coach/blocks.ts'
import { dayKey, fromKey, weekDays, weekStart } from '../coach/days.ts'
import {
  CLOSING, dailyPlan, describeBlock, focusPlan, goalOf, silentPlan, swapBlock, TEMPLATES, type Block, type Focus, type Plan,
} from '../coach/plan.ts'
import { DAY_SECONDS, songReport, trainedDays, weeks } from '../coach/progress.ts'
import { Star, Sticker } from '../components/Breath.tsx'
import { BlockArt, Timeline } from '../components/BlockArt.tsx'
import { Icon, Stars } from '../components/Icon.tsx'
import { InstrumentPicker } from '../components/InstrumentPicker.tsx'
import { SongCover } from '../components/SongCover.tsx'
import { Tip } from '../components/Tip.tsx'
import { SKILLS, skillsOf, type SkillId } from '../content/lessons.ts'
import { everySong, songById } from '../content/songs.ts'
import { INSTRUMENTS } from '../music/instrument.ts'
import { Listen } from '../player.tsx'
import { readUnfinished } from '../practice/unfinished.ts'
import { go } from '../router.ts'
import { teamWeek } from '../social/milestones.ts'
import { useSocial } from '../social/social.tsx'
import { useAccount } from '../store/account.tsx'
import { useStore } from '../store/store.tsx'
import { planOf } from './Workout.tsx'

const MINUTES = [5, 10, 15, 20, 30, 45]
const DAY = new Intl.DateTimeFormat('pt-BR', { weekday: 'narrow' })
const DAY_LONG = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' })
const half = (seconds: number) => (Math.round(seconds / 30) / 2).toLocaleString('pt-BR')
export const clock = (seconds: number) => `${half(seconds)} min`

type Source = { kind: 'daily' } | { kind: 'silent' } | { kind: 'template'; id: string } | { kind: 'focus'; focus: Focus }

interface Props {
  /** null continua o treino que parou no meio. */
  onStart: (p: Plan | null) => void
  /** Abre o editor já com estes blocos. */
  onEdit: (from: { id?: string; name: string; blocks: Block[] }) => void
}

export function Today({ onStart, onEdit }: Props) {
  const { coach, settings, set, practice, today, instrument: { id: inst }, workouts } = useStore()
  const { info } = useAccount()
  const { social } = useSocial()
  const late = new Date().getHours() >= settings.quietAfter
  const [source, setSource] = useState<Source>({ kind: late ? 'silent' : 'daily' })
  const [minutes, setMinutes] = useState(settings.minutes)
  const [swaps, setSwaps] = useState<Record<number, Block>>({})

  const base = useMemo(() => {
    switch (source.kind) {
      case 'daily': return dailyPlan(coach, minutes)
      case 'silent': return silentPlan(coach, minutes)
      case 'template': return TEMPLATES.find((t) => t.id === source.id)!.build(coach, minutes)
      case 'focus': return focusPlan(coach, source.focus, minutes)
    }
  }, [coach, source, minutes])
  const [left, setLeft] = useState(() => readUnfinished(today, inst))
  // A aba fica montada durante o treino: ao voltar, confere de novo se ficou algo pela metade.
  useLayoutEffect(() => setLeft(readUnfinished(today, inst)), [today, inst])
  const plan = left?.plan ?? { ...base, blocks: base.blocks.map((b, i) => swaps[i] ?? b) }
  const past = left?.index ?? 0

  const choose = (s: Source, m = settings.minutes) => {
    setLeft(null)
    setSource(s)
    setMinutes(m)
    setSwaps({})
    scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Um bloco pode citar uma música apagada ou uma lição de outra versão do app.
  const mine = workouts.filter((w) => w.instrument === inst).map((w) => ({ ...w, blocks: w.blocks.filter((b) => isBlock(b, inst)) })).filter((w) => w.blocks.length)
  const trained = useMemo(() => trainedDays(practice), [practice])
  const week = weeks(trained, settings.goal, settings.pauses, today, 1)[0]!
  const doneToday = trained.has(today)
  const goal = songById(goalOf(coach))
  const report = songReport(goal.id, coach.attempts, inst)
  const team = social && teamWeek([{ week: weekStart(today), days: week.done, goal: settings.goal }, ...social.friends], weekStart(today))
  const paused = settings.pauses.some((p) => p.from <= today && p.to >= today)
  const total = plan.blocks.slice(past).reduce((n, b) => n + b.seconds, CLOSING)

  return (
    <div className="today">
      <section className="plan">
        <div className="hero field-band bleed">
          <div className="today-inst"><InstrumentPicker /></div>
          <Star of={inst} />
          {week.met && <Sticker big="Meta" small="da semana cumprida" />}
          <header>
            <p>{left ? `Você parou no bloco ${past + 1} de ${plan.blocks.length}.` : doneToday ? 'O treino de hoje já valeu. O que vier agora é bônus.' : late && source.kind === 'silent' ? 'Já é tarde, então sugiro treinar sem barulho.' : greeting()}</p>
            <h1>{plan.title}</h1>
            <p className="why">{plan.why}</p>
          </header>
          <button className="primary start" onClick={() => onStart(left ? null : plan)}><Icon name="play" fill />{left ? 'Continuar, faltam' : 'Começar,'} {Math.max(1, Math.round(total / 60))} min</button>
          {left ? <button className="quiet" onClick={() => choose({ kind: late ? 'silent' : 'daily' })}>Começar outro</button> : <div className="segmented" role="group" aria-label="Duração">
            {MINUTES.map((m) => (
              <button key={m} aria-pressed={m === minutes} aria-label={`${m} min`} onClick={() => { setMinutes(m); setSwaps({}) }}>{m}</button>
            ))}
            <span aria-hidden="true">min</span>
          </div>}
        </div>
        <div className="list">
        <ol className="blocks">
          {plan.blocks.map((b, i) => {
            const { label, title } = describeBlock(b)
            return (
              <li key={i} className={i < past ? 'past' : ''}>
                <span className="block-time">{half(b.seconds)}<small>min</small></span>
                <BlockArt block={b} />
                <span className="block-name"><strong>{title}</strong><small>{label}</small></span>
                {left ? <span className="block-state">{i < past ? <><Icon name="check" /><span className="unseen">Feito</span></> : i === past && 'Agora'}</span> : <Tip text="Trocar por outro">
                  <button className="round" aria-label={`Trocar ${title}`} onClick={() => setSwaps({ ...swaps, [i]: swapBlock(b, coach) })}><Icon name="swap" /></button>
                </Tip>}
              </li>
            )
          })}
        </ol>
        {!left && <div className="links">
          <button className="link" onClick={() => onEdit({ name: '', blocks: plan.blocks })}>Personalizar</button>
          {source.kind !== 'daily' && <button className="link" onClick={() => choose({ kind: 'daily' })}>Voltar ao treino do dia</button>}
        </div>}
        </div>
      </section>

      <div className="side">
        <section className="card week">
          <h2>{week.done} de {settings.goal} treinos na semana</h2>
          <ol className="days">
            {weekDays(today).map((d) => (
              <li key={d} className={`${trained.has(d) ? 'done' : ''} ${d === today ? 'today-mark' : ''}`}>
                <span aria-hidden="true">{DAY.format(fromKey(d))}</span>
                <i role="img" aria-label={`${DAY_LONG.format(fromKey(d))}: ${trained.has(d) ? 'treinou' : 'sem treino'}`}>{trained.has(d) && <Icon name="check" />}</i>
              </li>
            ))}
          </ol>
          <p className="hint">
            {paused ? 'Pausa ativa: esta semana não conta como perdida.' : `Cada dia vale a partir de ${DAY_SECONDS / 60} minutos. Perder um dia não zera nada.`}
          </p>
        </section>

        <section className="card goal">
          <div className="record-art"><SongCover song={goal} wide /><Listen id={goal.id} title={goal.title} /></div>
          <div className="goal-text">
            <p className="hint">Música da meta{inst === 'gaita' ? '' : `, ${INSTRUMENTS[inst].name.toLowerCase()}`}</p>
            <h2>{goal.title}</h2>
            <Stars count={report.stars} />
            <p>{report.record !== null ? `Seu recorde é ${report.record}. Com 80, ela entra no seu repertório.` : report.slow !== null ? 'Você já toca devagar. Falta o andamento normal.' : report.learn !== null ? 'As notas estão saindo. O próximo passo é o ritmo.' : 'Comece pelo modo Aprender, que espera por você.'}</p>
            <div className="actions">
              <button className="quiet" onClick={() => go(`musica/${goal.id}/ver`)}><Icon name="play" fill />Ver tocando</button>
              <button className="quiet" onClick={() => go(`musica/${goal.id}`)}>Abrir a música</button>
            </div>
          </div>
        </section>

        {social?.profile && team && (
          <section className="card friends-card">
            <h2>{social.friends.length ? 'A semana da turma' : 'Treinar com amigos'}</h2>
            <p>{social.friends.length ? `${team.done} de ${team.goal} treinos, somando todo mundo.` : 'Mande o seu link para alguém que também toca.'}</p>
            {social.asks.length > 0 && <p><strong>{social.asks.length === 1 ? `${social.asks[0]!.nick} pediu a sua amizade.` : `${social.asks.length} pedidos de amizade.`}</strong></p>}
            <button className="quiet" onClick={() => go('amigos')}><Icon name="friends" />Ver amigos</button>
          </section>
        )}

        {info?.ready && info.ai && (
          <section className="card tint">
            <h2>Coach com IA</h2>
            <p>{settings.ai ? 'Tire uma dúvida, peça um treino ou uma melodia nova.' : 'Tira dúvidas e cria treinos e melodias. Está desligado.'}</p>
            <button className="quiet" onClick={() => go('coach')}>{settings.ai ? 'Conversar' : 'Conhecer'}</button>
          </section>
        )}

        {!settings.reminder.on && trained.size > 0 && (
          <section className="card tint">
            <h2>Quer um lembrete?</h2>
            <p>Posso avisar nos dias de treino, às {settings.reminder.time}.</p>
            <button className="quiet" onClick={() => go('ajustes')}>Configurar</button>
          </section>
        )}
      </div>

      <section className="more">
        {mine.length > 0 && (
          <>
            <h2>Meus treinos</h2>
            <ul className="mine">
              {mine.map((w) => (
                <li key={w.id}>
                  <button className="mine-go" onClick={() => onStart(planOf(w.name, w.blocks))}>
                    <i className="mine-play" aria-hidden="true"><Icon name="play" fill /></i>
                    <strong>{w.name}</strong>{' '}
                    <span>{w.blocks.length} {w.blocks.length === 1 ? 'bloco' : 'blocos'}, {clock(w.blocks.reduce((n, b) => n + b.seconds, 0))}</span>
                    <Timeline blocks={w.blocks} />
                  </button>
                  <button className="quiet" aria-label={`Editar ${w.name}`} onClick={() => onEdit(w)}>Editar</button>
                </li>
              ))}
            </ul>
          </>
        )}
        <h2>Outros treinos</h2>
        <div className="workouts">
          {TEMPLATES.map((t) => (
            <button key={t.id} className={`poster w-${t.id}`} onClick={() => choose({ kind: 'template', id: t.id }, t.minutes)}>
              <WorkoutArt of={t.id} /><strong>{t.name}</strong><span>{t.text}</span><b>{t.minutes} min</b>
            </button>
          ))}
          <button className="poster w-novo" onClick={() => onEdit({ name: '', blocks: [] })}><WorkoutArt of="novo" /><strong>Montar do zero</strong><span>Do seu jeito</span></button>
        </div>
        <label className="field">
          <span>Escolher um foco</span>
          <select
            value=""
            onChange={(e) => {
              const [kind, id] = e.target.value.split(':') as [string, string]
              if (id) choose({ kind: 'focus', focus: kind === 'skill' ? { skill: id as SkillId } : { song: id } }, minutes)
            }}
          >
            <option value="">O que você quer melhorar?</option>
            <optgroup label="Técnica">{skillsOf(inst).map((id) => <option key={id} value={`skill:${id}`}>{SKILLS[id].name}</option>)}</optgroup>
            <optgroup label="Música">{everySong().map((s) => <option key={s.id} value={`song:${s.id}`}>{s.title}</option>)}</optgroup>
          </select>
        </label>
        <button className="link" onClick={() => set({ minutes })} hidden={minutes === settings.minutes || source.kind === 'template'}>
          Usar {minutes} min como padrão
        </button>
      </section>
    </div>
  )
}

/** Carimbo de cada treino pronto, nas mesmas duas tintas das coleções. */
function WorkoutArt({ of }: { of: string }) {
  const times = (n: number, f: (i: number) => React.ReactNode) => Array.from({ length: n }, (_, i) => f(i))
  return (
    <svg className="style-art" viewBox="0 0 120 120" aria-hidden="true">
      {of === 'aquecer' && times(4, (i) => <circle key={i} cx="60" cy="60" r={54 - i * 14} fill={i % 2 ? 'var(--c)' : 'var(--b)'} />)}
      {of === 'limpa' && <><path d="M60 4C88 44 100 60 100 78a40 40 0 0 1-80 0C20 60 32 44 60 4Z" fill="var(--b)" /><path d="M40 80a20 20 0 0 0 20 20" stroke="var(--c)" strokeWidth="9" fill="none" strokeLinecap="round" /></>}
      {of === 'musica' && <><circle cx="60" cy="60" r="54" fill="var(--b)" /><circle cx="60" cy="60" r="21" fill="var(--c)" /><circle cx="60" cy="60" r="6" fill="var(--a)" /></>}
      {of === 'silencio' && <path d="M78 8a54 54 0 1 0 34 74A46 46 0 0 1 78 8Z" fill="var(--b)" />}
      {of === 'novo' && times(3, (i) => <rect key={i} x={12 + i * 14} y={16 + i * 32} width="72" height="24" rx="5" fill={i === 1 ? 'var(--c)' : 'var(--b)'} />)}
    </svg>
  )
}

function greeting(): string {
  const h = new Date().getHours()
  const day = DAY_LONG.format(fromKey(dayKey(new Date())))
  return `${h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}! Hoje é ${day}.`
}
