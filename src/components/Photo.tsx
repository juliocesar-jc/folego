import escaletaMini from '../assets/escaleta-mini.webp'
import escaleta from '../assets/escaleta.webp'
import flautaMini from '../assets/flauta-mini.webp'
import flauta from '../assets/flauta.webp'
import gaitaMini from '../assets/gaita-mini.webp'
import gaita from '../assets/gaita.webp'
import type { InstrumentId } from '../music/instrument.ts'

const PHOTOS: Record<InstrumentId, [string, string]> = { gaita: [gaita, gaitaMini], flauta: [flauta, flautaMini], escaleta: [escaleta, escaletaMini] }

const STUDIO = import.meta.glob<string>('../assets/vitrine-*.webp', { eager: true, import: 'default' })

/** O instrumento parado no estúdio, para faixas e botões. A borda da imagem termina em `SHOWCASE_EDGE`. */
export function Scene({ of, tall = false }: { of: InstrumentId; tall?: boolean }) {
  return <img className="scene" src={STUDIO[`../assets/vitrine-${of}-${tall ? 'alta' : 'larga'}.webp`]} alt="" draggable={false} />
}

/** Foto do instrumento, feita a partir do modelo 3D em scripts/arte. */
export function Photo({ of, mini = false }: { of: InstrumentId; mini?: boolean }) {
  return <img className={`photo ${of}`} src={PHOTOS[of][mini ? 1 : 0]} alt="" draggable={false} />
}
