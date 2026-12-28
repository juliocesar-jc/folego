import type { CSSProperties, ReactNode, Ref } from 'react'
import body from './pandeiro-corpo.webp'
import four from './pandeiro-4.webp'
import eight from './pandeiro-8.webp'
import twelve from './pandeiro-12.webp'

const RINGS: Record<number, string> = { 4: four, 8: eight, 12: twelve }

interface Props {
  /** O que se lê em volta da pele: um acorde por compasso, ou as batidas. */
  marks: string[]
  /** Marca de agora; null deixa todas acesas, à espera. */
  at: number | null
  /** O maior texto da tela. */
  big: ReactNode
  small?: ReactNode
  /** Quanto cada platinela brilha, de 0 a 1, no lugar de só a de agora. */
  heat?: number[]
  /** `--turn` anda de 0 a 1 na volta e `--hit` sobe a cada batida: quem toca escreve os dois aqui. */
  surface?: Ref<HTMLDivElement>
  /** Com isto, a pele inteira é o botão. */
  onPress?: () => void
  tone?: 'good' | 'mine'
}

/** Texto curto enche a pele; palavra comprida encolhe até caber. */
function sizeOf(big: ReactNode) {
  if (typeof big !== 'string') return 'word'
  const wide = big.length + (big.match(/m/g)?.length ?? 0) * 0.7
  return wide <= 2 ? 'huge' : wide <= 3 ? 'large' : wide <= 5 ? 'medium' : 'word'
}

/** A volta desenhada em um pandeiro: cada platinela é um compasso, e o acorde de agora fica escrito na pele. */
export function Drum({ marks, at, big, small, heat, surface, onPress, tone }: Props) {
  const n = marks.length
  const ring = RINGS[n]!
  const Tag = onPress ? 'button' : 'div'
  return (
    <div className="drum" ref={surface} data-tone={tone} data-live={at !== null} style={{ '--n': n } as CSSProperties}>
      <div className="drum-metal" aria-hidden="true">
        <img className="drum-ring" src={ring} alt="" draggable={false} />
        {heat ? heat.map((h, i) => h > 0.04 && <img key={i} className="drum-ring lit" style={{ '--i': i, opacity: 0.25 + h * 0.75 } as CSSProperties} src={ring} alt="" draggable={false} />)
          : <img className={`drum-ring ${at === null ? 'ready' : 'lit'}`} style={{ '--i': at ?? 0 } as CSSProperties} src={ring} alt="" draggable={false} />}
      </div>
      <Tag className="drum-skin" {...(onPress ? { type: 'button' as const, onClick: onPress } : {})}>
        <img src={body} alt="" draggable={false} />
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle className="drum-path" cx="50" cy="50" r="38.6" pathLength="1" /></svg>
        <ol aria-hidden="true">
          {marks.map((m, i) => <li key={i} className={i === at ? 'now' : ''} style={{ '--i': i } as CSSProperties}>{m}</li>)}
        </ol>
        <span className={`drum-word ${sizeOf(big)}`}><strong>{big}</strong>{small && <small>{small}</small>}</span>
      </Tag>
    </div>
  )
}
