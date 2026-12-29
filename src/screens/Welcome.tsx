import { Back } from '../components/Back.tsx'
import { useEffect, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { loadBank, WINDS } from '../audio/bank.ts'
import { Enter } from '../components/Enter.tsx'
import { sing } from '../components/sing.ts'
import { HarpPicker } from '../components/HarpPicker.tsx'
import { Party } from '../components/Party.tsx'
import { Scene } from '../components/Photo.tsx'
import { Logo } from '../components/Shell.tsx'
import { Showcase, SHOWCASE_EDGE } from '../components/Showcase.tsx'
import { INSTRUMENT_IDS, INSTRUMENTS, type InstrumentId } from '../music/instrument.ts'
import { playsOf } from '../music/plays.ts'
import { FollowStage } from '../practice/FollowStage.tsx'
import { MicGate } from '../practice/mic.tsx'
import { back, go, swap, useRoute } from '../router.ts'
import { useAccount } from '../store/account.tsx'
import { cameBack } from '../store/enter.ts'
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
  const { info } = useAccount()
  // Cada passo é um endereço: o voltar do aparelho volta um passo, em vez de fechar o app.
  const [page, at] = useRoute()
  const step = page === 'comecar' && (at === 'pronto' || at === 'tocar' || at === 'fim') ? at : 'escolher'
  // Os três sons chegam enquanto a pessoa lê a tela: o primeiro toque já sai com o instrumento de verdade.
  useEffect(() => WINDS.forEach((id) => void loadBank(id)), [])
  const first = FIRST[inst.id]
  const tall = matchMedia('(orientation: landscape)').matches
  const notes = useMemo(() => playsOf(inst, first.notes).map((n, i) => ({ ...n, start: i, beats: 1 })), [inst, first])
  /** Pular tudo não é tocar: a tela final só comemora o que foi ouvido. */
  const [played, setPlayed] = useState(true)
  const enter = () => {
    set({ welcomed: true })
    // Desfaz os passos daqui: o voltar do aparelho não passa de novo por eles.
    back(step === 'pronto' ? 1 : 2)
    scrollTo({ top: 0, behavior: 'instant' })
  }

  // A foto tocada cresce até virar o cartaz da próxima tela.
  const choose = (id: InstrumentId, from: Element) => {
    void sing(id)
    const next = () => new Promise<void>((ok) => {
      flushSync(() => set({ instrument: id }))
      addEventListener('hashchange', () => ok(), { once: true })
      go('comecar/pronto')
    })
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return void next()
    const photo = from.querySelector<HTMLElement>('.scene')
    if (photo) photo.style.viewTransitionName = 'estrela'
    document.documentElement.dataset.nav = 'open'
    document.startViewTransition(next).ready.catch(() => undefined)
  }

  if (step === 'tocar') {
    return (
      <MicGate onLeave={back} instead={{ label: 'Entrar sem microfone', go: enter }}>
        {(mic) => (
          <FollowStage
            mic={mic} inst={inst} notes={notes} beat={0.65} tip={first.tip}
            header={<Back />}
            onDone={(o) => {
              setPlayed((o.played ?? 0) > 0)
              swap('comecar/fim')
            }}
          />
        )}
      </MicGate>
    )
  }
  if (step === 'fim') {
    return (
      <main className="calibrate velvet">
        {played && <Party pieces={70} />}
        <h1>{played ? `Você acabou de tocar “${first.tune}”` : `“${first.tune}” fica para já, já`}</h1>
        <p>{played ? 'É o começo da sua primeira música. O coach já preparou um treino para continuar daqui.' : 'Não ouvi nenhuma nota desta vez, e tudo bem. O treino começa do zero e volta a este trecho com calma.'}</p>
        <button className="primary" onClick={enter}>Ver o meu treino</button>
      </main>
    )
  }
  if (step === 'escolher') {
    return (
      <main className="hello">
        <header>
          <Logo />
          <h1>Toque, que eu escuto.</h1>
          <p>Escolha o seu instrumento. Em dois minutos você toca o começo de uma música.</p>
          {info?.ready && !info.person && <div className="hello-enter"><Enter className="quiet">Já tenho conta</Enter></div>}
          {cameBack && <p className="hint" role="status">{cameBack}</p>}
        </header>
        <div className="bands">
          {INSTRUMENT_IDS.map((id) => (
            <button key={id} className="band" data-of={id} style={{ background: SHOWCASE_EDGE[id] }} onClick={(e) => choose(id, e.currentTarget)}>
              <Scene of={id} tall={tall} />
              <strong>{INSTRUMENTS[id].name}</strong>
              <span>{FIRST[id].say}</span>
            </button>
          ))}
        </div>
      </main>
    )
  }
  return (
    <main className="home field-band" style={{ background: SHOWCASE_EDGE[inst.id] }}>
      <Showcase of={inst.id} view="hero" />
      <section className="hero">
        <Back label="Escolher outro instrumento" onClick={back} />
        <h1>{INSTRUMENTS[inst.id].name}</h1>
        <p className="lead">Você vai tocar o começo de “{first.tune}”. O resto a gente ajusta depois.</p>
      </section>
      <section className="picker paper">
        <Which settings={settings} set={set} />
        <button className="primary" onClick={() => go('comecar/tocar')}>Tocar as primeiras notas</button>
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
