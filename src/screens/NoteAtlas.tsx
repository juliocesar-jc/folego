import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import '../atlas/atlas.css'
import { getAudio } from '../audio/context.ts'
import type { Microphone } from '../audio/microphone.ts'
import { playNotes, type Player } from '../audio/synth.ts'
import { FlutePlate } from '../atlas/FlutePlate.tsx'
import { HarpPlate } from '../atlas/HarpPlate.tsx'
import { KeyPlate } from '../atlas/KeyPlate.tsx'
import { arpeggio, fitScale, harpChordLine, harpChords, harpsFor, howTo, keyboardChord, notesOf, PITCHES, scaleLine, type AtlasNote, type Line } from '../atlas/notes.ts'
import { Practice } from '../atlas/Practice.tsx'
import { PrintSheet } from '../atlas/PrintSheet.tsx'
import { readSetup, writeSetup, type Setup } from '../atlas/setup.ts'
import { StaffLine } from '../atlas/StaffLine.tsx'
import { CHORDS, lineOf, QUALITIES, scaleById, SCALES, tonicOf, twin, type Quality } from '../atlas/theory.ts'
import { Icon } from '../components/Icon.tsx'
import { InstrumentView } from '../components/InstrumentView.tsx'
import { buildHarp, HARP_KEYS, type HarpKey } from '../music/harmonica.ts'
import { instrumentLabel, voicesOf, type Instrument, type Play } from '../music/instrument.ts'
import { MicGate } from '../practice/mic.tsx'
import { back, go, swap, useRoute } from '../router.ts'
import { useStore } from '../store/store.tsx'

type Tab = 'notas' | 'escalas' | 'acordes'
const PATH: Record<Tab, string> = { notas: 'notas', escalas: 'notas/escalas', acordes: 'notas/acordes' }
/** Segundos por nota do exemplo. */
const BEAT = 0.52

const same = (a: Play, b: Play) => a.midi === b.midi && (!a.spot || !b.spot || a.label === b.label)

/** O que a aba mostra: a linha a tocar, o nome dela e o que se acende na prancha. */
function useLine(inst: Instrument, tab: Tab, setup: Setup): Line & { title: string } {
  return useMemo(() => {
    if (tab === 'escalas') {
      const scale = scaleById(setup.scale)
      return { ...scaleLine(inst, setup.tonic, scale), title: `${tonicOf(setup.tonic, scale.parent).name} ${scale.name}` }
    }
    if (tab === 'notas') return { notes: [], spelled: [], title: '' }
    if (inst.id === 'gaita') {
      const all = harpChords(inst.harp)
      const chord = all[setup.harpChord] ?? all[0]!
      return { ...harpChordLine(inst, chord, setup.place), title: `${chord.name} ${chord.dir === 'blow' ? 'soprando' : 'aspirando'}` }
    }
    const title = `${tonicOf(setup.root, CHORDS[setup.quality].parent).name} ${CHORDS[setup.quality].name}`
    return { ...(inst.id === 'flauta' ? arpeggio(inst, setup.root, setup.quality) : keyboardChord(inst, setup.root, setup.quality)), title }
  }, [inst, tab, setup])
}

/** O gabinete do instrumento: todas as notas, escalas e acordes, com a peça na mão. */
export function NoteAtlas({ tab: at }: { tab: string | undefined }) {
  const { instrument: own } = useStore()
  const [, , mode] = useRoute()
  const tab: Tab = at === 'escalas' || at === 'acordes' ? at : 'notas'
  const [setup, setSetup] = useState(readSetup)
  useEffect(() => writeSetup(setup), [setup])
  const change = useCallback((next: Partial<Setup>) => setSetup((s) => ({ ...s, ...next })), [])
  const inst = useMemo<Instrument>(() => (own.id === 'gaita' && setup.harp ? { id: 'gaita', harp: buildHarp(setup.harp) } : own), [own, setup.harp])
  const [picked, setPicked] = useState<number | null>(null)
  const [finding, setFinding] = useState(false)
  const line = useLine(inst, tab, setup)
  // Quem abriu o treino daqui volta pelo mesmo caminho; quem chegou direto no endereço cai na prancha.
  const inside = useRef(false)
  const leave = () => {
    if (inside.current) back()
    else swap(PATH[tab])
    inside.current = false
  }
  const play = () => {
    inside.current = true
    go(`${PATH[tab]}/tocar`)
  }

  if (mode === 'tocar' && line.notes.length > 0) {
    const next = tab === 'escalas' ? { label: 'Uma quinta acima', act: () => change({ tonic: (setup.tonic + 7) % 12 }) } : undefined
    return <MicGate onLeave={leave}>{(mic) => <Practice key={line.title + instrumentLabel(inst)} mic={mic} inst={inst} line={line} beat={BEAT} onLeave={leave} {...(next ? { next } : {})} />}</MicGate>
  }
  const board = (mic: Microphone | null) => (
    <Board mic={mic} inst={inst} own={own} tab={tab} line={line} setup={setup} change={change} picked={picked} onPick={setPicked} onPlay={play} finding={finding} onFind={setFinding} />
  )
  return (
    <>
      {finding ? <MicGate onLeave={() => setFinding(false)}>{board}</MicGate> : board(null)}
      <PrintSheet inst={inst} />
    </>
  )
}

interface BoardProps {
  mic: Microphone | null
  inst: Instrument
  own: Instrument
  tab: Tab
  line: Line & { title: string }
  setup: Setup
  change: (next: Partial<Setup>) => void
  picked: number | null
  onPick: (i: number) => void
  onPlay: () => void
  finding: boolean
  onFind: (on: boolean) => void
}

function Board({ mic, inst, own, tab, line, setup, change, picked, onPick, onPlay, finding, onFind }: BoardProps) {
  const { settings } = useStore()
  const notes = useMemo(() => notesOf(inst), [inst])
  const middle = useMemo(() => {
    const want = inst.id === 'flauta' ? 79 : inst.id === 'escaleta' ? 60 : inst.harp.notes[6]!.midi
    return notes.findIndex((n) => n.play.midi === want)
  }, [inst, notes])
  /** Nota da linha que o app toca agora. */
  const [step, setStep] = useState<number | null>(null)
  /** Nota da prancha que soa agora. */
  const [sounding, setSounding] = useState<number | null>(null)
  /** Nota tocada na prancha, por cima da escala que está à mostra. */
  const [touched, setTouched] = useState<number | null>(null)
  /** Alguma nota já chegou pelo microfone: o convite sai de cena. */
  const [found, setFound] = useState(false)
  const player = useRef<Player | null>(null)
  const turn = useRef(0)
  const stop = useCallback(() => {
    turn.current++
    player.current?.stop()
    player.current = null
    mic?.mute(settings.headphones ? 0 : 300)
    setStep(null)
    setSounding(null)
  }, [mic, settings.headphones])
  useEffect(() => stop, [stop, tab, inst, line])

  const sound = async (list: { midi: number; also?: number[]; from: number; seconds: number }[], each: (i: number) => void) => {
    stop()
    const mine = turn.current
    const context = await getAudio()
    if (mine !== turn.current) return
    player.current = playNotes(context, list, (i) => {
      if (mine !== turn.current) return
      each(i)
      if (i < 0) player.current = null
    })
    // Sem fone, a nota do app voltaria pelo microfone como se fosse da pessoa.
    if (!settings.headphones) mic?.mute(player.current.length + 350)
  }
  const pick = (i: number, aloud = true) => {
    const n = notes[i]
    if (!n) return
    if (tab === 'notas') onPick(i)
    else setTouched(i)
    if (aloud) void sound([{ midi: n.play.midi, from: 0, seconds: 1.1 }], (k) => setSounding(k < 0 ? null : i))
  }
  const listen = () => {
    if (step !== null) return stop()
    setTouched(null)
    void sound(line.notes.map((n) => ({ midi: n.midi, also: voicesOf(n).slice(1).map((v) => v.midi), from: n.start * BEAT, seconds: n.beats * BEAT })), (i) => setStep(i < 0 ? null : i))
  }

  const at = tab === 'notas' ? picked ?? middle : touched
  const latest = useRef({ at, pick, notes })
  latest.current = { at, pick, notes }

  // Achar pelo som: a nota que a pessoa toca é a que aparece.
  useEffect(() => {
    if (!mic || !finding) return
    let last = -1
    setFound(false)
    return mic.listen(inst, ({ steady, heard }) => {
      if (heard.kind === 'silence') last = -1
      if (!steady || !('midi' in steady) || steady.midi === last) return
      last = steady.midi
      setFound(true)
      const { notes: all, pick: choose, at: now } = latest.current
      const hole = steady.kind === 'note' && steady.notes[0]
      const which = all.findIndex((n) => n.play.midi === steady.midi && (!hole || (n.play.spot?.hole === hole.hole && n.play.spot.dir === hole.dir)))
      if (which >= 0 && which !== now) choose(which, false)
    })
  }, [mic, inst, finding])

  // As setas andam pela prancha em ordem de altura, de qualquer lugar da tela.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (!by || e.altKey || e.metaKey || e.ctrlKey || (e.target instanceof HTMLElement && e.target.closest('select, input, dialog'))) return
      e.preventDefault()
      const { at: now, notes: all, pick: choose } = latest.current
      const to = Math.max(0, Math.min(all.length - 1, (now ?? 0) + by))
      if (to === now) return
      choose(to)
      if (document.activeElement?.closest('.atlas-plate')) document.getElementById(`nota-${to}`)?.focus({ preventScroll: true })
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])

  // Parado, o acorde aparece inteiro; a escala mostra por onde começa.
  const lineStep = step ?? (line.notes.at(-1)?.chord ? line.notes.length - 1 : 0)
  const lineNote = line.notes[lineStep]
  const shown: Play | undefined = at !== null ? notes[at]?.play : lineNote
  const indexOf = useCallback((p: Play) => notes.findIndex((n) => same(n.play, p)), [notes])
  const { lit, path, names } = useMemo(() => {
    if (tab === 'notas') return { lit: null, path: null, names: null }
    const way = new Set(line.notes.flatMap(voicesOf).map(indexOf))
    const tones = new Map(line.spelled.map((s) => [s.midi % 12, s]))
    // Fora do caminho, o overblow não ajuda: só entra quando a escala não sai sem ele.
    const near = notes.flatMap((n, i) => (tones.has(n.play.midi % 12) && !n.play.spot?.over ? [i] : []))
    return { lit: tab === 'acordes' && inst.id !== 'flauta' ? way : new Set([...near, ...way]), path: way, names: tones }
  }, [tab, line, notes, inst, indexOf])
  const fingers = useMemo(() => (inst.id === 'escaleta' && tab !== 'notas' ? new Map<number, Play>(line.notes.flatMap(voicesOf).map((p) => [p.midi, p])) : null), [inst, tab, line])
  const now = at ?? (step !== null && lineNote && !lineNote.chord ? indexOf(lineNote) : null)

  useEffect(() => {
    const box = document.querySelector<HTMLElement>('.flute-plate, .key-plate')
    const cell = document.getElementById(`nota-${now ?? [...(path ?? [])][0] ?? 0}`)
    if (!box || !cell || box.scrollWidth <= box.clientWidth) return
    const to = cell.offsetLeft - (box.clientWidth - cell.offsetWidth) / 2
    box.scrollTo({ left: to, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }, [now, path])

  const plate = { notes, at: now, lit, path, names, tab: at ?? [...(path ?? [])][0] ?? 0, onPick: (i: number) => pick(i) }
  const playing = sounding !== null || step !== null
  const show = useMemo(() => (playing && shown ? voicesOf(shown) : []), [playing, shown])
  return (
    <main className="play atlas" data-tab={tab} data-of={inst.id}>
      <header className="bar">
        <button className="round" aria-label="Voltar" onClick={back}><Icon name="close" /></button>
        <h1 className="chip">Notas e escalas</h1>
        <div className="segmented atlas-tabs" role="group" aria-label="O que consultar">
          {(Object.keys(PATH) as Tab[]).map((t) => <button key={t} aria-pressed={t === tab} onClick={() => t !== tab && swap(PATH[t])}>{t === 'notas' ? 'Notas' : t === 'escalas' ? 'Escalas' : inst.id === 'flauta' ? 'Arpejos' : 'Acordes'}</button>)}
        </div>
        {inst.id === 'gaita' && tab !== 'escalas' && <HarpRow value={inst.harp.key} own={own.id === 'gaita' ? own.harp.key : null} onPick={(harp) => change({ harp })} />}
        <span className="grow" />
        <button className="quiet find" aria-pressed={finding} onClick={() => onFind(!finding)}><Icon name={finding ? 'close' : 'mic'} /><span>{finding ? 'Parar de ouvir' : 'Achar pelo som'}</span></button>
        <button className="quiet print" onClick={() => window.print()}><Icon name="print" /><span>Imprimir</span></button>
      </header>
      <section className="atlas-card">
        {tab === 'notas' ? <NoteCard inst={inst} note={notes[at!]!} all={notes} waiting={finding && !found} />
          : tab === 'escalas' ? <ScaleCard inst={inst} own={own} setup={setup} change={change} />
            : <ChordCard inst={inst} setup={setup} change={change} />}
        <div className="atlas-do">
          {tab === 'notas'
            ? <>
                <button className="round" aria-label="Nota mais grave" disabled={at === 0} onClick={() => pick(at! - 1)}><Icon name="back" /></button>
                <button className="quiet big" onClick={() => pick(at!)}><Icon name="sound" fill />Ouvir</button>
                <button className="round flip" aria-label="Nota mais aguda" disabled={at === notes.length - 1} onClick={() => pick(at! + 1)}><Icon name="back" /></button>
              </>
            : <>
                <button className="primary" onClick={onPlay} disabled={!line.notes.length}><Icon name="mic" fill />Tocar</button>
                <button className="quiet big" onClick={listen} disabled={!line.notes.length}><Icon name={step !== null ? 'pause' : 'sound'} fill />{step !== null ? 'Parar' : 'Ouvir'}</button>
              </>}
        </div>
      </section>
      <div className="atlas-staff"><TabStaff tab={tab} inst={inst} line={line} note={at !== null ? notes[at]! : null} all={notes} step={step} /></div>
      <div className="harp-big atlas-object">
        <InstrumentView big inst={inst} lit={show} {...(shown ? { target: shown } : {})} say={shown ? howTo(inst, shown) : ''} />
      </div>
      <section className={`atlas-plate ${inst.id}`}>
        {inst.id === 'gaita' ? <HarpPlate {...plate} /> : inst.id === 'flauta' ? <FlutePlate {...plate} system={inst.system} /> : <KeyPlate {...plate} fingers={fingers} />}
      </section>
    </main>
  )
}

function NoteCard({ inst, note, all, waiting }: { inst: Instrument; note: AtlasNote; all: AtlasNote[]; waiting: boolean }) {
  const { spelled, play } = note
  const other = twin(spelled)
  const also = all.find((n) => n !== note && n.play.midi === play.midi)
  return (
    <div className="note-card" role="status">
      <div className="note-head"><p className="note-name"><strong>{spelled.name.replace(/[♯♭]/, '')}{spelled.sign !== 0 && <sup>{spelled.name.at(-1)}</sup>}</strong>
        <span>{spelled.cipher}<small>{Math.floor((spelled.midi - spelled.sign) / 12) - 1}</small></span></p>
        {play.spot && <p className={`note-tab ${play.tone}`}>{play.label}</p>}</div>
      <p className="note-how">{waiting ? 'Toque uma nota: ela aparece aqui.' : <>{howTo(inst, play)}{other ? ` Também se chama ${other.name}.` : ''}{also ? ` É a mesma do ${also.play.label}.` : ''}</>}</p>
    </div>
  )
}

function HarpRow({ value, own, onPick }: { value: HarpKey; own: HarpKey | null; onPick: (k: HarpKey) => void }) {
  return (
    <div className="harp-row segmented" role="group" aria-label="Tom da gaita">
      {HARP_KEYS.map((k) => <button key={k} aria-pressed={k === value} aria-label={`${buildHarp(k).label.letter}, gaita em ${buildHarp(k).label.name}${k === own ? ', a sua' : ''}`} className={k === own ? 'own' : ''} onClick={() => onPick(k)}>{buildHarp(k).label.letter}</button>)}
    </div>
  )
}

const NEEDS = { nada: 'sem bend', bend: 'com bends', overblow: 'com overblow' }

function ScaleCard({ inst, own, setup, change }: { inst: Instrument; own: Instrument; setup: Setup; change: (s: Partial<Setup>) => void }) {
  const scale = scaleById(setup.scale)
  const harps = useMemo(() => (inst.id === 'gaita' ? harpsFor(setup.tonic, scale) : []), [inst.id, setup.tonic, scale])
  const fit = inst.id === 'gaita' ? fitScale(inst.harp.key, setup.tonic, scale) : null
  const best = harps[0]
  const easier = fit && best && best.harp.key !== fit.harp.key && best.cost + 1 < fit.cost ? best : null
  const mine = own.id === 'gaita' ? own.harp.key : null
  return (
    <div className="scale-card">
      <div className="scale-ask">
        <select aria-label="Tom" value={setup.tonic} onChange={(e) => change({ tonic: Number(e.target.value) })}>
          {PITCHES.map((pc) => <option key={pc} value={pc}>{tonicOf(pc, scale.parent).name}</option>)}
        </select>
        <select aria-label="Escala" value={scale.id} onChange={(e) => change({ scale: e.target.value })}>
          {SCALES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      {inst.id === 'gaita' && (
        <select className="scale-harp" aria-label="Gaita" value={inst.harp.key} onChange={(e) => change({ harp: e.target.value as HarpKey })}>
          {harps.map((h) => <option key={h.harp.key} value={h.harp.key}>{h.harp.key === mine ? 'Sua gaita' : 'Gaita'} em {h.harp.label.name}, {h.position}ª posição, {NEEDS[h.needs]}</option>)}
          {!fit && <option value={inst.harp.key}>Gaita em {inst.harp.label.name}, não tem todas as notas</option>}
        </select>
      )}
      <p className="scale-about">{scale.about}</p>
      {easier && <button className="link" onClick={() => change({ harp: easier.harp.key })}>Mais fácil na gaita em {easier.harp.label.name}, {NEEDS[easier.needs]}</button>}
    </div>
  )
}

function ChordCard({ inst, setup, change }: { inst: Instrument; setup: Setup; change: (s: Partial<Setup>) => void }) {
  if (inst.id === 'gaita') {
    const all = harpChords(inst.harp)
    const chord = all[setup.harpChord] ?? all[0]!
    return (
      <div className="scale-card">
        <div className="scale-ask">
          <select aria-label="Acorde" value={all.indexOf(chord)} onChange={(e) => change({ harpChord: Number(e.target.value), place: 0 })}>
            {all.map((c, i) => <option key={c.id} value={i}>{c.name}, {c.dir === 'blow' ? 'soprando' : 'aspirando'}</option>)}
          </select>
        </div>
        {chord.places.length > 1 && (
          <div className="segmented places" role="group" aria-label="Furos">
            {chord.places.map(([from, to], i) => <button key={from} aria-pressed={i === (chord.places[setup.place] ? setup.place : 0)} aria-label={`Furos ${from} a ${to}`} onClick={() => change({ place: i })}>{Array.from({ length: to - from + 1 }, (_, k) => from + k).join(to > 9 ? ' ' : '')}</button>)}
          </div>
        )}
        <p className="scale-about">{chord.places.length > 1 ? 'Boca aberta em três furos vizinhos.' : 'Só sai neste lugar da gaita.'}</p>
      </div>
    )
  }
  return (
    <div className="scale-card">
      <div className="scale-ask">
        <select aria-label="Tom" value={setup.root} onChange={(e) => change({ root: Number(e.target.value) })}>
          {PITCHES.map((pc) => <option key={pc} value={pc}>{tonicOf(pc, CHORDS[setup.quality].parent).name}</option>)}
        </select>
        <select aria-label="Tipo de acorde" value={setup.quality} onChange={(e) => change({ quality: e.target.value as Quality })}>
          {QUALITIES.map((q) => <option key={q} value={q}>{CHORDS[q].name}</option>)}
        </select>
      </div>
      <p className="scale-about">{inst.id === 'flauta' ? 'O acorde desmontado: uma nota de cada vez, até a oitava.' : 'Primeiro nota por nota, depois as teclas juntas.'}</p>
    </div>
  )
}

function TabStaff({ tab, inst, line, note, all, step }: { tab: Tab; inst: Instrument; line: Line; note: AtlasNote | null; all: AtlasNote[]; step: number | null }) {
  const flute = inst.id === 'flauta'
  if (tab === 'notas') {
    const lines = all.map((n) => lineOf(n.spelled, flute))
    const s = note!.spelled
    return <StaffLine notes={[s]} flute={flute} at={0} width={112} xs={[76]} reach={[Math.min(...lines), Math.max(...lines)]} label={`${s.name} na pauta`} />
  }
  if (tab === 'acordes' && !flute) return <StaffLine notes={line.spelled} stack={line.spelled} flute={false} at={step} label={`${line.spelled.map((s) => s.name).join(', ')} na pauta`} />
  // A descida é a mesma escrita ao contrário: basta a subida.
  const up = line.spelled.slice(0, (line.spelled.length + 1) / 2)
  const at = step === null ? null : step < up.length ? step : line.spelled.length - 1 - step
  return <StaffLine notes={up} flute={flute} at={at} gap={24} label={`${up.map((s) => s.name).join(', ')} na pauta`} />
}
