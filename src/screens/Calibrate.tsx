import { useEffect, useState } from 'react'
import { Back } from '../components/Back.tsx'
import type { Microphone } from '../audio/microphone.ts'

/** Acima disto, o ruído do lugar já se confunde com notas fracas. */
const NOISY = 0.012

export function Calibrate({ mic, onDone, onLeave }: { mic: Microphone; onDone: () => void; onLeave: () => void }) {
  const [noisy, setNoisy] = useState(false)
  const [round, setRound] = useState(0)

  useEffect(() => {
    let active = true
    setNoisy(false)
    void mic.measureNoise().then((noise) => {
      if (!active) return
      if (noise > NOISY) setNoisy(true)
      else onDone()
    })
    return () => {
      active = false
    }
  }, [mic, round, onDone])

  return (
    <main className="calibrate velvet">
      <Back onClick={onLeave} />
      <div className={`breath ${noisy ? 'still' : ''}`} aria-hidden="true"><i /><i /><i /></div>
      {noisy ? (
        <>
          <h1>Está um pouco barulhento aqui</h1>
          <p>Se puder, desligue a TV ou o ventilador. Também dá para continuar assim, com mais chance de erro.</p>
          <div className="actions">
            <button className="primary" onClick={() => setRound((r) => r + 1)}>Medir de novo</button>
            <button className="quiet" onClick={onDone}>Continuar assim</button>
          </div>
        </>
      ) : (
        <>
          <h1>Respire fundo e fique em silêncio</h1>
          <p>Estou medindo o som do lugar. Leva dois segundos.</p>
        </>
      )}
    </main>
  )
}
