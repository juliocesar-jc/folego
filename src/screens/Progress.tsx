import { useMemo } from 'react'
import { addDays, fromKey, weekStart } from '../coach/days.ts'
import { allSkills, frequentMisses, playedOn, playerLevel, PASS, songReport, trainedDays, weeks, weekStreak, type SkillReport } from '../coach/progress.ts'
import { Icon, Stars } from '../components/Icon.tsx'
import { LineChart, type Point } from '../components/LineChart.tsx'
import { Ring } from '../components/Ring.tsx'
import { SongCover } from '../components/SongCover.tsx'
import { SKILLS } from '../content/lessons.ts'
import { allSongs } from '../content/songs.ts'
import { InstrumentPicker } from '../components/InstrumentPicker.tsx'
import { go } from '../router.ts'
import { useAccount } from '../store/account.tsx'
import { useStore } from '../store/store.tsx'
import { WeekNote } from './AiCoach.tsx'
import { Recordings } from './SongPage.tsx'

const WEEKS = 5
const FULL = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
const SKILL_STATE: Record<SkillReport['state'], string> = { new: 'Ainda não treinou', training: 'Em treino', mastered: 'Dominada', review: 'Hora de revisar' }

export function Progress() {
  const { attempts: every, practice, settings, today, instrument: { id: inst } } = useStore()
  const { info } = useAccount()
  // Dias e minutos somam tudo; técnica e repertório são de cada instrumento.
  const attempts = useMemo(() => every.filter((a) => playedOn(a) === inst), [every, inst])
  const trained = useMemo(() => trainedDays(practice), [practice])
  const all = weeks(trained, settings.goal, settings.pauses, today, 26)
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
  const songs = allSongs().map((s) => ({ s, r: songReport(s.id, attempts, inst) }))
  const known = songs.filter(({ r }) => r.learned)
  const going = songs.filter(({ r }) => !r.learned && (r.learn !== null || r.slow !== null || r.record !== null))
  const days = Array.from({ length: WEEKS * 7 }, (_, i) => addDays(weekStart(today), i - (WEEKS - 1) * 7))

  if (!every.length && !practice.length) {
    return (
      <div className="empty">
        <h1>Seu progresso começa no primeiro treino</h1>
        <p>Aqui vão aparecer os dias treinados, as músicas que você aprendeu, cada técnica e a sua precisão.</p>
        <button className="primary" onClick={() => go('')}>Ver o treino de hoje</button>
      </div>
    )
  }
  const now = all.at(-1)!
  return (
    <div className="progress">
      <header className="page-head"><h1>Seu progresso</h1><InstrumentPicker /></header>
      {info?.ready && info.person && <button className="quiet only-narrow" onClick={() => go('amigos')}><Icon name="friends" />Amigos</button>}
      <WeekNote />
      <dl className="stats velvet">
        <div className="week-stat"><dt>Esta semana</dt><dd><Ring value={now.done / settings.goal} />{now.done} <small>de {settings.goal} treinos</small></dd></div>
        <div><dt>Semanas cumpridas em seguida</dt><dd>{streak}</dd></div>
        <div><dt>Tempo total</dt><dd>{seconds >= 3600 ? <>{Math.floor(seconds / 3600)} <small>h</small> </> : null}{Math.floor((seconds % 3600) / 60)} <small>min</small></dd></div>
        <div><dt>Músicas aprendidas</dt><dd>{known.length}</dd></div>
      </dl>

      <section className="card days-card">
        <h2>Dias treinados</h2>
        <ol className="calendar">
          {days.map((d) => {
            const m = Math.round(minutes.get(d) ?? 0)
            const state = trained.has(d) ? 'done' : m > 0 ? 'some' : ''
            return (
              <li key={d} className={`${state} ${d === today ? 'today-mark' : ''} ${d > today ? 'future' : ''}`}>
                <span role="img" aria-label={`${FULL.format(fromKey(d))}: ${m ? `${m} minutos` : 'sem treino'}`}>{fromKey(d).getDate()}</span>
              </li>
            )
          })}
        </ol>
        <p className="hint"><span className="nowrap"><i className="swatch done" /> 5 minutos ou mais</span> <span className="nowrap"><i className="swatch some" /> menos de 5 minutos</span></p>
      </section>

      <section className="card precision-card">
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
        <ul className="song-list">
          {[...known, ...going].map(({ s, r }) => (
            <li key={s.id}>
              <button className="song" onClick={() => go(`musica/${s.id}`)}>
                <SongCover song={s} />
                <span><strong>{s.title}</strong><span>{r.learned ? `Recorde ${r.record}` : r.slow !== null ? 'No ritmo lento' : 'Aprendendo as notas'}</span></span>
                <Stars count={r.stars} />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <Recordings />
    </div>
  )
}

function SkillList({ skills }: { skills: SkillReport[] }) {
  return (
    <ul className="skills">
      {skills.map((s) => (
        <li key={s.id} className={s.state}>
          <span className="lesson-mark">{s.state === 'mastered' ? <Icon name="check" /> : s.state === 'review' ? <Icon name="swap" /> : null}</span>
          <span><strong>{SKILLS[s.id].name}</strong><small>{SKILL_STATE[s.state]}{s.recent !== null && `, média ${s.recent}`}</small></span>
        </li>
      ))}
    </ul>
  )
}
