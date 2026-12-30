import { Back } from '../components/Back.tsx'
import { useEffect, useRef, useState } from 'react'
import { isBlock } from '../coach/blocks.ts'
import { dropWorkout, keepWorkout, readDraft } from '../coach/drafts.ts'
import { KIND_NAME, KINDS, MAX_BLOCKS, newBlock, type BlockKind } from '../coach/blocks.ts'
import { canPace, temposOf } from '../practice/tempo.ts'
import { byReach, describeBlock, goalOf, type Block, type Plan } from '../coach/plan.ts'
import { drillById, SKILLS, drillsOf, jamsOf, lessonsOf, skillsOf, themeLessons, themesOf, type Lesson } from '../content/lessons.ts'
import { BlockArt, Timeline } from '../components/BlockArt.tsx'
import { Icon } from '../components/Icon.tsx'
import { Prop } from '../components/Prop.tsx'
import { INSTRUMENTS } from '../music/instrument.ts'
import { back } from '../router.ts'
import { useStore } from '../store/store.tsx'

const TIMES = [30, 60, 90, 120, 180, 240, 300, 420, 600, 900]
const SPEEDS = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]
const minutes = (s: number) => (s < 60 ? `${s} s` : `${(s / 60).toLocaleString('pt-BR')} min`)

export const planOf = (name: string, blocks: Block[]): Plan => ({
  title: name || 'Meu treino', why: 'Montado por você.', blocks,
  silent: blocks.every((b) => ['read', 'tap', 'ear', 'breath'].includes(b.kind)),
})

interface Props {
  /** Treino salvo, ou blocos para começar a partir de um pronto. */
  from: { id?: string; name: string; blocks: Block[] } | null
  onStart: (p: Plan) => void
}

/** Monta um treino bloco por bloco: exercício, tempo, andamento e repetições. */
export function WorkoutEditor({ from: asked, onStart }: Props) {
  const { coach, instrument, saveWorkout, removeWorkout } = useStore()
  const inst = instrument.id
  // Sem pedido, a página foi recarregada: volta a montagem que estava aberta.
  const [{ from, draft }] = useState(() => {
    const d = readDraft(inst, asked)
    const fits = d && d.blocks.every((b) => isBlock(b, inst))
    return { from: asked ?? (fits ? d.from : { name: '', blocks: [] as Block[] }), draft: fits ? d : null }
  })
  const [id] = useState(() => from.id ?? crypto.randomUUID())
  const [name, setName] = useState(draft?.name ?? from.name)
  const [blocks, setBlocks] = useState(draft?.blocks ?? from.blocks)
  const [open, setOpen] = useState(blocks.length ? -1 : 0)
  const [resumed, setResumed] = useState(draft !== null)
  const [gone, setGone] = useState<{ block: Block; at: number } | null>(null)
  const list = useRef<HTMLOListElement>(null)
  const added = useRef(false)
  const closed = useRef(false)
  useEffect(() => {
    if (closed.current) return
    const changed = name !== from.name || JSON.stringify(blocks) !== JSON.stringify(from.blocks)
    if (changed) keepWorkout({ from, inst, name, blocks })
    else dropWorkout(inst, from)
  }, [from, inst, name, blocks])
  useEffect(() => {
    if (!added.current) return
    added.current = false
    list.current?.lastElementChild?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [blocks.length])
  const goal = goalOf(coach)
  const [songs] = useState(() => byReach(coach))
  const total = blocks.reduce((n, b) => n + b.seconds, 0)

  // Outra música ou outro modo já não é a revisão que o coach sugeriu.
  const patch = (i: number, change: object) => setBlocks(blocks.map((b, n) => (n === i ? ({ ...b, ...change, ...('ref' in change || 'mode' in change ? { review: undefined } : {}) } as Block) : b)))
  const add = (kind: BlockKind) => {
    added.current = true
    setGone(null)
    setBlocks([...blocks, newBlock(kind, inst, goal)])
    setOpen(blocks.length)
  }
  const move = (i: number, by: number) => {
    const next = [...blocks]
    next.splice(i + by, 0, ...next.splice(i, 1))
    setBlocks(next)
    setOpen(-1)
  }
  const finish = () => {
    closed.current = true
    dropWorkout(inst, from)
  }
  const save = () => {
    saveWorkout({ id, name: name.trim() || 'Meu treino', instrument: inst, blocks })
    finish()
  }
  const restart = () => {
    setName(from.name)
    setBlocks(from.blocks)
    setResumed(false)
    setGone(null)
    setOpen(-1)
  }

  const target = (b: Block, i: number) => {
    const pick = (value: string, label: string, options: React.ReactNode) => (
      <label className="field"><span>{label}</span><select value={value} onChange={(e) => patch(i, { ref: e.target.value, ...(b.kind === 'drill' ? { tempo: undefined } : {}) })}>{options}</select></label>
    )
    switch (b.kind) {
      case 'drill': return pick(b.ref, 'Exercício', skillsOf(inst).map((s) => {
        const list = drillsOf(inst).filter((d) => d.skill === s)
        return list.length > 0 && <optgroup key={s} label={SKILLS[s].name}>{list.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</optgroup>
      }))
      case 'lesson': {
        const main = lessonsOf(inst)
        const group = (name: string, list: Lesson[]) => <optgroup key={name} label={name}>{list.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</optgroup>
        return pick(b.ref, 'Lição', [group('Trilha principal', main), ...themesOf(inst).map((t) => group(t.name, themeLessons(t).filter((l) => !main.includes(l))))])
      }
      case 'jam': return pick(b.ref, 'Base', jamsOf(inst).map((j) => <option key={j.id} value={j.id}>{j.name}</option>))
      case 'song':
      case 'tap': return pick(b.ref, 'Música', songs.map((s) => <option key={s.id} value={s.id}>{s.title}</option>))
      default: return null
    }
  }

  return (
    <main className="page workout">
      <header className="builder-head field-band bleed">
        <Back />
        <h1>{from.id ? 'Editar treino' : 'Montar treino'}</h1>
        <p>{INSTRUMENTS[inst].name}. {blocks.length ? `${blocks.length === 1 ? '1 bloco' : `${blocks.length} blocos`}, ${minutes(total)}` : 'Escolha as peças e ponha na ordem que quiser.'}</p>
        <Timeline blocks={blocks} />
      </header>
      <label className="field"><span>Nome</span><input value={name} maxLength={60} placeholder="Meu treino" onChange={(e) => setName(e.target.value)} /></label>
      {resumed && <p className="undo" role="status"><span>Continuando de onde você parou.</span><button className="quiet" onClick={restart}>{from.blocks.length ? 'Desfazer mudanças' : 'Começar do zero'}</button></p>}
      <ol className="blocks" ref={list}>
        {blocks.map((b, i) => {
          const { label, title } = describeBlock(b)
          return (
            <li key={i} className={open === i ? 'open' : ''}>
              <BlockArt block={b} inst={instrument} />
              <button className="block-name" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}><strong>{title}</strong><small>{label}</small></button>
              <span className="block-time">{'reps' in b && b.reps ? `${b.reps}×` : minutes(b.seconds)}</span>
              <span className="block-tools">
                <button className="round" aria-label={`Subir ${title}`} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" /></button>
                <button className="round" aria-label={`Descer ${title}`} disabled={i === blocks.length - 1} onClick={() => move(i, 1)}><Icon name="down" /></button>
                <button className="round" aria-label={`Tirar ${title}`} onClick={() => { setGone({ block: b, at: i }); setBlocks(blocks.filter((_, n) => n !== i)); setOpen(-1) }}><Icon name="trash" /></button>
              </span>
              {open === i && (
                <div className="block-form">
                  {target(b, i)}
                  <label className="field"><span>Tempo</span>
                    <select value={b.seconds} onChange={(e) => patch(i, { seconds: Number(e.target.value) })}>
                      {[...new Set([...TIMES, b.seconds])].toSorted((x, y) => x - y).map((s) => <option key={s} value={s}>{minutes(s)}</option>)}
                    </select>
                  </label>
                  {b.kind === 'song' && (
                    <label className="field"><span>Como tocar</span>
                      <select value={b.mode === 'learn' ? 'learn' : String(b.speed ?? (b.mode === 'slow' ? 0.6 : 1))} onChange={(e) => {
                        const v = e.target.value
                        const speed = Number(v)
                        patch(i, v === 'learn' ? { mode: 'learn', speed: undefined } : speed === 1 ? { mode: 'play', speed: undefined } : { mode: 'slow', speed })
                      }}>
                        <option value="learn">Aprender, sem tempo</option>
                        {SPEEDS.map((s) => <option key={s} value={String(s)}>{s === 1 ? 'Andamento normal' : `No ritmo, a ${s * 100}%`}</option>)}
                      </select>
                    </label>
                  )}
                  {b.kind === 'drill' && canPace(b.ref, instrument) && (
                    <label className="field"><span>Como tocar</span>
                      <select value={b.tempo ?? 0} onChange={(e) => patch(i, { tempo: Number(e.target.value) || undefined })}>
                        <option value={0}>{drillById(b.ref).rhythm ? 'No meu degrau de andamento' : 'No meu passo'}</option>
                        {temposOf(drillById(b.ref)).map((t) => <option key={t} value={t}>{`Com metrônomo, a ${t} bpm`}</option>)}
                      </select>
                    </label>
                  )}
                  {(b.kind === 'song' || b.kind === 'drill') && (
                    <label className="field"><span>Repetições</span>
                      <select value={b.reps ?? 0} onChange={(e) => patch(i, { reps: Number(e.target.value) || undefined })}>
                        <option value={0}>Até acabar o tempo</option>
                        {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n} value={n}>{n === 1 ? '1 vez' : `${n} vezes`}</option>)}
                      </select>
                    </label>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ol>
      {gone && <p className="undo" role="status"><span>{describeBlock(gone.block).title} saiu do treino.</span><button className="quiet" onClick={() => { setBlocks(blocks.toSpliced(gone.at, 0, gone.block)); setGone(null) }}>Desfazer</button></p>}
      {blocks.length < MAX_BLOCKS && (
        <section className="tray">
          <h2>Adicionar bloco</h2>
          <ul>{KINDS(inst).map((k) => <li key={k}><button onClick={() => add(k)}><Prop of={k} size="full" /><strong>{KIND_NAME[k]}</strong></button></li>)}</ul>
        </section>
      )}
      <div className="actions">
        <button className="primary" disabled={!blocks.length} onClick={() => { save(); onStart(planOf(name.trim(), blocks)) }}>Salvar e começar{total > 0 && `, ${minutes(Math.max(60, Math.round(total / 60) * 60))}`}</button>
        <button className="quiet" disabled={!blocks.length} onClick={() => { save(); back() }}>Salvar</button>
        {from.id && <button className="quiet" disabled={!blocks.length} onClick={() => { finish(); saveWorkout({ id: crypto.randomUUID(), name: `${name.trim() || 'Meu treino'} (cópia)`, instrument: inst, blocks }); back() }}>Duplicar</button>}
        {from.id && <button className="quiet" onClick={() => { if (confirm(`Apagar “${from.name || 'Meu treino'}”?`)) { finish(); removeWorkout(from.id!); back() } }}>Apagar</button>}
      </div>
    </main>
  )
}
