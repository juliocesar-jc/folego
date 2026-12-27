import cenaEscaleta from '../assets/cena-escaleta.webp'
import cenaFlauta from '../assets/cena-flauta.webp'
import cenaGaita from '../assets/cena-gaita.webp'
import escaletaMini from '../assets/escaleta-mini.webp'
import escaleta from '../assets/escaleta.webp'
import flautaMini from '../assets/flauta-mini.webp'
import flauta from '../assets/flauta.webp'
import gaitaMini from '../assets/gaita-mini.webp'
import gaita from '../assets/gaita.webp'
import type { InstrumentId } from '../music/instrument.ts'

const PHOTOS: Record<InstrumentId, [string, string]> = { gaita: [gaita, gaitaMini], flauta: [flauta, flautaMini], escaleta: [escaleta, escaletaMini] }

const SCENES: Record<InstrumentId, string> = { gaita: cenaGaita, flauta: cenaFlauta, escaleta: cenaEscaleta }

/** Close do instrumento no mesmo fundo da faixa de cor: some na borda e parece impresso no cartaz. */
export function Scene({ of }: { of: InstrumentId }) {
  return <img className="scene" src={SCENES[of]} alt="" draggable={false} />
}

/** Foto do instrumento, feita a partir do modelo 3D em scripts/arte. */
export function Photo({ of, mini = false }: { of: InstrumentId; mini?: boolean }) {
  return <img className={`photo ${of}`} src={PHOTOS[of][mini ? 1 : 0]} alt="" draggable={false} />
}
