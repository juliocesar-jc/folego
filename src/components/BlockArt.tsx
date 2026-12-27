import type { Block } from '../coach/plan.ts'
import { songById } from '../content/songs.ts'
import { blockIcon, Icon } from './Icon.tsx'
import { SongCover } from './SongCover.tsx'

/** O treino inteiro em uma faixa: a largura é o tempo de cada bloco. */
export function Timeline({ blocks }: { blocks: Block[] }) {
  return (
    <span className="timeline" aria-hidden="true">
      {blocks.map((b, i) => <i key={i} className={`of-${b.kind}`} style={{ flexGrow: b.seconds }}><Icon name={blockIcon(b.kind)} /></i>)}
    </span>
  )
}

/** O selo redondo de cada bloco do treino. A música mostra a própria capa. */
export function BlockArt({ block }: { block: Block }) {
  return (
    <span className={`block-art of-${block.kind}`} aria-hidden="true">
      {block.kind === 'song' ? <SongCover song={songById(block.ref)} /> : <Icon name={blockIcon(block.kind)} />}
    </span>
  )
}
