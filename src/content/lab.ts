import type { Technique } from '../lab/TechniqueCheck.tsx'

export interface LabStep {
  kind: Technique
  /** Qual bend, na tablatura. */
  target?: string
}

const bend = (target: string): LabStep => ({ kind: 'bend', target })
const vibrato: LabStep = { kind: 'vibrato' }
const attack: LabStep = { kind: 'articulacao' }

/** Lições de técnica passam pelo laboratório antes do exercício: primeiro o gesto, medido, depois as notas. */
const LAB: Record<string, LabStep> = {
  'tg-canal-li': bend("-4'"), 'primeiro-bend': bend("-4'"), 'tg-chora-li': bend("-4'"), 'tg-segura-li': bend("-4'"), 'tg-barbatana-li': bend("-6'"),
  'bend-6-3': bend("-6'"), 'bends-graves': bend("-2''"), 'afinar-bends': bend("-3''"), 'tg-tres-li': bend("-3'''"), 'tg-um-li': bend("-1'"), 'agudos-dobrados': bend("8'"),
  'vibrato-maos': vibrato, 'vibrato-garganta': vibrato, 'f-vibrar': vibrato, 'e-ondas-li': vibrato,
  articular: attack, 'g-destacar': attack, 'f-articular': attack, 'tf-tu-du-lu': attack, 'tf-quatro': attack, 'tf-teke-li': attack,
  'e-lingua': attack, 'te-silabas-li': attack, 'te-um-descansa-li': attack,
}

export const labOf = (lesson: string): LabStep | undefined => LAB[lesson]
export const LAB_LESSONS = Object.keys(LAB)
