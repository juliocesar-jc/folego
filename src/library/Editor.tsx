import { useEffect, useMemo, useRef, useState } from 'react'
import { getAudio } from '../audio/context.ts'
import { playNotes, reedNote, type Player } from '../audio/synth.ts'
import { Icon } from '../components/Icon.tsx'
import { arrange } from '../music/arrange.ts'
import { usesFlats, type Instrument } from '../music/instrument.ts'
import { noteName } from '../music/notes.ts'
import type { Song } from '../music/song.ts'
import { notesOf, songOf, type Draft, type Item } from './draft.ts'
import { NotePad } from './NotePad.tsx'
import { NotePanel } from './NotePanel.tsx'
import { clip, recordingOf } from './recording.ts'
import { confirmNote, doubtful, merge, nextDoubt, retune, split } from './review.ts'
import { keepDraft } from './unfinished.ts'
import './cantar.css'
import { exit } from '../audio/volume.ts'

const LENGTHS = [[0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1, '1'], [1.5, '1½'], [2, '2'], [3, '3'], [4, '4']] as const
const METERS = [{ name: '2 por 4', per: 2 }, { name: '3 por 4', per: 3 }, { name: '4 por 4', per: 4 }, { name: '6 por 8', per: 3, pulse: 1.5 }]

const near = (a: number, b: number) => Math.abs(a - b) < 0.03

interface Props {
  inst: Instrument
  draft: Draft
  onSave: (song: Song) => void
  onCancel: () => void
}

/** Escreve a melodia nota por nota. A nota escolhida fica marcada; a próxima entra depois dela. */
export function Editor({ inst, draft: first, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(first)
  // Com dúvidas, abre na primeira; sem elas, no fim, onde se continua a escrever.
  const [at, setAt] = useState(() => (first.items.some(doubtful) ? nextDoubt(first.items, -1) : first.items.length - 1))
  const [past, setPast] = useState<{ items: Item[]; at: number }[]>([])
  const [jump, setJump] = useState(() => (first.items.some(doubtful) ? 1 : 0))
  const strip = useRef<HTMLOListElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const voice = useRef<AudioBufferSourceNode | null>(null)
  const [beats, setBeats] = useState(1)
  const [playing, setPlaying] = useState(false)
  const [tempo, setTempo] = useState(String(first.bpm))
  const player = useRef<Player | null>(null)
  const { items } = draft
  const chosen = items[at]
  useEffect(() => () => {
    player.current?.stop()
    voice.current?.stop()
  }, [])
  // Ao pular para uma dúvida, a nota e os botões dela vêm para a tela.
  useEffect(() => {
    if (!jump) return
    strip.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    // Deitado, a fita e o painel só cabem juntos com a fita encostada no alto.
    if (matchMedia('(orientation: landscape) and (max-height: 480px)').matches) strip.current?.scrollIntoView({ block: 'start' })
    else panel.current?.scrollIntoView({ block: 'nearest' })
  }, [jump])
  // Só o que a pessoa mudou vira rascunho: abrir uma música para olhar não deixa nada pendente.
  const touched = draft !== first
  useEffect(() => { if (touched) keepDraft(draft) }, [draft, touched])

  const change = (next: Item[], cursor = at) => {
    if (next === items) return
    setPast((p) => [...p.slice(-30), { items, at }])
    setDraft((d) => ({ ...d, items: next }))
    setAt(Math.max(-1, Math.min(next.length - 1, cursor)))
  }
  const add = (item: Item) => change([...items.slice(0, at + 1), item, ...items.slice(at + 1)], at + 1)
  /** A nota soa ao ser escolhida, como no instrumento. */
  const sound = async (midi: number) => {
    if (player.current) return
    const context = await getAudio()
    reedNote(context, midi, { when: context.currentTime + 0.01, seconds: 0.55, gain: 0.2 })
  }
  const edit = (patch: Partial<Item>) => change(items.map((it, i) => (i === at ? { ...it, ...patch } : it)))
  const setLength = (n: number) => {
    setBeats(n)
    if (chosen && !near(chosen.beats, n)) edit({ beats: n })
  }

  const undo = () => {
    const last = past.at(-1)
    if (!last) return
    setPast(past.slice(0, -1))
    setDraft((d) => ({ ...d, items: last.items }))
    setAt(last.at)
  }
  const doubts = items.filter(doubtful).length
  const reviewed = first.items.some((it) => it.sure !== undefined)
  const go = (from: number, list = items) => {
    const i = nextDoubt(list, from)
    if (i < 0) return
    setAt(i)
    setBeats(list[i]!.beats)
    setJump((n) => n + 1)
  }
  /** O trecho que a pessoa cantou, sem eco e sem efeito. */
  const sing = async () => {
    const recording = recordingOf(draft.id)
    if (!recording || !chosen?.heard) return
    player.current?.stop()
    const context = await getAudio()
    const samples = clip(recording, chosen.heard)
    if (!samples.length) return
    const buffer = context.createBuffer(1, samples.length, recording.rate)
    buffer.copyToChannel(samples, 0)
    voice.current?.stop()
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(exit(context))
    source.start()
    voice.current = source
  }

  const listen = async (from = 0) => {
    if (player.current) return player.current.stop()
    const { notes } = notesOf(items.slice(from))
    if (!notes.length) return
    const context = await getAudio()
    const beat = 60 / draft.bpm
    setPlaying(true)
    player.current = playNotes(context, notes.map((n) => ({ midi: n.midi, from: n.start * beat, seconds: n.beats * beat })), (i) => {
      if (i >= 0) return
      player.current = null
      setPlaying(false)
    })
  }

  // As barras de compasso mostram na hora quando o ritmo não fecha.
  const cells = useMemo(() => {
    let sum = 0
    return items.map((it) => {
      const start = sum
      sum += it.beats
      return { it, bar: Math.floor(start / draft.beatsPerBar + 0.01) !== Math.floor(sum / draft.beatsPerBar + 0.01) }
    })
  }, [items, draft.beatsPerBar])
  const meter = METERS.findIndex((m) => m.per === draft.beatsPerBar && (m.pulse ?? 1) === (draft.pulse ?? 1))
  const count = items.filter((i) => i.midi !== null).length
  const paced = draft.bpm >= 40 && draft.bpm <= 220
  const missing = useMemo(() => (count > 1 ? arrange(songOf(draft), inst).missing : 0), [draft, inst, count])

  return (
    <section className={`editor of-${inst.id}`}>
      <div className="editor-meta">
        <label className="field"><span>Nome</span><input value={draft.title} maxLength={120} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Nome da música" /></label>
        <label className="field"><span>Autor</span><input value={draft.author} maxLength={120} onChange={(e) => setDraft({ ...draft, author: e.target.value })} placeholder="Opcional" /></label>
        <label className="field"><span>Andamento</span><input type="number" min={40} max={220} inputMode="numeric" value={tempo} aria-invalid={!paced} onChange={(e) => {
          setTempo(e.target.value)
          setDraft({ ...draft, bpm: Math.round(Number(e.target.value)) })
        }} /></label>
        <label className="field"><span>Compasso</span>
          <select value={meter < 0 ? 2 : meter} onChange={(e) => {
            const m = METERS[Number(e.target.value)]!
            setDraft({ ...draft, beatsPerBar: m.per, pulse: m.pulse })
          }}>{METERS.map((m, i) => <option key={m.name} value={i}>{m.name}</option>)}</select>
        </label>
      </div>

      <ol className="editor-notes" aria-label="Melodia" ref={strip}>
        {cells.map(({ it, bar }, i) => (
          <li key={i} className={bar ? 'bar-end' : ''}>
            <button className={`edit-note ${it.midi === null ? 'rest' : it.tab?.startsWith('-') ? 'draw' : it.tab ? 'blow' : 'note'}${doubtful(it) ? ' doubt' : ''}`} aria-pressed={i === at} onClick={() => { setAt(i); setBeats(it.beats); if (it.midi !== null) void sound(it.midi) }}>
              <b>{it.midi === null ? 'pausa' : (it.tab?.replace('-', '−') ?? noteName(it.midi, usesFlats(inst)).name)}</b>
              <small>{LENGTHS.find(([n]) => near(n, it.beats))?.[1] ?? it.beats.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}</small>
              {doubtful(it) && <em>conferir</em>}
            </button>
          </li>
        ))}
        {items.length === 0 && <li className="hint">Toque nas notas abaixo para começar.</li>}
      </ol>

      {/* Contagem, próxima dúvida e botões da nota andam juntos: num celular, os três ficam na mesma tela. */}
      <div ref={panel} className="note-anchor">
        {reviewed && (
          <div className="review-bar">
            <p role="status">{doubts ? <><i className="doubt-shape" aria-hidden="true">?</i>{doubts === 1 ? '1 nota para conferir' : `${doubts} notas para conferir`}</> : 'Nada mais marcado. Ouça a música inteira antes de salvar.'}</p>
            {doubts > 0 && <button className="quiet" onClick={() => go(at)}><Icon name="next" />Próxima dúvida</button>}
          </div>
        )}
        {chosen && chosen.midi !== null && (
          <NotePanel inst={inst} items={items} at={at} recorded={recordingOf(draft.id) !== null}
            onVoice={() => void sing()} onNote={() => void sound(chosen.midi!)}
            onPitch={(midi) => { void sound(midi); change(retune(items, at, midi)) }}
            onMerge={() => change(merge(items, at))} onSplit={() => change(split(items, at))}
            onConfirm={() => { const next = confirmNote(items, at); change(next); go(at, next) }} />
        )}
      </div>

      <div className="lengths segmented" role="group" aria-label="Duração, em tempos">
        {LENGTHS.map(([n, name]) => <button key={n} aria-pressed={near(chosen?.beats ?? beats, n)} onClick={() => setLength(n)}>{name}</button>)}
      </div>
      <div className="actions">
        <button className="quiet" onClick={() => add({ midi: null, beats })}>Pausa</button>
        <button className="quiet" disabled={!chosen} onClick={() => change(items.filter((_, i) => i !== at), at - 1)}><Icon name="trash" />Apagar nota</button>
        <button className="quiet" disabled={!past.length} onClick={undo}><Icon name="rewind" />Desfazer</button>
      </div>
      <NotePad inst={inst} onPick={(n) => { void sound(n.midi); add({ ...n, beats }) }} />
      <p className="hint">Para pôr uma nota nova, toque abaixo: ela entra depois da escolhida.</p>
      {missing > 0 && <p className="problem" role="status">{missing} notas não cabem neste instrumento e ficarão de fora.</p>}
      {!paced && <p className="problem" role="status">O andamento vai de 40 a 220 batidas por minuto.</p>}
      {count === 1 && <p className="hint">Escreva ao menos duas notas para salvar.</p>}
      <div className="actions">
        <button className="primary" disabled={count < 2 || !paced} onClick={() => onSave(songOf(draft))}>Salvar música</button>
        <button className="quiet" disabled={count === 0 || !paced} onClick={() => void listen()}><Icon name={playing ? 'close' : 'sound'} />{playing ? 'Parar' : 'Ouvir'}</button>
        {!playing && at > 0 && at < items.length - 1 && <button className="quiet" disabled={!paced} onClick={() => void listen(at)}><Icon name="sound" />Ouvir daqui</button>}
        <button className="quiet" onClick={onCancel}>Cancelar</button>
      </div>
    </section>
  )
}
