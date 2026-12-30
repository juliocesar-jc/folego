import { useEffect, useMemo, useRef, useState } from 'react'
import { getAudio } from '../audio/context.ts'
import { playNotes, type Player } from '../audio/synth.ts'
import { exit } from '../audio/volume.ts'
import { Icon } from '../components/Icon.tsx'
import { playOf, usesFlats, type Instrument } from '../music/instrument.ts'
import { noteName } from '../music/notes.ts'
import { nameOf, type Clima, type Key } from './climas.ts'
import { Drum } from './Drum.tsx'
import type { EchoResult } from './Echo.tsx'
import type { FreeResult } from './Free.tsx'
import { levelName, TOP, type Ground } from './phrases.ts'
import { download } from './tape.ts'

/** Do começo da frase, o que cabe na tela e na memória. */
const SHOWN = 10

const minutes = (s: number) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min${Math.round(s % 60) ? ` ${Math.round(s % 60)} s` : ''}`)
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

interface Again { onAgain: () => void; onLeave: () => void }

export function FreeEnding({ result, clima, tuning, bpm, inst, phones, onAgain, onLeave }: { result: FreeResult; clima: Clima; tuning: Key; bpm: number; inst: Instrument; phones: boolean } & Again) {
  const { summary: s, seconds, recording } = result
  const [playing, setPlaying] = useState(-1)
  const player = useRef<Player | null>(null)
  useEffect(() => () => player.current?.stop(), [])
  const phrase = s?.phrase.slice(0, SHOWN) ?? []
  const cross = tuning.position === 2
  const labels = phrase.map((n) => playOf(inst, n.midi, cross))
  const hear = async () => {
    if (player.current) return player.current.stop()
    const context = await getAudio()
    const beat = 60 / bpm
    const zero = phrase[0]!.from
    player.current = playNotes(context, phrase.map((n) => ({ midi: n.midi, from: (n.from - zero) * beat, seconds: Math.max(0.12, (n.to - n.from) * beat) })), (i) => {
      setPlaying(i)
      if (i < 0) player.current = null
    })
  }
  const { strong } = s ?? { strong: { sounding: 0, landed: 0 } }
  const heard = !!s?.notes
  return (
    <main className="play jam-room ending">
      <div className="jam-stage">
        <Drum marks={clima.bars.map((b) => nameOf(b, tuning.tonic, clima.bars[0]!))} at={null} big={minutes(seconds)} small={s?.turns ? count(s.turns, 'volta', 'voltas') : null} {...(heard ? { heat: s!.bars } : {})} />
        <div className="ending-side">
          <h1>{!s ? 'A banda agradece' : !heard ? 'Não ouvi notas suas desta vez' : phones ? `Você tocou ${count(s.notes, 'nota', 'notas')}` : 'Bom som'}</h1>
          {heard && phrase.length > 1 && (
            <section className="ending-phrase">
              <p>{s!.phrase.length > SHOWN ? `Sua frase mais comprida teve ${s!.phrase.length} notas. Começou assim:` : `Sua frase mais comprida, ${s!.phrase.length} notas de um fôlego:`}</p>
              <ol>{labels.map((p, i) => <li key={i} className={`${p?.tone ?? ''} ${i === playing ? 'now' : ''}`}>{p?.label ?? '?'}</li>)}</ol>
              <button className="quiet" onClick={() => void hear()}><Icon name={playing >= 0 ? 'pause' : 'play'} fill />{playing >= 0 ? 'Parar' : 'Ouvir a frase'}</button>
            </section>
          )}
          {heard && phones && (
            <ul className="ending-facts">
              {strong.sounding >= 4 && <li><strong>{strong.landed} de {strong.sounding}</strong> vezes a nota do tempo forte era do acorde.</li>}
              {!!s!.favourites.length && <li>Você voltou mais para <strong>{s!.favourites.map((m) => noteName(m, usesFlats(inst)).name).filter((n, i, all) => all.indexOf(n) === i).join(', ').replace(/, ([^,]*)$/, ' e $1')}</strong>.</li>}
            </ul>
          )}
          {heard && !phones && <p className="hint">Sem fone, a banda pode se misturar com as suas notas, então não faço conta. Com fone, eu mostro onde você pousou.</p>}
          {recording && <Recorded audio={recording} name={`${clima.name}, ${new Date().toLocaleDateString('en-CA')}`} />}
          <div className="actions">
            <button className="primary" onClick={onAgain}>Tocar de novo</button>
            <button className="quiet" onClick={onLeave}>Mudar o clima</button>
          </div>
        </div>
      </div>
    </main>
  )
}

function Recorded({ audio, name }: { audio: Blob; name: string }) {
  const url = useMemo(() => URL.createObjectURL(audio), [audio])
  const [on, setOn] = useState(false)
  const sound = useRef<HTMLAudioElement>(null)
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  /** O tocador do navegador tem saída própria: ligado aqui, ele obedece ao volume do app. */
  const wired = useRef(false)
  const play = async () => {
    const context = await getAudio()
    const player = sound.current
    if (!player) return
    if (!wired.current) {
      wired.current = true
      context.createMediaElementSource(player).connect(exit(context))
    }
    await player.play().catch(() => setOn(false))
  }
  return (
    <section className="ending-tape" aria-label="Sua gravação">
      <audio ref={sound} src={url} onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => setOn(false)} />
      <button className="quiet" onClick={() => (on ? sound.current?.pause() : void play())}><Icon name={on ? 'pause' : 'play'} fill />{on ? 'Pausar' : 'Ouvir a gravação'}</button>
      <button className="quiet" onClick={() => download(audio, name)}><Icon name="download" />Baixar</button>
      <p className="hint">Ela some quando você sair desta tela.</p>
    </section>
  )
}

export function EchoEnding({ result: r, ground, own, onAgain, onLeave }: { result: EchoResult; ground: Ground; own: boolean } & Again) {
  const rose = r.top > 1 && r.level === r.top
  return (
    <main className="play jam-room ending">
      <div className="jam-stage">
        <Drum marks={Array.from({ length: TOP }, (_, i) => String(i + 1))} at={null} heat={Array.from({ length: TOP }, (_, i) => (i < r.level ? 1 : 0))} big={r.phrases ? `${r.good} de ${r.phrases}` : 'Até já'} small={r.phrases ? 'frases' : null} />
        <div className="ending-side">
          <h1>{!r.phrases ? 'Nenhuma frase desta vez' : own ? 'Boa conversa' : r.good === r.phrases ? 'Você devolveu todas' : r.good ? `Você devolveu ${count(r.good, 'frase', 'frases')}` : 'O ouvido está esquentando'}</h1>
          {!!r.phrases && (
            <ul className="ending-facts">
              {!own && r.first > 0 && <li><strong>{r.first}</strong> {r.first === 1 ? 'saiu' : 'saíram'} de primeira.</li>}
              <li>{rose ? 'Você chegou ao' : 'Você parou no'} <strong>nível {r.level}</strong>: {levelName(r.level, ground).toLowerCase()}.</li>
              {!r.good && <li>Ligue “Mostrar notas” e siga o desenho nas primeiras.</li>}
            </ul>
          )}
          <div className="actions">
            <button className="primary" onClick={onAgain}>Mais frases</button>
            <button className="quiet" onClick={onLeave}>Voltar às escolhas</button>
          </div>
        </div>
      </div>
    </main>
  )
}
