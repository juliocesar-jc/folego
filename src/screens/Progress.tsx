import { Blank } from '../components/Blank.tsx'
import { useMemo, useState } from 'react'
import { KIND_NAME } from '../coach/blocks.ts'
import { DayNote } from '../components/DayNote.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { badges } from '../coach/badges.ts'
import { addDays, fromKey, weekStart } from '../coach/days.ts'
import { allSkills, frequentMisses, playedOn, playerLevel, PASS, songReport, trainedDays, weeks, weekStreak, type Attempt, type SkillReport } from '../coach/progress.ts'
import { Medal } from '../components/Medal.tsx'
import { Icon } from '../components/Icon.tsx'
import { LineChart, type Point } from '../components/LineChart.tsx'
import { SongCard } from '../components/SongCard.tsx'
import { CountUp } from '../components/Party.tsx'
import { Medals } from '../components/Medals.tsx'
import { drillsOf, SKILLS } from '../content/lessons.ts'
import { everySong, findSong } from '../content/songs.ts'
import { InstrumentPicker } from '../components/InstrumentPicker.tsx'
import { go } from '../router.ts'
import { useSocial } from '../social/social.tsx'
import { useAccount } from '../store/account.tsx'
import { useStore } from '../store/store.tsx'
import { WeekNote } from './AiCoach.tsx'
import { Recordings } from './SongPage.tsx'

const WEEKS = 5
const FULL = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
const NAME = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })
const MONTH = new Intl.DateTimeFormat('pt-BR', { month: 'short' })
const SKILL_STATE: Record<SkillReport['state'], string> = { new: 'Ainda não treinou', training: 'Em treino', mastered: 'Dominada', review: 'Hora de revisar' }

export function Progress() {
  const [day, setDay] = useState<string | null>(null)
  const { attempts: every, practice, notes, settings, today, instrument: { id: inst } } = useStore()
  const { info } = useAccount()
  const { unread } = useSocial()
  // Dias e minutos somam tudo; técnica e repertório são de cada instrumento.
  const attempts = useMemo(() => every.filter((a) => playedOn(a) === inst), [every, inst])
  const trained = useMemo(() => trainedDays(practice), [practice])
  const all = weeks(trained, settings.goal, settings.pauses, today, 104)
  const streak = weekStreak(all)
  const seconds = practice.reduce((n, p) => n + p.seconds, 0)
  const minutes = new Map<string, number>()
  for (const p of practice) minutes.set(p.day, (minutes.get(p.day) ?? 0) + p.seconds / 60)

  const points = useMemo<Point[]>(() => {
    const byDay = new Map<string, number[]>()
    for (const a of attempts) {
      if (a.day < addDays(today, -60) || a.partial || (a.kind !== 'drill' && a.kind !== 'song')) continue
      byDay.set(a.day, [...(byDay.get(a.day) ?? []), a.score])
    }
    return [...byDay].toSorted(([a], [b]) => a.localeCompare(b)).map(([day, s]) => ({ day, value: Math.round(s.reduce((n, v) => n + v, 0) / s.length) }))
  }, [attempts, today])

  const skills = allSkills(attempts, today, inst)
  const level = playerLevel(attempts, inst)
  const near = (s: SkillReport) => s.state !== 'new' || SKILLS[s.id].level <= Math.max(1, level)
  const misses = frequentMisses(attempts)
  const songs = everySong().map((s) => ({ s, r: songReport(s.id, attempts, inst) }))
  const known = songs.filter(({ r }) => r.learned)
  const going = songs.filter(({ r }) => !r.learned && (r.learn !== null || r.slow !== null || r.record !== null))
  const days = Array.from({ length: WEEKS * 7 }, (_, i) => addDays(weekStart(today), i - (WEEKS - 1) * 7))

  const friends = info?.ready && info.person && <button className="quiet only-narrow" onClick={() => go('amigos')}><Icon name="friends" />Amigos{unread > 0 && <><span className="news-count" aria-hidden="true">{unread > 99 ? '99+' : unread}</span><span className="unseen">, {unread} {unread === 1 ? 'mensagem nova' : 'mensagens novas'}</span></>}</button>

  if (!every.length && !practice.length) {
    return (
      <div className="progress">
      {friends}
      <Blank title="Seu progresso começa no primeiro treino">
        <p>Aqui vão aparecer os dias treinados, as músicas que você aprendeu, cada técnica e a sua precisão.</p>
        <button className="primary" onClick={() => go('')}>Ver o treino de hoje</button>
      </Blank>
      <section className="card">
        <h2>Medalhas para ganhar</h2>
        <Medals list={badges({ attempts: [], practice: [], weeks: [] })} />
      </section>
      </div>
    )
  }
  const now = all.at(-1)!
  const stamps = badges({ attempts: every, practice, weeks: all })
  const missing = stamps.filter((b) => b.have < b.need).toSorted((a, b) => b.have / b.need - a.have / a.need)
  const got = stamps.filter((b) => b.have >= b.need)
  return (
    <div className="progress">
      <header className="progress-head field-band bleed">
        <div className="podium" aria-hidden="true">{(got.length ? got.slice(-3) : missing.slice(0, 1)).map((b) => <Medal key={b.id} of={b.id} got={b.have >= b.need} />)}</div>
        <InstrumentPicker />
        <h1>Seu progresso</h1>
      <dl className="stats">
        <div className="week-stat"><dt>Esta semana</dt><dd><CountUp to={now.done} /> <small>de {settings.goal} treinos</small></dd></div>
        <div><dt>{streak === 1 ? 'Semana cumprida' : 'Semanas cumpridas em seguida'}</dt><dd><CountUp to={streak} /></dd></div>
        <div><dt>Tempo total</dt><dd>{seconds >= 3600 ? <><CountUp to={Math.floor(seconds / 3600)} /> <small>h</small> </> : null}<CountUp to={Math.floor((seconds % 3600) / 60)} /> <small>min</small></dd></div>
        <div><dt>{known.length === 1 ? 'Música aprendida' : 'Músicas aprendidas'}</dt><dd><CountUp to={known.length} /></dd></div>
      </dl>
      </header>
      {friends}
      <WeekNote />

      <section className="cabinet bleed">
        <h2>Medalhas <small>{got.length} de {stamps.length}</small></h2>
        <Medals list={[...got, ...missing]} />
      </section>

      <section className="panel days-card">
        <h2>Dias treinados</h2>
        <p className="calendar-names" aria-hidden="true">{days.slice(0, 7).map((d) => <span key={d}>{NAME.format(fromKey(d)).replace('.', '')}</span>)}</p>
        <ol className="calendar">
          {days.map((d) => {
            const m = Math.round(minutes.get(d) ?? 0)
            const noted = notes.some((n) => n.id === d && (n.text || n.feel))
            const name = `${FULL.format(fromKey(d))}: ${m ? `${m} minutos` : 'sem treino'}${noted ? ', com anotação' : ''}`
            const face = <>{(d === days[0] || d.endsWith('-01')) && <b>{MONTH.format(fromKey(d)).replace('.', '')}</b>}{fromKey(d).getDate()}</>
            const state = trained.has(d) ? 'done' : m > 0 ? 'some' : ''
            return (
              <li key={d} className={`${state} ${d === today ? 'today-mark' : ''} ${d > today ? 'future' : ''}`} style={{ '--size': `${Math.min(1, 0.52 + m / 40)}` } as React.CSSProperties}>
                {m || noted || d === today ? <button aria-label={name} onClick={() => setDay(d)}><span className={noted ? 'noted' : ''}>{face}</span></button> : <span role="img" aria-label={name}>{face}</span>}
              </li>
            )
          })}
        </ol>
        <p className="hint swatches"><span className="nowrap"><i className="swatch done" /> 5 minutos ou mais</span> <span className="nowrap"><i className="swatch some" /> menos de 5 minutos</span></p>
      </section>

      <section className="panel precision-card">
        <h2>Precisão por dia de treino</h2>
        {points.length >= 2 ? (
          <>
            <LineChart points={points} goal={PASS} name="Precisão média" />
            <details>
              <summary>Ver como tabela</summary>
              <table>
                <thead><tr><th>Dia</th><th>Precisão média</th></tr></thead>
                <tbody>{points.toReversed().map((p) => <tr key={p.day}><td>{fromKey(p.day).toLocaleDateString('pt-BR')}</td><td>{p.value}</td></tr>)}</tbody>
              </table>
            </details>
          </>
        ) : <p>O gráfico aparece a partir do segundo dia tocando{points[0] ? `. Hoje sua média foi ${points[0].value}` : ''}.</p>}
        {misses.length > 0 && (
          <p>Notas que mais pedem atenção: {misses.map((m) => m.tab.replace('-', '−')).join(', ')}.</p>
        )}
      </section>

      <section className="card">
        <h2>Técnicas</h2>
        <SkillList skills={skills.filter(near)} />
        {!skills.every(near) && (
          <details>
            <summary>Ver as {skills.filter((s) => !near(s)).length} técnicas dos próximos níveis</summary>
            <SkillList skills={skills.filter((s) => !near(s))} />
          </details>
        )}
        <p className="hint">Uma técnica é dominada com {PASS} ou mais em dois dias diferentes. Depois ela volta para revisão, cada vez mais espaçada.</p>
      </section>

      <section className="card">
        <h2>Repertório</h2>
        {known.length === 0 && <p>Uma música entra aqui com 80 ou mais no modo Tocar.</p>}
        <ul className="hung">
          {[...known, ...going].map(({ s, r }) => (
            <li key={s.id}><SongCard item={{ id: s.id, title: s.title, author: s.author, origin: s.origin, cover: () => s }} note={{ text: r.learned ? `Recorde ${r.record}` : r.slow !== null ? 'No ritmo lento' : 'Aprendendo as notas', mine: r.learned, stars: r.stars }} /></li>
          ))}
        </ul>
      </section>
      <Recordings />
      {day && <DaySheet day={day} minutes={Math.round(minutes.get(day) ?? 0)} attempts={every.filter((a) => a.day === day)} onClose={() => setDay(null)} />}
    </div>
  )
}

const attemptName = (a: Attempt) =>
  (a.kind === 'song' ? findSong(a.ref)?.title : a.kind === 'drill' ? drillsOf(playedOn(a)).find((d) => d.id === a.ref)?.title : undefined) ?? KIND_NAME[a.kind]

/** Um dia do calendário por dentro: o que foi tocado, a melhor nota de cada coisa e a anotação. */
function DaySheet({ day, minutes, attempts, onClose }: { day: string; minutes: number; attempts: Attempt[]; onClose: () => void }) {
  const best = new Map<string, number | null>()
  for (const a of attempts) best.set(attemptName(a), a.kind === 'breath' || a.kind === 'jam' ? null : Math.max(best.get(attemptName(a)) ?? 0, a.score))
  return (
    <Sheet title={FULL.format(fromKey(day)).replace(/^./, (c) => c.toUpperCase())} onClose={onClose}>
      <p>{minutes ? `${minutes} ${minutes === 1 ? 'minuto' : 'minutos'} de treino.` : 'Sem treino até agora.'}</p>
      {best.size > 0 && <ul className="day-facts">{[...best].map(([name, score]) => <li key={name}><span>{name}</span>{score !== null && <b>{score}</b>}</li>)}</ul>}
      <DayNote day={day} ask="Como foi?" open />
      <button className="primary" onClick={onClose}>Fechar</button>
    </Sheet>
  )
}

function SkillList({ skills }: { skills: SkillReport[] }) {
  return (
    <ul className="skills">
      {skills.map((s) => (
        <li key={s.id} className={s.state}>
          <span className="mode-ring" style={{ '--score': `${s.recent ?? 0}%` } as React.CSSProperties} aria-hidden="true">{s.state === 'mastered' ? <Icon name="check" /> : s.state === 'review' ? <Icon name="swap" /> : s.recent}</span>
          <span><strong>{SKILLS[s.id].name}</strong><small>{SKILL_STATE[s.state]}{s.recent !== null && `, média ${s.recent}`}</small></span>
        </li>
      ))}
    </ul>
  )
}
