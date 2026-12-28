import type { Microphone } from '../audio/microphone.ts'
import { Icon } from '../components/Icon.tsx'
import { AttackStage } from '../lab/AttackStage.tsx'
import { BendStage } from '../lab/BendStage.tsx'
import type { Technique } from '../lab/TechniqueCheck.tsx'
import { VibratoStage } from '../lab/VibratoStage.tsx'
import type { Instrument } from '../music/instrument.ts'
import { MicGate } from '../practice/mic.tsx'
import { useWakeLock } from '../practice/wakelock.ts'
import { back, swap } from '../router.ts'
import { usePracticeClock, useStore } from '../store/store.tsx'
import '../lab/lab.css'
import './tools.css'

const TABS: { id: Technique; name: string }[] = [
  { id: 'bend', name: 'Bend' },
  { id: 'vibrato', name: 'Vibrato' },
  { id: 'articulacao', name: 'Articulação' },
]

/** O que o ouvido de quem começa ainda não separa: o fundo do bend, a onda do vibrato, o corte da língua. */
export function SoundLab({ tab }: { tab: string | undefined }) {
  const { instrument: inst } = useStore()
  // Bend é da palheta da gaita. A flauta e a escaleta começam pelo vibrato.
  const tabs = inst.id === 'gaita' ? TABS : TABS.filter((t) => t.id !== 'bend')
  const at = tabs.find((t) => t.id === tab) ?? tabs[0]!
  return <MicGate>{(mic) => <Open key={inst.id} mic={mic} inst={inst} tabs={tabs} at={at.id} />}</MicGate>
}

function Open({ mic, inst, tabs, at }: { mic: Microphone; inst: Instrument; tabs: typeof TABS; at: Technique }) {
  useWakeLock()
  usePracticeClock(false)
  return (
    <main className="play tool sound-lab">
      <header className="bar">
        <button className="round" aria-label="Voltar" onClick={back}><Icon name="close" /></button>
        <h1 className="chip">Laboratório do som</h1>
        <span className="grow" />
        <div className="segmented" role="group" aria-label="O que medir">
          {tabs.map((t) => <button key={t.id} aria-pressed={t.id === at} onClick={() => swap(`laboratorio/${t.id}`)}>{t.name}</button>)}
        </div>
      </header>
      {at === 'bend' && inst.id === 'gaita' && <BendStage mic={mic} harp={inst.harp} />}
      {at === 'vibrato' && <VibratoStage mic={mic} inst={inst} />}
      {at === 'articulacao' && <AttackStage mic={mic} inst={inst} />}
    </main>
  )
}
