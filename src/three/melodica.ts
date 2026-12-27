import { BoxGeometry, CapsuleGeometry, CatmullRomCurve3, Group, MeshPhysicalMaterial, MeshStandardMaterial, TubeGeometry, Vector3 } from 'three'
import { mesh, slab } from './mesh.ts'

const LOW = 53

/**
 * Medidas da escaleta; as mesmas de scripts/arte/blender/escaleta.py. 1 unidade é 3,1 cm.
 * `hinge` é o z do eixo das teclas, `front` e `blackFront` onde elas acabam, `white` e `black` a altura do topo.
 */
export const MELODICA = { width: 13.6, depth: 3.3, deck: 0.4, hinge: -0.74, front: 1.5, blackFront: 0.66, white: 0.62, black: 0.92, press: 0.062 }
export const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12)

export interface Key {
  midi: number
  black: boolean
  x: number
  /** Posição entre as brancas; as pretas ficam no meio. */
  white: number
  width: number
}

/** Teclas de fá para cima, repartidas na largura do corpo. */
export function keysOf(count: number): Key[] {
  const all = Array.from({ length: count }, (_, i) => LOW + i)
  const whites = all.filter((m) => !isBlack(m))
  const w = 12.1 / whites.length
  return all.map((midi) => {
    const black = isBlack(midi)
    const white = black ? whites.indexOf(midi - 1) + 0.5 : whites.indexOf(midi)
    // Como no piano, as pretas das pontas de cada grupo abrem um pouco para fora.
    const spread = black ? { 1: -0.08, 3: 0.08, 6: -0.08, 10: 0.08 }[midi % 12] ?? 0 : 0
    return { midi, black, white, x: (white + spread - (whites.length - 1) / 2) * w, width: black ? w * 0.52 : w - 0.05 }
  })
}

/** Escaleta com as teclas viradas para +y e o bocal em -x. As teclas ficam separadas, porque se mexem. */
export function melodicaBody(): Group {
  const g = new Group()
  const body = new MeshPhysicalMaterial({ color: '#c02a14', roughness: 0.5, specularIntensity: 0.3 })
  const black = new MeshPhysicalMaterial({ color: '#0c0e0d', roughness: 0.36, specularIntensity: 0.35 })
  const dark = new MeshStandardMaterial({ color: '#0b0d0c', roughness: 0.8 })
  g.add(mesh(slab(13.6, 4.1, 0.9, 0.7, 0.12), body, 0, -0.5, 0))
  g.add(mesh(slab(12.3, 2.85, 0.1, 0.12, 0.02), dark, 0, 0.5, 0.42))
  for (let i = 0; i < 9; i++) g.add(mesh(new BoxGeometry(0.62, 0.04, 0.09), dark, -4.2 + i * 1.05, 0.53, -1.58))
  // Bocal curto.
  const curve = new CatmullRomCurve3([new Vector3(-6.7, 0, -0.9), new Vector3(-7.3, 0, -0.9), new Vector3(-7.9, 0.12, -0.8), new Vector3(-8.5, 0.35, -0.6)])
  g.add(mesh(new TubeGeometry(curve, 40, 0.3, 24), black))
  const tip = mesh(new CapsuleGeometry(0.33, 0.5, 8, 24), black, -8.7, 0.42, -0.53)
  tip.rotation.z = Math.PI / 2 - 0.35
  g.add(tip)
  return g
}
