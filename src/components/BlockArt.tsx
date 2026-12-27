import type { Block } from '../coach/plan.ts'
import { lessonById, type Lesson } from '../content/lessons.ts'
import { songById } from '../content/songs.ts'
import type { Instrument } from '../music/instrument.ts'
import { NoteSeal } from './NoteSeal.tsx'
import { Prop } from './Prop.tsx'
import { SongCover } from './SongCover.tsx'

/** O treino inteiro em uma faixa: a largura é o tempo de cada bloco. */
export function Timeline({ blocks }: { blocks: Block[] }) {
  return (
    <span className="timeline" aria-hidden="true">
      {blocks.map((b, i) => <i key={i} style={{ flexGrow: b.seconds }}><Prop of={b.kind} size="mini" /></i>)}
    </span>
  )
}

/** A cara de uma lição, a mesma em qualquer tela: as notas que ela ensina, a capa da música ou o objeto do exercício. */
export function LessonArt({ lesson, inst }: { lesson: Lesson; inst: Instrument }) {
  const e = lesson.exercise
  if (e.kind === 'song') return <SongCover song={songById(e.song)} />
  if (e.kind === 'drill') return <span className="plate"><NoteSeal drill={e.drill} inst={inst} /></span>
  return <Prop of={e.kind} size="full" />
}

/** O objeto de cada bloco do treino. A música mostra a própria capa. */
export function BlockArt({ block, inst }: { block: Block; inst: Instrument }) {
  const lesson = block.kind === 'lesson' ? lessonById(block.ref) : undefined
  return (
    <span className="block-art" aria-hidden="true">
      {block.kind === 'song' ? <SongCover song={songById(block.ref)} /> : lesson && lesson.exercise.kind !== 'breath' ? <LessonArt lesson={lesson} inst={inst} /> : <Prop of={block.kind} size="full" />}
    </span>
  )
}
