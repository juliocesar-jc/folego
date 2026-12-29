import { Back } from '../components/Back.tsx'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { cue } from '../audio/cues.ts'
import type { Microphone } from '../audio/microphone.ts'
import { playNotes, type Player } from '../audio/synth.ts'
import { Icon } from '../components/Icon.tsx'
import { Notation } from '../components/Notation.tsx'
import { Party } from '../components/Party.tsx'
import { Sheet } from '../components/Sheet.tsx'
import type { Instrument } from '../music/instrument.ts'
import { Choices, type Choice } from '../practice/Choices.tsx'
import { MicGate } from '../practice/mic.tsx'
import { useWakeLock } from '../practice/wakelock.ts'
import { climb, GOOD, parseReading, type Look, type Pace, type Reading } from '../reading/level.ts'
import type { Mark } from '../reading/marks.ts'
import { BPM, compose, daily, READING_LEVELS, type Phrase, type ReadingLevel } from '../reading/phrase.ts'
import { InTime, Untimed, type Read } from '../reading/PlayPhrase.tsx'
import { readAloud, wallAbc } from '../reading/score.ts'
import { TabWall } from '../reading/TabWall.tsx'
import { joinReading } from '../store/merge.ts'
import { usePracticeClock, useStore } from '../store/store.tsx'
import '../reading/reading.css'

const chance = () => Math.floor(Math.random() * 2 ** 32)

const LEVELS: Record<ReadingLevel, string> = {
  1: 'Notas vizinhas, com a mão no lugar.',
  2: 'Saltos de terça e compasso de três.',
  3: 'Colcheias, saltos de quinta e tons novos.',
  4: 'Notas pontuadas, pausas e tons menores.',
  5: 'Semicolcheias, síncopes e saltos de oitava.',
}
const HARP_LEVELS: Record<ReadingLevel, string> = {
  ...LEVELS,
  1: 'Notas vizinhas, do furo 4 ao 6.',
  2: 'Saltos de terça e compasso de três, até o furo 7.',
  3: 'Colcheias e saltos de quinta, até o furo 8.',
  4: 'Notas pontuadas, pausas e a segunda posição.',
}
const LOOKS: Record<Look, string> = { tab: 'Furos', pauta: 'Pauta', ambos: 'Os dois' }

export function SightReading() {
  return <MicGate>{(mic) => <Room mic={mic} />}</MicGate>
}

function Room({ mic }: { mic: Microphone }) {
  useWakeLock()
  const { instrument: inst, settings, set, today } = useStore()
  const [saved, setSaved] = useState(() => parseReading(settings.reading))
  const kept = useRef(saved)
  useEffect(() => {
    if (kept.current !== saved) set({ reading: joinReading(settings.reading, (kept.current = saved)) })
  }, [saved, settings.reading, set])
  const standing = saved.levels[inst.id] ?? { level: 1 as ReadingLevel, run: 0 }
  const day = saved.day.date === today ? saved.day.of : {}

  const [turn, setTurn] = useState(() => ({ phrase: compose(inst, standing.level, chance()), daily: false, fresh: true, n: 0 }))
  const [phase, setPhase] = useState<'look' | 'play' | 'end'>('look')
  const [at, setAt] = useState<number | null>(null)
  const [read, setRead] = useState<(Read & { moved: -1 | 0 | 1 }) | null>(null)
  const [sheet, setSheet] = useState(false)
  const { phrase } = turn
  usePracticeClock(false, phase === 'play')

  const player = useRef<Player | null>(null)
  const [playing, setPlaying] = useState(false)
  const hush = useCallback(() => {
    player.current?.stop()
    player.current = null
    mic.mute(0)
  }, [mic])
  useEffect(() => hush, [hush])

  const show = (next: Phrase, isDaily: boolean) => {
    hush()
    setTurn({ phrase: next, daily: isDaily, fresh: true, n: turn.n + 1 })
    setRead(null)
    setAt(null)
    setPhase('look')
  }
  const another = (level = standing.level) => show(compose(inst, level, chance(), phrase.id), false)
  const start = () => {
    hush()
    setRead(null)
    setAt(null)
    setTurn((t) => ({ ...t, n: t.n + 1 }))
    setPhase('play')
  }
  const openDaily = () => {
    const level = day[inst.id]?.level ?? standing.level
    setSaved({ ...saved, day: { date: today, of: { ...day, [inst.id]: { score: null, ...day[inst.id], level } } } })
    show(daily(inst, level, today), true)
  }
  const pickLevel = (level: ReadingLevel) => {
    setSaved({ ...saved, levels: { ...saved.levels, [inst.id]: { level, run: 0 } } })
    if (level !== standing.level) another(level)
  }

  const finish = (r: Read) => {
    // Só a primeira leitura mexe no nível: na segunda, já não é à primeira vista.
    const next = turn.fresh && phrase.level === standing.level ? climb(standing, r.score) : standing
    const moved = Math.sign(next.level - standing.level) as -1 | 0 | 1
    const today1 = turn.daily ? { date: today, of: { ...day, [inst.id]: { level: phrase.level, score: Math.max(r.score, day[inst.id]?.score ?? 0) } } } : saved.day
    setSaved({ ...saved, levels: { ...saved.levels, [inst.id]: next }, day: today1 })
    setTurn({ ...turn, fresh: false })
    setRead({ ...r, moved })
    setAt(null)
    setPhase('end')
    if (moved > 0) void cue('estrela')
    else if (r.score >= GOOD) void cue('feito')
  }

  const listen = () => {
    if (player.current) return hush()
    const beat = 60 / BPM[phrase.level]
    player.current = playNotes(mic.context, phrase.notes.map((n) => ({ midi: n.midi, from: n.start * beat, seconds: n.beats * beat })), (i) => {
      setAt(i < 0 ? null : i)
      if (i < 0) {
        player.current = null
        setPlaying(false)
      }
    })
    setPlaying(true)
    // Sem fone, o alto-falante entraria no microfone e escolheria um botão sozinho.
    if (!settings.headphones) mic.mute(player.current.length + 350)
  }

  const look = inst.id === 'gaita' ? saved.look : 'pauta'
  return (
    <main className="play reading-room" data-phase={phase} data-look={look}>
      <header className="bar">
        <Back />
        <h1 className="chip">{turn.daily ? 'Frase do dia' : 'À primeira vista'}</h1>
        <span className="grow" />
        {phase === 'play'
          ? <button className="quiet" onClick={() => { setAt(null); setPhase('look') }}>Parar</button>
          : <>
            {!turn.daily && <button className="quiet read-daily" onClick={openDaily}><Icon name={day[inst.id]?.score != null ? 'check' : 'star'} /><span>Frase do dia</span>{day[inst.id]?.score != null && <span className="unseen">, feita hoje</span>}</button>}
            <div className="segmented" role="group" aria-label="Como tocar">
              {(['livre', 'tempo'] as Pace[]).map((p) => <button key={p} aria-pressed={saved.pace === p} onClick={() => setSaved({ ...saved, pace: p })}>{p === 'livre' ? 'Sem pressa' : 'No tempo'}</button>)}
            </div>
            <button className="quiet" onClick={() => setSheet(true)}>Nível {standing.level}</button>
          </>}
      </header>
      {read && read.moved > 0 && <Party pieces={40} />}
      <Wall phrase={phrase} inst={inst} look={look} at={at} marks={read?.marks} />
      <footer className="read-foot">
        {phase === 'look' && !sheet && <Choices key={turn.n} mic={mic} inst={inst} options={[{ label: 'Tocar', act: start }, { label: 'Outra frase', act: () => another() }]} />}
        {phase === 'play' && (saved.pace === 'livre'
          ? <Untimed key={turn.n} mic={mic} inst={inst} phrase={phrase} onAt={setAt} onDone={finish} />
          : <InTime key={turn.n} mic={mic} inst={inst} phrase={phrase} onAt={setAt} onDone={finish} lag={settings.lag} onLag={(lag) => set({ lag })} />)}
        {phase === 'end' && read && (
          <>
            <Verdicts read={read} timed={saved.pace === 'tempo'} level={standing.level} daily={turn.daily} />
            {!sheet && <Choices key={turn.n} mic={mic} inst={inst} options={endings({ next: () => another(), again: start, listen, playing })} />}
          </>
        )}
      </footer>
      {sheet && <Options inst={inst} saved={saved} level={standing.level} onLook={(l) => setSaved({ ...saved, look: l })} onLevel={pickLevel} onClose={() => setSheet(false)} />}
    </main>
  )
}

const endings = ({ next, again, listen, playing }: { next: () => void; again: () => void; listen: () => void; playing: boolean }): Choice[] => [
  { label: 'Próxima frase', act: next },
  { label: 'De novo', act: again },
  { label: playing ? 'Parar' : 'Ouvir como era', act: listen },
]

function Wall({ phrase, inst, look, at, marks }: { phrase: Phrase; inst: Instrument; look: Look; at: number | null; marks?: Mark[] | undefined }) {
  const wall = useRef<HTMLElement>(null)
  const shape = useShape(wall)
  const label = useMemo(() => readAloud(phrase), [phrase])
  // A pauta é desenhada na proporção da parede, sem espremer as notas: assim ela enche a tela em pé, deitada ou no computador.
  // Em pé, uma frase cheia de notas ganha um compasso por linha: a altura sobra, a largura não.
  const crowdOf = (bars: number) => Math.max(...Array.from({ length: 4 / bars }, (_, l) => phrase.notes.filter((n) => Math.floor(n.start / (bars * phrase.beatsPerBar)) === l).length))
  const perLine = shape < 1.4 && crowdOf(2) > (look === 'ambos' ? 7 : 11) ? 1 : 2
  const crowd = crowdOf(perLine)
  const abc = useMemo(() => wallAbc(phrase, inst.id, look === 'ambos', perLine), [phrase, inst.id, look, perLine])
  const width = Math.round(Math.min(620, Math.max(80 + crowd * (look === 'ambos' ? 34 : 19), shape * (look === 'ambos' ? 170 : 132))))
  return (
    <section className="read-wall" ref={wall}>
      {look === 'tab' ? <TabWall perLine={shape < 2.6 ? 1 : 2} phrase={phrase} label={label} at={at} marks={marks} /> : <Notation abc={abc} label={label} at={at} width={width} {...(marks ? { marks } : {})} />}
    </section>
  )
}

/** Largura dividida pela altura, em degraus: a pauta não é redesenhada a cada pixel. */
function useShape(box: RefObject<HTMLElement | null>): number {
  const [shape, setShape] = useState(2)
  useLayoutEffect(() => {
    const watch = new ResizeObserver(([e]) => e && e.contentRect.height && setShape(Math.round((e.contentRect.width / e.contentRect.height) * 5) / 5))
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [box])
  return shape
}

const some = (n: number, one: string, many: string) => (n ? [`${n} ${n === 1 ? one : many}`] : [])

function Verdicts({ read: { marks, moved }, timed, level, daily }: { read: Read & { moved: number }; timed: boolean; level: number; daily: boolean }) {
  const count = (m: Mark) => marks.filter((x) => x === m).length
  const clean = count('ok')
  const all = clean === marks.length
  const slips = timed
    ? [...some(count('off'), 'fora do tempo', 'fora do tempo'), ...some(count('wrong'), 'trocada', 'trocadas'), ...some(count('missed'), 'que não ouvi', 'que não ouvi')]
    : [...some(count('off'), 'na segunda tentativa', 'na segunda tentativa'), ...some(count('wrong'), 'com mais tropeços', 'com mais tropeços')]
  return (
    <div className="read-result" role="status">
      <h2>{all ? 'Leu tudo de primeira' : `${clean} de ${marks.length} ${timed ? 'certas' : 'de primeira'}`}</h2>
      <p>{moved > 0 ? `Você subiu para o nível ${level}.` : moved < 0 ? `A próxima vem mais leve, no nível ${level}.` : all && daily ? 'Amanhã tem outra.' : slips.length ? <Legend marks={marks} slips={slips} /> : ''}</p>
    </div>
  )
}

/** O anel desenhado na pauta, ao lado do que ele quer dizer. */
function Legend({ marks, slips }: { marks: Mark[]; slips: string[] }) {
  const kinds = (['off', 'wrong', 'missed'] as const).filter((k) => marks.includes(k))
  return <>{slips.map((s, i) => <span className="read-key" key={s}><svg viewBox="0 0 20 20" aria-hidden="true"><circle className={`note-ring ${kinds[i]}`} cx="10" cy="10" r="8" /></svg>{s}</span>)}</>
}

function Options({ inst, saved, level, onLook, onLevel, onClose }: { inst: Instrument; saved: Reading; level: ReadingLevel; onLook: (l: Look) => void; onLevel: (l: ReadingLevel) => void; onClose: () => void }) {
  const about = inst.id === 'gaita' ? HARP_LEVELS : LEVELS
  return (
    <Sheet title="Como você quer ler" onClose={onClose}>
      <div className="read-options">
        {inst.id === 'gaita' && (
          <div className="segmented" role="group" aria-label="O que aparece na parede">
            {(Object.keys(LOOKS) as Look[]).map((l) => <button key={l} aria-pressed={saved.look === l} onClick={() => onLook(l)}>{LOOKS[l]}</button>)}
          </div>
        )}
        <div className="read-levels" role="group" aria-label="Nível">
          {READING_LEVELS.map((l) => <button key={l} aria-pressed={l === level} onClick={() => { onLevel(l); onClose() }}><b>{l}</b><span>{about[l]}</span></button>)}
        </div>
        <p>O nível sobe sozinho com duas frases muito boas seguidas, e desce com duas difíceis.</p>
        <button className="quiet" onClick={onClose}>Fechar</button>
      </div>
    </Sheet>
  )
}
