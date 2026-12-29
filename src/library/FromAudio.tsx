import { Back } from '../components/Back.tsx'
import { useEffect, useState } from 'react'
import { hearIt } from '../audio/hear.ts'
import type { Written } from '../audio/written.ts'
import { Icon } from '../components/Icon.tsx'
import { decode } from '../import/audio.ts'
import { ImportError } from '../import/tune.ts'
import type { Song } from '../music/song.ts'
import type { About, Draft } from './draft.ts'
import { HeardStage } from './HeardStage.tsx'
import type { Recording } from './recording.ts'
import './cantar.css'

interface Props {
  file: File
  about: About
  onSing: () => void
  onOther: () => void
  onWatch: (song: Song) => void
  onEdit: (draft: Draft) => void
}

type State = { at: 'hearing'; done: number } | { at: 'heard'; written: Written; cut: boolean; audio: Recording } | { at: 'failed'; why: string }

const ADVICE = {
  silence: 'Não achei nenhuma melodia clara neste áudio. Funciona bem com uma voz ou um instrumento sozinho.',
  short: 'Achei poucas notas neste áudio. Escolha um trecho mais longo.',
  mixed: 'Este áudio tem vários sons ao mesmo tempo, como em uma faixa com banda, e não consigo separar a melodia. Funciona bem com uma voz ou um instrumento sozinho.',
  unsteady: 'A altura muda o tempo todo neste áudio e as notas sairiam erradas. Tente uma gravação mais limpa.',
}

/** Um áudio que a pessoa já tem. É aberto e lido aqui mesmo, sem envio. */
export default function FromAudio({ file, about, onSing, onOther, onWatch, onEdit }: Props) {
  const [state, setState] = useState<State>({ at: 'hearing', done: 0 })
  useEffect(() => {
    let on = true
    let cancel = () => {}
    const read = async () => {
      const { samples, rate, cut } = await decode(file)
      if (!on) return
      const audio = { samples: samples.slice(), rate }
      const job = hearIt({ samples, rate }, (done) => on && setState({ at: 'hearing', done }))
      cancel = job.cancel
      const written = await job.result
      if (on) setState({ at: 'heard', written, cut, audio })
    }
    read().catch((e: unknown) => on && setState({ at: 'failed', why: e instanceof ImportError ? e.message : 'A leitura parou no meio deste áudio.' }))
    return () => {
      on = false
      cancel()
    }
  }, [file])

  const other = <button className="quiet" onClick={onOther}><Icon name="file" />Escolher outro</button>
  const sing = <button className="primary" onClick={onSing}><Icon name="mic" />Cantar a melodia</button>
  const good = state.at === 'heard' && state.written.trust >= 0.5
  return (
    <main className="play sing">
      <header className="bar">
        <Back onClick={onOther} />
        <span className="chip">{about.title || file.name}</span>
      </header>
      {state.at === 'hearing' && (
        <div className="sing-center" role="status">
          <h1>Procurando a melodia</h1>
          <p>O áudio é lido neste aparelho.</p>
          <span className="sing-progress"><i style={{ scale: `${Math.max(0.02, state.done)} 1` }} /></span>
        </div>
      )}
      {state.at === 'heard' && (
        <HeardStage written={state.written} audio={state.audio} origin="Tirada de um áudio seu" about={about} fallback={file.name.replace(/\.[^.]+$/, '')} advice={ADVICE}
          {...(state.cut ? { note: 'Li só os quatro primeiros minutos.' } : {})} again={good ? other : <>{sing}{other}</>} onWatch={onWatch} onEdit={onEdit} />
      )}
      {state.at === 'failed' && (
        <div className="sing-center">
          <h1>Não abri este áudio</h1>
          <p role="alert">{state.why}</p>
          <div className="actions">{sing}{other}</div>
        </div>
      )}
    </main>
  )
}
