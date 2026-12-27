import { useMemo, useState } from 'react'
import { HarpPicker } from '../components/HarpPicker.tsx'
import { Photo } from '../components/Photo.tsx'
import { Logo } from '../components/Shell.tsx'
import { buildInstrument } from '../music/instrument.ts'
import { playsOf } from '../music/plays.ts'
import { FollowStage } from '../practice/FollowStage.tsx'
import { MicGate } from '../practice/mic.tsx'
import { useStore } from '../store/store.tsx'

/** Começo de "When the Saints Go Marching In". */
const FIRST = '4 5 -5 6'

/** Primeira vez: tocar logo, configurar depois. */
export function Welcome() {
  const { settings, set } = useStore()
  const [step, setStep] = useState<'hello' | 'play' | 'done'>('hello')
  const inst = useMemo(() => buildInstrument('gaita', settings), [settings])
  const notes = useMemo(() => playsOf(inst, FIRST).map((n, i) => ({ ...n, start: i, beats: 1 })), [inst])

  if (step === 'play') {
    return (
      <MicGate>
        {(mic) => (
          <FollowStage
            mic={mic} inst={inst} notes={notes} beat={0.65}
            tip="Sopre no furo 4, que está aceso. Eu espero por você."
            header={<button className="quiet" onClick={() => set({ welcomed: true })}>Sair</button>}
            onDone={() => setStep('done')}
          />
        )}
      </MicGate>
    )
  }
  if (step === 'done') {
    return (
      <main className="calibrate velvet">
        <h1>Você acabou de tocar “Oh, when the saints”</h1>
        <p>É o começo da sua primeira música. O coach já preparou um treino para continuar daqui.</p>
        <button className="primary" onClick={() => set({ welcomed: true })}>Ver o meu treino</button>
      </main>
    )
  }
  return (
    <main className="home field-band">
      <section className="hero">
        <Logo />
        <h1>Toque, que eu escuto.</h1>
        <p className="lead">Em dois minutos você toca o começo de uma música. O resto a gente ajusta depois.</p>
        <div className="hero-photo"><Photo of="gaita" /></div>
      </section>
      <section className="picker paper">
        <h2 id="pick">Qual gaita está com você?</h2>
        <p className="hint">A letra vem gravada na tampa. Para começar, a em Dó (C) é a mais prática.</p>
        <HarpPicker value={settings.harp} onPick={(k) => set({ harp: k })} labelledBy="pick" />
        <button className="primary" onClick={() => setStep('play')}>Tocar as primeiras notas</button>
        <button className="quiet" onClick={() => set({ welcomed: true })}>Ir direto para o app</button>
        <p className="hint">O som é analisado aqui no aparelho e nunca é enviado.</p>
      </section>
    </main>
  )
}
