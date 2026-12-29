import { Fragment } from 'react'
import { bentNotes, buildHarp, HARP_KEYS, type Harp } from '../music/harmonica.ts'
import { flatOn, type Instrument } from '../music/instrument.ts'
import { noteName } from '../music/notes.ts'
import { fingering, type FluteSystem } from '../music/recorder.ts'
import { Pipe } from './FlutePlate.tsx'
import { keyPlaces } from './KeyPlate.tsx'
import { harpChords, keyboardChord, notesOf, PITCHES, scaleLine, type AtlasNote } from './notes.ts'
import { StaffLine } from './StaffLine.tsx'
import { CHORDS, QUALITIES, scaleById, spell } from './theory.ts'

/** Uma folha A4 para colar na parede. Só existe no papel: na tela fica escondida. */
export function PrintSheet({ inst }: { inst: Instrument }) {
  return (
    <div className="print-sheet" aria-hidden="true">
      {inst.id === 'gaita' ? <HarpSheet inst={inst} /> : inst.id === 'flauta' ? <FluteSheet inst={inst} system={inst.system} /> : <KeySheet inst={inst} />}
    </div>
  )
}

const Head = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <header><h1>{title}</h1><p>{children}</p><b>Fôlego</b></header>
)

const HOLES = Array.from({ length: 10 }, (_, i) => i + 1)
const nameOn = (harp: Harp, midi: number) => noteName(midi, harp.flats)

function HarpSheet({ inst }: { inst: Extract<Instrument, { id: 'gaita' }> }) {
  const { harp } = inst
  const all = [...harp.notes, ...bentNotes(harp)]
  const notes = notesOf(inst)
  // Na pauta, cada altura aparece uma vez, no furo mais fácil.
  const once = notes.filter((n, i) => notes.findIndex((m) => m.play.midi === n.play.midi) === i)
  const gap = 27.6
  const xs = once.map((_, i) => 58 + i * gap)
  return (
    <section className="page-a4 wide harp-sheet">
      <Head title={`Gaita em ${harp.label.name}`}>Laranja é soprar, azul é aspirar. Cada risco depois do número desce meio tom no bend. A letra “o” é overblow.</Head>
      <div className="paper-harp">
        {HOLES.map((h) => <b key={h} style={{ gridColumn: h }}>{h}</b>)}
        {all.map((n) => {
          const step = n.over ? 1 : n.bend ?? 0
          return (
            <div key={`${n.dir}${n.hole}${step}`} className={`${n.dir} ${step ? 'far' : ''}`} style={{ gridColumn: n.hole, gridRow: n.dir === 'blow' ? 3 - step : 5 + step }}>
              <strong>{noteName(n.midi, flatOn(harp, n, n.midi)).name}</strong><small>{n.dir === 'draw' ? '−' : ''}{n.hole}{n.over ? 'o' : "'".repeat(n.bend ?? 0)}</small>
            </div>
          )
        })}
      </div>
      <StaffLine notes={once.map((n) => n.spelled)} flute={false} xs={xs} width={58 + once.length * gap} below={96} label="">
        {once.map((n, i) => <g key={i} className="under" textAnchor="middle"><text x={xs[i]} y="78" className={n.play.tone}>{n.play.label}</text><text x={xs[i]} y="91">{n.spelled.name}</text></g>)}
      </StaffLine>
      <div className="paper-row">
        <table>
          <caption>As sete gaitas</caption>
          <thead><tr><td /><td />{HOLES.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>
            {HARP_KEYS.map((k) => {
              const h = buildHarp(k)
              return (['blow', 'draw'] as const).map((dir) => (
                <tr key={k + dir} className={`${dir} ${k === harp.key ? 'this' : ''}`}>
                  {dir === 'blow' && <th rowSpan={2} scope="rowgroup">{h.label.name}</th>}
                  <td>{dir === 'blow' ? 'sopra' : 'aspira'}</td>
                  {h.notes.filter((n) => n.dir === dir).map((n) => <td key={n.hole}>{nameOn(h, n.midi).name}</td>)}
                </tr>
              ))
            })}
          </tbody>
        </table>
        <div className="paper-notes">
          <h2>Acordes prontos</h2>
          <dl>
            {harpChords(harp).map((c) => (
              <Fragment key={c.id}><dt>{c.name}</dt><dd className={c.dir}>{c.places.map(([a, b]) => `${c.dir === 'draw' ? '−' : ''}${Array.from({ length: b - a + 1 }, (_, i) => a + i).join(b > 9 ? ' ' : '')}`).join('  ')}</dd></Fragment>
            ))}
          </dl>
          <h2>Posições</h2>
          <dl>
            {[[1, 0, '4 soprado', 'canções'], [2, 7, '2 aspirado', 'blues e folk'], [3, 2, '4 aspirado', 'tons menores']].map(([n, up, where, use]) => (
              <Fragment key={n}><dt>{n}ª, em {nameOn(harp, harp.notes[0]!.midi + Number(up)).name}</dt><dd>começa no {where}, para {use}</dd></Fragment>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

function FluteRow({ notes, system }: { notes: AtlasNote[]; system: FluteSystem }) {
  // Cada nota da pauta fica exatamente em cima da sua flauta.
  const cell = 46
  const xs = notes.map((_, i) => 62 + cell * (i + 0.5))
  const width = 62 + cell * notes.length
  return (
    <div className="paper-flutes" style={{ '--clef': `${(62 / width) * 100}%`, '--n': notes.length } as React.CSSProperties}>
      <StaffLine notes={notes.map((n) => n.spelled)} flute xs={xs} width={width} label="" />
      <ol>
        {notes.map((n) => {
          const twin = n.spelled.sign ? spell(n.play.midi, n.spelled.sign > 0) : null
          return <li key={n.play.midi} className={twin ? 'altered' : ''}><Pipe shape={fingering(system, n.play.midi)!} long={1.3} /><strong>{n.spelled.name}</strong><small>{twin ? twin.name : n.spelled.cipher}</small></li>
        })}
      </ol>
    </div>
  )
}

function FluteSheet({ inst, system }: { inst: Instrument; system: FluteSystem }) {
  const notes = notesOf(inst)
  return (
    <section className="page-a4 tall flute-sheet">
      <Head title={`Flauta doce ${system === 'german' ? 'germânica' : 'barroca'}`}>Furo cheio, dedo em cima. O círculo ao lado é o polegar, atrás: pela metade, só uma fresta.</Head>
      <FluteRow notes={notes.slice(0, 14)} system={system} />
      <FluteRow notes={notes.slice(14)} system={system} />
      <p className="paper-foot">{system === 'german'
        ? 'Germânica: o Fá grave sai com quatro dedos e o polegar. Se na sua ele soar alto, ela é barroca: troque nos ajustes do app.'
        : 'Barroca: o Fá grave é cruzado, com o 5 aberto. Se na sua ele soar baixo, ela é germânica: troque nos ajustes do app.'} A flauta soprano soa uma oitava acima do que está escrito.</p>
    </section>
  )
}

function KeySheet({ inst }: { inst: Instrument }) {
  const notes = notesOf(inst)
  const places = keyPlaces(notes.map((n) => n.play.midi))
  const whites = places.filter((p) => !p.black).length
  // A pauta tem a largura do teclado: a nota fica em cima da tecla. A clave sobra para fora, à esquerda.
  const [left, per] = [54, 46]
  const xs = places.map((p) => left + (p.left + p.width / 2) * per + (p.black ? 3 : 0))
  const width = left + whites * per
  const hand = new Map(scaleLine(inst, 0, scaleById('maior')).notes.map((n) => [n.midi, n.finger]))
  return (
    <section className="page-a4 wide key-sheet">
      <Head title={`Escaleta de ${notes.length} teclas`}>Cada nota está na pauta logo acima da sua tecla. Os números são os dedos da mão direita, do polegar (1) ao mínimo (5): no teclado, a escala de Dó; embaixo, os acordes.</Head>
      <div className="paper-keys" style={{ '--clef': `${(left / width) * 100}%` } as React.CSSProperties}>
        <StaffLine notes={notes.map((n) => n.spelled)} flute={false} xs={xs} width={width} label="" />
        <div className="paper-bed">
          {[false, true].map((black) => notes.map((n, i) => {
            const p = places[i]!
            const twin = black ? spell(n.play.midi, true) : null
            return p.black === black && (
              <div key={i} className={black ? 'black' : 'white'} style={{ left: `${(p.left / whites) * 100}%`, width: `${(p.width / whites) * 100}%` }}>
                {hand.has(n.play.midi) && <i>{hand.get(n.play.midi)}</i>}
                <strong>{n.spelled.name}</strong><small>{twin ? twin.name : n.spelled.cipher}</small>
              </div>
            )
          }))}
        </div>
      </div>
      <div className="paper-chords">
        {QUALITIES.map((q) => PITCHES.map((pc) => {
          const { notes: line, spelled } = keyboardChord(inst, pc, q)
          return <figure key={q + pc}><MiniKeys voices={line.at(-1)!.chord!} /><figcaption>{spelled[0]!.cipher}{CHORDS[q].sign}</figcaption></figure>
        }))}
      </div>
    </section>
  )
}

/** Um pedaço do teclado, com as teclas do acorde pintadas e o dedo de cada uma. */
function MiniKeys({ voices }: { voices: { midi: number; finger?: number }[] }) {
  // Dez brancas a partir de Dó ou de Fá: cabe qualquer um, e as teclas ficam grandes.
  const from = voices[0]!.midi < 65 ? 60 : 65
  const midis = Array.from({ length: 17 }, (_, i) => from + i)
  const places = keyPlaces(midis)
  const draw = (black: boolean) => midis.map((m, i) => {
    const p = places[i]!
    const on = voices.find((v) => v.midi === m)
    if (p.black !== black) return null
    return (
      <g key={m} className={`${black ? 'b' : 'w'} ${on ? 'on' : ''}`}>
        <rect x={p.left * 10} y="0" width={p.width * 10} height={black ? 26 : 42} />
        {on && <text x={(p.left + p.width / 2) * 10} y={black ? 23 : 38.5} textAnchor="middle">{on.finger}</text>}
      </g>
    )
  })
  return <svg viewBox="-0.5 -0.5 101 43">{draw(false)}{draw(true)}</svg>
}
