import { allLessonsOf, drillById } from '../content/lessons.ts'
import { voicesOf, type Instrument, type Play } from '../music/instrument.ts'
import { playsOf } from '../music/plays.ts'
import { fingering } from '../music/recorder.ts'

const distinct = (plays: Play[]) => [...new Map(plays.flatMap(voicesOf).map((p) => [`${p.label} ${p.midi}`, p])).values()]

/** Em quantas lições cada nota aparece. A mais rara na trilha e mais repetida no exercício é a que dá a cara dele. */
const counts = new Map<string, Map<string, number>>()
function common(inst: Instrument) {
  let count = counts.get(inst.id)
  if (!count) {
    counts.set(inst.id, (count = new Map()))
    for (const l of allLessonsOf(inst.id)) {
      if (l.exercise.kind !== 'drill') continue
      for (const p of distinct(playsOf(inst, drillById(l.exercise.drill).notes))) count.set(p.label, (count.get(p.label) ?? 0) + 1)
    }
  }
  return count
}

/** As notas mais próprias do exercício, na ordem em que são tocadas. */
function telling(inst: Instrument, plays: Play[], most: number): Play[] {
  const all = distinct(plays), count = common(inst), heard = plays.flatMap(voicesOf)
  const weight = (p: Play) => heard.filter((h) => h.label === p.label).length / (count.get(p.label) ?? 1)
  const best = new Set([...all].sort((a, b) => weight(b) - weight(a)).slice(0, most))
  return all.filter((p) => best.has(p))
}

const WHITE = [0, 2, 4, 5, 7, 9, 11]
const BLACK: [semitone: number, x: number][] = [[1, 1], [3, 2], [6, 4], [8, 5], [10, 6]]
const HOLES = [15, 22, 29, 38, 45, 52, 59]

/** Selo da lição: a tablatura, a digitação ou as teclas que ela ensina, em miniatura. */
export function NoteSeal({ drill, inst }: { drill: string; inst: Instrument }) {
  const plays = playsOf(inst, drillById(drill).notes)
  if (inst.id === 'gaita') {
    const shown = telling(inst, plays, 2)
    return <span className={`seal tabs n${shown.length}`}>{shown.map((p) => <b key={p.label} className={p.tone}>{p.label}</b>)}</span>
  }
  if (inst.id === 'flauta') {
    const f = fingering(inst.system, telling(inst, plays, 1)[0]?.midi ?? 0) ?? []
    return (
      <svg className="seal pipe" viewBox="0 0 68 28" aria-hidden="true">
        <rect x="1" y="4" width="66" height="20" rx="10" />
        <circle cx="7.5" cy="14" r="2.6" className={f[0] ? 'shut' : ''} />
        {HOLES.map((x, i) => <circle key={x} cx={x} cy="14" r="2.9" className={f[i + 1] ? 'shut' : ''} />)}
      </svg>
    )
  }
  const lit = new Set(plays.flatMap(voicesOf).map((p) => p.midi % 12))
  return (
    <svg className="seal keys" viewBox="0 0 63 40" aria-hidden="true">
      {WHITE.map((s, i) => <rect key={s} x={i * 9 + 0.5} y="0" width="8" height="40" rx="1.6" className={lit.has(s) ? 'lit' : ''} />)}
      {BLACK.map(([s, x]) => <rect key={s} x={x * 9 - 2.8} y="0" width="5.6" height="24" rx="1.2" className={lit.has(s) ? 'black lit' : 'black'} />)}
    </svg>
  )
}
