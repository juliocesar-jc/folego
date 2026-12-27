import { useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { sing, Star } from '../components/Breath.tsx'
import { HarpPicker } from '../components/HarpPicker.tsx'
import { Icon } from '../components/Icon.tsx'
import { Party } from '../components/Party.tsx'
import { Photo } from '../components/Photo.tsx'
import { Logo } from '../components/Shell.tsx'
import { INSTRUMENT_IDS, INSTRUMENTS, type InstrumentId } from '../music/instrument.ts'
import { playsOf } from '../music/plays.ts'
import { FollowStage } from '../practice/FollowStage.tsx'
import { MicGate } from '../practice/mic.tsx'
import type { Settings } from '../store/db.ts'
import { useStore } from '../store/store.tsx'

/** O primeiro trecho de cada instrumento: poucas notas, todas fáceis de tirar, e uma melodia que a pessoa reconhece. */
const FIRST: Record<InstrumentId, { say: string; notes: string; tune: string; tip: string }> = {
  gaita: { say: 'Cabe no bolso e já soa bonito', notes: '4 5 -5 6', tune: 'Oh, when the saints', tip: 'Sopre no furo 4, que está aceso. Eu espero por você.' },
  flauta: { say: 'Sopro leve, um dedo por vez', notes: 'B5 A5 G5 A5 B5 B5 B5', tune: 'Mary had a little lamb', tip: 'Tampe o furo de trás e o primeiro da frente, e sopre bem de leve. Eu espero por você.' },
  escaleta: { say: 'Um piano que respira', notes: 'C4@1 E4@3 F4@4 G4@5', tune: 'Oh, when the saints', tip: 'Sopre no bocal e aperte o Dó com o polegar. Eu espero por você.' },
}

/** Primeira vez: escolher o instrumento, tocar logo e configurar depois. */
export function Welcome() {
  const { settings, set, instrument: inst } = useStore()
  const [step, setStep] = useState<'choose' | 'ready' | 'play' | 'done'>('choose')
  const first = FIRST[inst.id]
  const notes = useMemo(() => playsOf(inst, first.notes).map((n, i) => ({ ...n, start: i, beats: 1 })), [inst, first])
  const enter = () => set({ welcomed: true })

  // A foto tocada cresce até virar o cartaz da próxima tela.
  const choose = (id: InstrumentId, from: Element) => {
    void sing(id)
    const next = () => flushSync(() => { set({ instrument: id }); setStep('ready') })
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return next()
    const photo = from.querySelector<HTMLElement>('.photo')
    if (photo) photo.style.viewTransitionName = 'estrela'
    document.documentElement.dataset.nav = 'open'
    document.startViewTransition(next).ready.catch(() => undefined)
  }

  if (step === 'play') {
    return (
      <MicGate>
        {(mic) => (
          <FollowStage
            mic={mic} inst={inst} notes={notes} beat={0.65} tip={first.tip}
            header={<button className="quiet" onClick={enter}>Sair</button>}
            onDone={() => setStep('done')}
          />
        )}
      </MicGate>
    )
  }
  if (step === 'done') {
    return (
      <main className="calibrate velvet">
        <Party pieces={70} />
        <h1>Você acabou de tocar “{first.tune}”</h1>
        <p>É o começo da sua primeira música. O coach já preparou um treino para continuar daqui.</p>
        <button className="primary" onClick={enter}>Ver o meu treino</button>
      </main>
    )
  }
  if (step === 'choose') {
    return (
      <main className="hello">
        <header>
          <Logo />
          <h1>Toque, que eu escuto.</h1>
          <p>Escolha o seu instrumento. Em dois minutos você toca o começo de uma música.</p>
        </header>
        <div className="bands">
          {INSTRUMENT_IDS.map((id) => (
            <button key={id} className={`band ${id}`} onClick={(e) => choose(id, e.currentTarget)}>
              <Photo of={id} />
              <strong>{INSTRUMENTS[id].name}</strong>
              <span>{FIRST[id].say}</span>
            </button>
          ))}
        </div>
      </main>
    )
  }
  return (
    <main className="home field-band">
      <section className="hero">
        <button className="round" aria-label="Escolher outro instrumento" onClick={() => setStep('choose')}><Icon name="back" /></button>
        <h1>{INSTRUMENTS[inst.id].name}</h1>
        <p className="lead">Você vai tocar o começo de “{first.tune}”. O resto a gente ajusta depois.</p>
        <Star of={inst.id} />
      </section>
      <section className="picker paper">
        <Which settings={settings} set={set} />
        <button className="primary" onClick={() => setStep('play')}>Tocar as primeiras notas</button>
        <button className="quiet" onClick={enter}>Ir direto para o app</button>
        <p className="hint">O som é analisado aqui no aparelho e nunca é enviado.</p>
      </section>
    </main>
  )
}

/** A única pergunta que muda as notas: qual modelo está na mão. */
function Which({ settings, set }: { settings: Settings; set: (s: Partial<Settings>) => void }) {
  if (settings.instrument === 'gaita') {
    return (
      <>
        <h2 id="pick">Qual gaita está com você?</h2>
        <p className="hint">A letra vem gravada na tampa. Para começar, a em Dó (C) é a mais prática.</p>
        <HarpPicker value={settings.harp} onPick={(harp) => set({ harp })} labelledBy="pick" />
      </>
    )
  }
  const flute = settings.instrument === 'flauta'
  const options = flute
    ? [{ on: settings.flute === 'german', pick: { flute: 'german' as const }, name: 'Germânica', text: 'O quinto furo da frente é menor que o quarto' }, { on: settings.flute === 'baroque', pick: { flute: 'baroque' as const }, name: 'Barroca', text: 'O quinto furo da frente é maior que o quarto' }]
    : [{ on: settings.keys === 32, pick: { keys: 32 as const }, name: '32 teclas', text: 'A mais comum, do Fá ao Dó' }, { on: settings.keys === 37, pick: { keys: 37 as const }, name: '37 teclas', text: 'Um pouco mais larga, do Fá ao Fá' }]
  return (
    <>
      <h2 id="pick">{flute ? 'Qual é a sua flauta?' : 'Quantas teclas ela tem?'}</h2>
      <p className="hint">{flute ? 'Compare o quarto e o quinto furos da frente, contando de cima.' : 'Conte as brancas e as pretas. Dá para mudar depois em Ajustes.'}</p>
      <div className="which" role="radiogroup" aria-labelledby="pick">
        {options.map((o) => (
          <label key={o.name} className="harp-card">
            <input type="radio" name="which" checked={o.on} onChange={() => set(o.pick)} />
            <strong>{o.name}</strong>
            <span>{o.text}</span>
          </label>
        ))}
      </div>
    </>
  )
}
