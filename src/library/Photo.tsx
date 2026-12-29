import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/Icon.tsx'
import { usesFlats, type Instrument } from '../music/instrument.ts'
import { noteName } from '../music/notes.ts'
import { notesOf, type SheetReading } from '../omr/read.ts'
import { blankDraft, type About, type Draft } from './draft.ts'
import { itemsFrom, openPicture } from './photo.ts'

interface Props {
  inst: Instrument
  about: About
  onDone: (draft: Draft) => void
  onCancel: () => void
}

const METERS = [
  { name: '2 por 4', read: 2, per: 2 }, { name: '3 por 4', read: 3, per: 3 }, { name: '4 por 4', read: 4, per: 4 },
  { name: '6 por 8', read: 3, per: 3, pulse: 1.5 }, { name: '3 por 8', read: 1.5, per: 3, pulse: 1.5 },
]
const KEYS = [0, 1, 2, 3, 4, 5, 6, 7, -1, -2, -3, -4, -5, -6, -7]
const keyName = (n: number) => (n === 0 ? 'Sem sustenidos nem bemóis' : `${Math.abs(n)} ${n > 0 ? (n === 1 ? 'sustenido' : 'sustenidos') : n === -1 ? 'bemol' : 'bemóis'}`)

type State = { at: 'ask' } | { at: 'reading' } | { at: 'failed'; why: string } | { at: 'read'; reading: SheetReading }

/** Lê a melodia de uma partitura impressa. A foto é analisada aqui mesmo e não sai do aparelho. */
export default function Photo({ inst, about, onDone, onCancel }: Props) {
  const [file, setFile] = useState<Blob | null>(null)
  const [turns, setTurns] = useState(0)
  const [state, setState] = useState<State>({ at: 'ask' })
  const [picture, setPicture] = useState<HTMLCanvasElement | null>(null)
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!file) return
    let worker: Worker | null = null
    let gone = false
    setState({ at: 'reading' })
    openPicture(file, turns).then(({ canvas, plane }) => {
      if (gone) return
      setPicture(canvas)
      worker = new Worker(new URL('../omr/worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }: MessageEvent<SheetReading | null>) => {
        worker?.terminate()
        const found = data?.staves.some((s) => s.marks.some((m) => m.kind === 'note'))
        setState(data && found ? { at: 'read', reading: data } : { at: 'failed', why: 'Não encontrei uma pauta com notas nesta imagem.' })
      }
      worker.onerror = () => setState({ at: 'failed', why: 'O leitor parou no meio desta imagem.' })
      worker.postMessage(plane, [plane.d.buffer])
    }, () => !gone && setState({ at: 'failed', why: 'Não consegui abrir esta imagem. Tente JPG ou PNG.' }))
    return () => {
      gone = true
      worker?.terminate()
    }
  }, [file, turns])

  const pick = (chosen: File | undefined) => {
    if (!chosen) return
    setTurns(0)
    setPicture(null)
    setFile(chosen)
  }
  const inputs = [camera, gallery].map((ref, i) => (
    <input key={i} ref={ref} type="file" hidden accept="image/*" {...(i === 0 ? { capture: 'environment' as const } : {})} onChange={(e) => {
      pick(e.target.files?.[0])
      e.target.value = ''
    }} />
  ))
  const retake = (
    <>
      <button className="quiet" onClick={() => setTurns((t) => (t + 1) % 4)}><Icon name="swap" />Girar a foto</button>
      <button className="quiet" onClick={() => gallery.current?.click()}>Trocar a foto</button>
    </>
  )

  if (state.at === 'ask') {
    return (
      <section className="card photo-ask">
        <h1>Fotografar partitura</h1>
        <p>Leio melodias impressas em clave de Sol, uma nota por vez. Depois você confere e corrige no editor.</p>
        <ul className="facts">
          <li>Folha reta, com luz de frente e sem sombra da mão.</li>
          <li>Só o trecho da música, ocupando a foto toda.</li>
          <li>Partitura à mão, de piano ou com várias vozes ainda não dá certo.</li>
        </ul>
        <div className="actions">
          <button className="primary" onClick={() => camera.current?.click()}><Icon name="camera" fill />Tirar foto</button>
          <button className="quiet" onClick={() => gallery.current?.click()}>Escolher imagem</button>
          <button className="quiet" onClick={onCancel}>Cancelar</button>
        </div>
        <p className="hint">A foto é lida no seu aparelho e não é guardada nem enviada.</p>
        {inputs}
      </section>
    )
  }
  if (state.at === 'read' && picture) {
    return (
      <>
        <Check key={turns} inst={inst} about={about} picture={picture} reading={state.reading} onDone={onDone} onCancel={onCancel} extra={retake} />
        {inputs}
      </>
    )
  }
  return (
    <section className="card photo-ask">
      <h1>{state.at === 'failed' ? 'Não deu para ler' : 'Lendo a partitura'}</h1>
      {picture && <Page picture={picture} />}
      {state.at === 'failed'
        ? <><p className="problem" role="alert">{state.why}</p><p>Se a foto está de lado, gire. Senão, chegue mais perto, com a folha reta e bem iluminada.</p><div className="actions">{retake}<button className="quiet" onClick={onCancel}>Cancelar</button></div></>
        : <p role="status">Procurando as pautas e as notas. Leva alguns segundos.</p>}
      {inputs}
    </section>
  )
}

function Page({ picture, children }: { picture: HTMLCanvasElement; children?: React.ReactNode }) {
  const holder = useRef<HTMLDivElement>(null)
  useEffect(() => {
    holder.current!.prepend(picture)
    return () => picture.remove()
  }, [picture])
  return (
    <div className="photo-page" tabIndex={0} role="group" aria-label="Foto da partitura">
      <div ref={holder} className="photo-sheet">{children}</div>
    </div>
  )
}

interface CheckProps extends Props {
  picture: HTMLCanvasElement
  reading: SheetReading
  extra: React.ReactNode
}

function Check({ inst, about, picture, reading, onDone, onCancel, extra }: CheckProps) {
  const [key, setKey] = useState(reading.key)
  const [meter, setMeter] = useState(() => Math.max(0, METERS.findIndex((m) => m.read === reading.beatsPerBar)))
  const [out, setOut] = useState<number[]>([])
  const { read, per, pulse } = METERS[meter]!
  const used = useMemo(() => ({ ...reading, staves: reading.staves.filter((_, i) => !out.includes(i)) }), [reading, out])
  const bars = useMemo(() => notesOf(used, key, read), [used, key, read])
  const wrong = bars.filter((b) => !b.fits).length
  const count = bars.reduce((n, b) => n + b.notes.filter((x) => x.midi !== null).length, 0)
  const size = reading.staves[0]!.size
  const flats = key < 0 || (key === 0 && usesFlats(inst))

  return (
    <section className="photo-check">
      <h1>Confira a leitura</h1>
      <p>{count} notas em {bars.length} compassos. {wrong
        ? <><strong>{wrong === 1 ? 'Um compasso não fecha' : `${wrong} compassos não fecham`}</strong>, e {wrong === 1 ? 'está marcado' : 'estão marcados'} com linha tracejada.</>
        : 'Todos os compassos fecham.'}</p>
      <Page picture={picture}>
        <svg viewBox={`0 0 ${picture.width} ${picture.height}`} aria-hidden="true">
          {bars.flatMap((bar, i) => bar.notes.map((n, k) => (
            <g key={`${i}-${k}`} className={bar.fits ? 'ok' : 'off'} transform={`translate(${n.at[0]} ${n.at[1]})`}>
              <circle r={size * 1.05} strokeWidth={size * 0.22} />
              {n.midi !== null && <text y={-size * 1.5} fontSize={size * 1.75} strokeWidth={size * 0.5}>{noteName(n.midi, flats).name}</text>}
            </g>
          )))}
        </svg>
      </Page>
      <div className="photo-tune">
        <label className="field"><span>Armadura</span>
          <select value={key} onChange={(e) => setKey(Number(e.target.value))}>{KEYS.map((k) => <option key={k} value={k}>{keyName(k)}</option>)}</select>
        </label>
        <label className="field"><span>Compasso</span>
          <select value={meter} onChange={(e) => setMeter(Number(e.target.value))}>{METERS.map((m, i) => <option key={m.name} value={i}>{m.name}</option>)}</select>
        </label>
      </div>
      {reading.staves.length > 1 && (
        <><p id="pautas">Pautas que entram na música. Toque para tirar uma.</p>
        <div className="chips wrap" role="group" aria-labelledby="pautas">
          {reading.staves.map((_, i) => (
            <button key={i} className="chip-button" aria-pressed={!out.includes(i)} onClick={() => setOut((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]))}><Icon name={out.includes(i) ? 'close' : 'check'} />Pauta {i + 1}</button>
          ))}
        </div></>
      )}
      <p className="hint">Repetições não são desdobradas: a música sai como está escrita. No editor, você ouve e corrige nota por nota.</p>
      <div className="actions">
        <button className="primary" disabled={count < 2} onClick={() => onDone({ ...blankDraft('Lida de uma foto', itemsFrom(bars, read), 90, about), beatsPerBar: per, ...(pulse ? { pulse } : {}) })}>Continuar no editor</button>
        {extra}
        <button className="quiet" onClick={onCancel}>Cancelar</button>
      </div>
    </section>
  )
}
