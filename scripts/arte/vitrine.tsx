// Prova da vitrine fora das telas: /scripts/arte/vitrine.html?i=flauta com `npm run dev`.
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/wdth.css'
import '../../src/styles.css'
import { Showcase, SHOWCASE_EDGE } from '../../src/components/Showcase.tsx'
import type { InstrumentId } from '../../src/music/instrument.ts'

const ALL: InstrumentId[] = ['gaita', 'flauta', 'escaleta']
const css = `
.prova { position: relative; isolation: isolate; overflow: clip; padding: 2rem 5vw; margin-bottom: 1rem; display: grid; align-content: end; gap: .8rem; justify-items: start; min-height: 640px; }
.prova.b { min-height: 360px; }
@media (orientation: landscape), (min-width: 900px) { .prova { min-height: min(34rem, 74dvh); align-content: center; } .prova.b { min-height: min(24rem, 56dvh); } .prova > :not(.showcase) { max-width: 47%; } }
.prova h1 { font-size: clamp(3.2rem, 1.8rem + 5.4vw, 7rem); font-weight: 900; font-stretch: 62%; line-height: .85; }`

function Page() {
  const [inst, setInst] = useState<InstrumentId>((new URLSearchParams(location.search).get('i') as InstrumentId) || 'gaita')
  document.documentElement.dataset.inst = inst
  return (
    <>
      <style>{css}</style>
      {(['hero', 'band'] as const).map((view) => (
        <section key={view} className={`prova field-band ${view[0]}`} style={{ background: SHOWCASE_EDGE[inst] }}>
          <Showcase of={inst} view={view} />
          <h1>Treino do dia</h1>
          <p>Lição nova: segurar e respirar. No fim, Ode à Alegria.</p>
          <div>{ALL.map((i) => <button key={i} className="primary" onClick={() => setInst(i)}>{i}</button>)}</div>
        </section>
      ))}
      <div style={{ height: '100vh' }} />
    </>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>)
