import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { isBlock } from '../coach/blocks.ts'
import { addDays, dayKey, daysBetween, fromKey, weekDays, weekStart } from '../coach/days.ts'
import type { Note } from '../store/db.ts'
import {
  CLOSING, dailyPlan, describeBlock, dueLesson, focusPlan, goalOf, silentPlan, swapBlock, TEMPLATES, type Block, type Plan, whyOf,
} from '../coach/plan.ts'
import { picks, type Source } from '../coach/picks.ts'
import { DAY_SECONDS, songReport, trainedDays, weeks } from '../coach/progress.ts'
import { distance, knownSkills } from '../coach/reach.ts'
import { Showcase } from '../components/Showcase.tsx'
import { Prop, type PropName } from '../components/Prop.tsx'
import { BlockArt, LessonArt, Timeline } from '../components/BlockArt.tsx'
import { Enter } from '../components/Enter.tsx'
import { Icon } from '../components/Icon.tsx'
import { InstrumentPicker } from '../components/InstrumentPicker.tsx'
import { Rail } from '../components/Rail.tsx'
import { SongCard } from '../components/SongCard.tsx'
import { SongCover } from '../components/SongCover.tsx'
import { Tip } from '../components/Tip.tsx'
import { SKILLS, skillsOf, type SkillId } from '../content/lessons.ts'
import { everySong, songById } from '../content/songs.ts'
import { artOf } from '../library/artwork.ts'
import { readyItems } from '../library/items.ts'
import { Listen } from '../player.tsx'
import { readUnfinished, saveUnfinished } from '../practice/unfinished.ts'
import { MODE_NAME } from '../practice/task.ts'
import { go } from '../router.ts'
import { teamWeek } from '../social/milestones.ts'
import { useSocial } from '../social/social.tsx'
import { useAccount } from '../store/account.tsx'
import { useStore } from '../store/store.tsx'
import { InstallCard } from '../components/Install.tsx'
import { useInviting } from '../install.ts'
import { planOf } from './Workout.tsx'
import './tools.css'

const MINUTES = [5, 10, 15, 20, 30, 45]
const DAY = new Intl.DateTimeFormat('pt-BR', { weekday: 'narrow' })
const DAY_LONG = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' })
const half = (seconds: number) => (Math.round(seconds / 30) / 2).toLocaleString('pt-BR')
export const clock = (seconds: number) => `${half(seconds)} min`

interface Props {
  /** null continua o treino que parou no meio. */
  onStart: (p: Plan | null) => void
  /** Abre o editor já com estes blocos. */
  onEdit: (from: { id?: string; name: string; blocks: Block[] }) => void
}

/** O recado que a pessoa deixou no treino anterior. Depois de duas semanas ele já não diz nada sobre hoje. */
function lastNote(notes: Note[], today: string) {
  const last = notes.filter((n) => n.text && n.id < today && n.id >= addDays(today, -14)).toSorted((a, b) => a.id.localeCompare(b.id)).at(-1)
  if (!last) return null
  const days = daysBetween(last.id, today)
  return { text: last.text, when: days === 1 ? 'Ontem' : days < 7 ? DAY_LONG.format(fromKey(last.id)).replace(/^./, (c) => c.toUpperCase()) : `Há ${days} dias` }
}

/** O que se abre a qualquer hora, fora do treino montado. */
const DOORS: { to: string; prop: PropName; name: string; text: string }[] = [
  { to: 'coach', prop: 'lesson', name: 'Pergunte ao coach', text: 'Tire uma dúvida e vá direto à lição que resolve' },
  { to: 'improvisar', prop: 'improvisar', name: 'Improvisar', text: 'Uma banda toca e as notas que combinam acendem' },
  { to: 'leitura', prop: 'read', name: 'À primeira vista', text: 'Uma melodia nova a cada vez, no seu nível' },
  { to: 'laboratorio', prop: 'laboratorio', name: 'Laboratório do som', text: 'Vibrato, articulação e bend medidos ao vivo' },
  { to: 'notas', prop: 'notas', name: 'Notas e escalas', text: 'Todas as notas do instrumento, com som e para imprimir' },
  { to: 'afinador', prop: 'limpa', name: 'Afinador', text: 'Veja se a nota está no lugar e treine a nota longa' },
  { to: 'metronomo', prop: 'drill', name: 'Metrônomo', text: 'De 30 a 240, com acento e subdivisão' },
]

export function Today({ onStart, onEdit }: Props) {
  const { notes, coach, settings, set, practice, today, instrument, workouts } = useStore()
  const inst = instrument.id
  const { social, unread } = useSocial()
  const { info } = useAccount()
  const inviting = useInviting()
  const late = new Date().getHours() >= settings.quietAfter
  const [kept] = useState(() => picks.get(inst + today))
  const [source, setSource] = useState<Source>(kept?.source ?? { kind: late ? 'silent' : 'daily' })
  const [minutes, setMinutes] = useState(kept?.minutes ?? settings.minutes)
  /** O tempo foi escolhido pela pessoa, e não veio de um treino pronto. */
  const [own, setOwn] = useState(kept?.own ?? false)
  const [swaps, setSwaps] = useState<Record<number, Block>>(kept?.swaps ?? {})
  const [auto] = useState(late ? 'silent' : 'daily')
  // Só o que a pessoa escolheu fica: sem escolha, valem sempre a duração e o horário de Ajustes.
  const chosen = own || source.kind !== auto || Object.keys(swaps).length > 0
  useEffect(() => {
    if (chosen) picks.set(inst + today, { source, minutes, swaps, own })
    else picks.delete(inst + today)
  }, [inst, today, source, minutes, swaps, own, chosen])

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
    if (left) saveUnfinished(null)
    setLeft(null)
    setSource(s)
    if (m !== minutes) setOwn(false)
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
  const [headline, detail] = report.learned ? ['Ela já é sua', `Seu recorde é ${report.record}. Dá para subir mais, ou escolher a próxima meta.`]
    : report.record !== null ? ['Falta pouco', `Seu recorde é ${report.record}. Com 80, ela entra no seu repertório.`]
      : report.slow !== null ? ['Agora, no andamento', 'Você já toca devagar. Falta a velocidade normal.']
        : report.learn !== null ? ['Agora, o ritmo', 'As notas estão saindo. O próximo passo é tocar com o metrônomo.']
          : ['Primeiro, as notas', 'No modo Aprender, a tablatura espera cada nota sua.']
  const team = social && teamWeek([{ week: weekStart(today), days: week.done, goal: settings.goal }, ...social.friends], weekStart(today))
  const reminder = lastNote(notes, today)
  const paused = settings.pauses.some((p) => p.from <= today && p.to >= today)
  const total = plan.blocks.slice(past).reduce((n, b) => n + b.seconds, CLOSING)

  const { lesson, theme } = dueLesson(coach)
  const last = plan.blocks.findLast((b) => b.kind === 'song')
  // O nome da música convida mais do que "treino do dia". Os outros treinos já têm nome próprio.
  const daily = source.kind === 'daily' && last?.kind === 'song'
  const near = useMemo(() => {
    const known = knownSkills(coach.attempts)
    return readyItems(instrument).filter((i) => !i.lost && i.id !== goal.id && distance(i.needs, known) === 'near').slice(0, 14)
  }, [coach.attempts, instrument, goal.id])
  const room = artOf(goal)
  const title = daily ? songById(last.ref).title : plan.title
  /** A música da meta já abre a tela: embaixo, ela mostra o caminho, sem se apresentar de novo. */
  const known = daily && last.ref === goal.id
  const due = lesson && !plan.blocks.some((b) => b.kind === 'lesson' && b.ref === lesson.id) ? lesson : null

  return (
    <div className="today">
      <section className="plan">
        <div className="opening bleed">
          <Showcase of={inst} view="hero" />
          <div className="today-inst"><InstrumentPicker /></div>
          <header>
            <p>{left ? `Você parou no bloco ${past + 1} de ${plan.blocks.length}.` : doneToday ? `O treino de hoje já valeu${week.met ? ' e a meta da semana está cumprida' : ''}. O que vier agora é bônus.` : late && source.kind === 'silent' ? 'Já é tarde, então sugiro treinar sem barulho.' : greeting()}</p>
            <h1 className={title.length > 18 ? 'long' : ''}>{daily && <small>Hoje tem </small>}{title}</h1>
            <p className="why">{whyOf(plan)}</p>
            {reminder && !left && !doneToday && <p className="last-note">{reminder.when}, você anotou: <q>{reminder.text}</q></p>}
          </header>
          <div className="opening-go">
            <button className="primary start" onClick={() => onStart(left ? null : plan)}><Icon name="play" fill />{left ? 'Continuar, faltam' : 'Começar,'} {Math.max(1, Math.round(total / 60))} min</button>
            {left ? <button className="quiet" onClick={() => choose({ kind: late ? 'silent' : 'daily' })}>Começar outro</button> : <div className="segmented" role="group" aria-label="Duração">
              {MINUTES.map((m) => (
                <button key={m} aria-pressed={m === minutes} aria-label={`${m} min`} onClick={() => { setMinutes(m); setOwn(true); setSwaps({}) }}>{m}</button>
              ))}
            </div>}
          </div>
        </div>
        <ol className="setlist">
          {plan.blocks.map((b, i) => {
            const { label, title: name } = describeBlock(b)
            return (
              <li key={i} className={i < past ? 'past' : ''}>
                <BlockArt block={b} inst={instrument} />
                <span className="block-time">{half(b.seconds)}<small>min</small></span>
                <span className="block-name"><strong>{name}</strong><small>{label}<i className="block-min">, {clock(b.seconds)}</i></small></span>
                {left ? <span className="block-state">{i < past ? <><Icon name="check" /><span className="unseen">Feito</span></> : i === past && 'Agora'}</span> : <Tip text="Trocar por outro">
                  <button className="round" aria-label={`Trocar ${name}`} onClick={() => setSwaps({ ...swaps, [i]: swapBlock(b, coach) })}><Icon name="swap" /></button>
                </Tip>}
              </li>
            )
          })}
        </ol>
        {!left && <div className="links">
          {own && minutes !== settings.minutes && <button className="link" onClick={() => set({ minutes })}>Usar {minutes} min todo dia</button>}
          <button className="link" onClick={() => onEdit({ name: '', blocks: plan.blocks })}>Personalizar</button>
          {source.kind !== 'daily' && <button className="link" onClick={() => choose({ kind: 'daily' })}>Voltar ao treino do dia</button>}
        </div>}
      </section>

      <div className="side">
        <section className="week">
          <h2>{week.done} de {settings.goal} treinos na semana</h2>
          <ol className="days">
            {weekDays(today).map((d) => (
              <li key={d} className={`${trained.has(d) ? 'done' : ''} ${d === today ? 'today-mark' : ''}`}>
                <i role="img" aria-label={`${DAY_LONG.format(fromKey(d))}: ${trained.has(d) ? 'treinou' : 'sem treino'}`} />
                <span aria-hidden="true">{DAY.format(fromKey(d))}</span>
              </li>
            ))}
          </ol>
          <p className="hint">
            {paused ? 'Pausa ativa: esta semana não conta como perdida.' : `Cada dia vale a partir de ${DAY_SECONDS / 60} minutos. Perder um dia não zera nada.`}
          </p>
        </section>

        {due && (
          <section className="next-lesson">
            <div className="next-art" aria-hidden="true"><LessonArt lesson={due} inst={instrument} /></div>
            <div>
              <p className="hint">{theme ? `Próxima em ${theme.name}` : 'Próxima na trilha'}</p>
              <h2>{due.title}</h2>
              <p>{due.goal}</p>
              <button className="quiet" onClick={() => go(`licao/${due.id}`)}>Abrir a lição</button>
            </div>
          </section>
        )}
      </div>

      <section className="goal bleed" style={{ '--ground': room.ground } as React.CSSProperties}>
        <div className="record-art"><i className="vinyl" aria-hidden="true" /><SongCover song={goal} size="big" /><Listen id={goal.id} title={goal.title} /></div>
        <div className="goal-text">
          <p>{known ? `O caminho até tocar ${goal.title}` : 'Música da meta'}</p>
          <h2>{known ? headline : goal.title}</h2>
          <ol className="goal-steps">{(['learn', 'slow', 'play'] as const).map((mode, i) => {
            const best = [report.learn, report.slow, report.record][i] ?? null
            return <li key={mode}><span className="mode-ring" style={{ '--score': `${best ?? 0}%` } as React.CSSProperties} aria-hidden="true">{best ?? i + 1}</span>{MODE_NAME[mode]}<span className="unseen">{best === null ? ', falta' : `, melhor nota ${best}`}</span></li>
          })}</ol>
          <p>{detail}</p>
          <div className="actions">
            <button className="primary" onClick={(e) => go(`musica/${goal.id}/ver`, e.currentTarget)}><Icon name="play" fill />Ver tocando</button>
            {report.learned && <button className="quiet" onClick={(e) => go(`musica/${goal.id}/recital`, e.currentTarget)}>Fazer o recital</button>}
            <button className="quiet" onClick={(e) => go(`musica/${goal.id}`, e.currentTarget)}>Abrir a música</button>
          </div>
        </div>
      </section>

      {near.length > 0 && (
        <section className="near">
          <div className="shelf-head"><h2>Você já consegue tocar</h2><a className="link" href="#/musicas">Ver todas</a></div>
          <Rail label="Você já consegue tocar">{near.map((i) => <li key={i.id}><SongCard item={i} note={{ text: '', mine: false, stars: songReport(i.id, coach.attempts, inst).stars }} /></li>)}</Rail>
        </section>
      )}

      {(social?.profile && team || trained.size > 0 && (!settings.reminder.on || inviting)) && <div className="notices">
        {trained.size > 0 && <InstallCard />}
        {social?.profile && team && (
          <section className="card tint friends-card">
            <h2>{social.friends.length ? 'A semana da turma' : 'Treinar com amigos'}</h2>
            <p>{social.friends.length ? `${team.done} de ${team.goal} treinos, somando todo mundo.` : 'Mande o seu link para alguém que também toca.'}</p>
            {unread > 0 && <p><strong>{unread === 1 ? 'Uma mensagem nova' : `${unread} mensagens novas`} de {social.friends.filter((f) => f.unread > 0).map((f) => f.nick).slice(0, 3).join(', ')}.</strong></p>}
            {social.asks.length > 0 && <p><strong>{social.asks.length === 1 ? `${social.asks[0]!.nick} pediu a sua amizade.` : `${social.asks.length} pedidos de amizade.`}</strong></p>}
            <button className="quiet" onClick={() => go('amigos')}><Icon name="friends" />Ver amigos</button>
          </section>
        )}
        {!settings.reminder.on && trained.size > 0 && (
          <section className="card tint with-prop">
            <Prop of="lembrete" size="full" />
            <h2>Quer um lembrete?</h2>
            <p>Posso avisar nos dias de treino, às {settings.reminder.time}.</p>
            <button className="quiet" onClick={() => go('ajustes')}>Configurar</button>
          </section>
        )}
      </div>}

      {info?.ready && !info.person && (
        <section className="card tint today-enter">
          <h2>Leve o seu progresso com você</h2>
          <p>Entre para continuar no celular, no tablet e no computador, e para tocar com amigos.</p>
          <Enter />
        </section>
      )}

      {info?.ready && info.person?.agreed === false && (
        <section className="card tint today-enter">
          <h2>Falta aceitar os textos</h2>
          <p>Para a conta funcionar, aceite Privacidade e Termos de uso. Até lá, os treinos novos ficam só neste aparelho.</p>
          <button className="quiet" onClick={() => go('ajustes')}>Ver e aceitar</button>
        </section>
      )}

      <section className="tools">
        <h2>Tocar e explorar</h2>
        {DOORS.map(({ to, prop, name, text }) => (
          <button key={to} className="tool-door" onClick={(e) => go(to, e.currentTarget)}><Prop of={prop} size="full" /><span><strong>{name}</strong><span>{text}</span></span></button>
        ))}
      </section>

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
            <button key={t.id} className="routine" onClick={() => choose({ kind: 'template', id: t.id }, t.minutes)}>
              <Prop of={t.id as PropName} size="full" /><strong>{t.name}</strong><span>{t.text}</span><b>{t.minutes} min</b>
            </button>
          ))}
          <button className="routine" onClick={() => onEdit({ name: '', blocks: [] })}><Prop of="novo" size="full" /><strong>Montar do zero</strong><span>Escolha as peças e a ordem</span></button>
        </div>
        <label className="field">
          <span>Escolher um foco</span>
          <select
            value=""
            onChange={(e) => {
              const [kind, id] = e.target.value.split(':') as [string, string]
              if (id) choose({ kind: 'focus', focus: kind === 'skill' ? { skill: id as SkillId } : { song: id } }, source.kind === 'template' ? settings.minutes : minutes)
            }}
          >
            <option value="">O que você quer melhorar?</option>
            <optgroup label="Técnica">{skillsOf(inst).map((id) => <option key={id} value={`skill:${id}`}>{SKILLS[id].name}</option>)}</optgroup>
            <optgroup label="Música">{everySong().map((s) => <option key={s.id} value={`song:${s.id}`}>{s.title}</option>)}</optgroup>
          </select>
        </label>
      </section>
    </div>
  )
}

function greeting(): string {
  const h = new Date().getHours()
  const day = DAY_LONG.format(fromKey(dayKey(new Date())))
  return `${h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}! Hoje é ${day}.`
}
