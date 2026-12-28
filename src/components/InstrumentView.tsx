import { Component, lazy, Suspense, type ReactNode } from 'react'
import { voicesOf, type Instrument, type Play } from '../music/instrument.ts'
import { describeFingering, fingering } from '../music/recorder.ts'
import { useStore } from '../store/store.tsx'
import { Harmonica } from './Harmonica.tsx'
import { KeyboardView } from './KeyboardView.tsx'
import { RecorderView } from './RecorderView.tsx'

interface Props {
  inst: Instrument
  /** Notas soando agora. */
  lit?: Play[]
  /** Nota pedida. */
  target?: Play
  /** Posição mantida entre notas, no guia. */
  held?: Play
  /** Nota que vem logo em seguida, no guia: as mãos se adiantam. */
  next?: Play
  /** Versão grande, em 3D. */
  big?: boolean
  /** Mostra também as mãos e a boca. */
  player?: boolean
  /** Frase para leitores de tela. */
  say?: string
}

const NOTHING: Play[] = []
const Model = lazy(() => import('../three/models.tsx'))

const hasWebGL = (() => {
  let answer: boolean | null = null
  return () => {
    if (answer === null) {
      const gl = document.createElement('canvas').getContext('webgl2')
      answer = gl !== null
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    }
    return answer
  }
})()

/** Se o 3D falhar por qualquer motivo, o desenho assume sem parar o treino. */
class Fallback extends Component<{ flat: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  // Só nesta tela: uma queda de rede no meio do download não desliga o 3D para sempre.
  static getDerivedStateFromError = () => ({ failed: true })
  override render() {
    return this.state.failed ? this.props.flat : this.props.children
  }
}

const THUMB: Record<string, string> = { 0: 'aberto', 0.5: 'só uma fresta', 1: 'fechado' }

/** O instrumento em uso mostrando onde e como tocar. */
export function InstrumentView({ inst, lit = NOTHING, target, held, next, big = false, player = false, say = '' }: Props) {
  const { settings, set } = useStore()
  const shown = target ?? held
  const shape = inst.id === 'flauta' && (shown ?? lit[0]) ? fingering(inst.system, (shown ?? lit[0]!).midi) : null
  const targets = target ? voicesOf(target) : NOTHING
  const label = inst.id === 'gaita' ? `Gaita em ${inst.harp.label.name}. ${say}`
    : inst.id === 'flauta' ? `Flauta doce. ${say}` : `Escaleta. ${say}`

  const flat = inst.id === 'flauta' ? <RecorderView system={inst.system} lit={lit} target={target ?? (lit.length ? undefined : held)} label={label} />
    : inst.id === 'escaleta' ? <KeyboardView keys={inst.keys} lit={lit} targets={targets} label={label} />
      : <Harmonica letter={inst.harp.label.letter} lit={lit.flatMap((p) => p.spot ?? [])} targets={targets.flatMap((p) => p.spot ?? [])} label={label} />
  if (!big || settings.flatHarp || !hasWebGL()) return flat
  // Nem no nível mais simples o aparelho deu conta: fica o desenho, e dá para religar nos ajustes.
  const giveUp = () => set({ flatHarp: true })
  // De cima, o dedo esconde qual furinho ficou livre: a legenda diz.
  const half = shape ? shape.indexOf(0.5, 1) : -1
  const spoken = shape ? `${label} ${describeFingering(shape)}.` : targets.length ? `${label} ${targets.map((p) => p.label).join(', ')}.` : label
  return (
    <Fallback flat={flat}>
      <Suspense fallback={flat}>
        <Model inst={inst} lit={lit} target={target} held={held} next={next} player={player} label={spoken} onSlow={giveUp} />
        {shape && <p className={`thumb-note ${shape[0] === 0.5 ? 'half' : ''}`}>Polegar, atrás: <strong>{THUMB[shape[0]!]}</strong>{half > 0 && <><br />Furo {half}: <strong>só metade</strong></>}</p>}
      </Suspense>
    </Fallback>
  )
}
