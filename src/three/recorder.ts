import { BoxGeometry, CylinderGeometry, Group, LatheGeometry, MeshPhysicalMaterial, MeshStandardMaterial, TorusGeometry, Vector2, type Material } from 'three'
import { mesh } from './mesh.ts'

/** Posição dos furos de 1 a 7 ao longo do tubo. A flauta tem 13,3 de comprimento, então 1 unidade é 2,48 cm de uma soprano real. */
export const HOLES = [-0.9, -0.05, 0.8, 1.72, 2.68, 3.49, 4.42]
/** Furo do polegar, atrás do tubo (-y). */
export const THUMB = -1.12
/** Raio do tubo em cada altura; as mesmas contas de scripts/arte/blender/flauta.py. */
export const tubeRadius = (x: number) => (x < 3.95 ? 0.51 - ((x + 1.9) / 5.85) * 0.055 : 0.455)

/** Flauta doce deitada em x, com o bico em -x e os furos para +y. */
export function recorderBody(): Group {
  const g = new Group()
  const ivory = new MeshPhysicalMaterial({ color: '#f4e6cb', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 })
  const brown = new MeshPhysicalMaterial({ color: '#5a2f1c', roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 })
  const dark = new MeshStandardMaterial({ color: '#1a0e08', roughness: 0.9 })
  const turn = (points: [number, number][], m: Material) => {
    const o = mesh(new LatheGeometry(points.map(([r, x]) => new Vector2(r, x)), 72), m)
    o.rotation.z = -Math.PI / 2
    return o
  }
  // Bico: cortado em rampa por baixo.
  const beak = turn([[0, -6.6], [0.42, -6.6], [0.5, -6.52], [0.56, -6], [0.68, -5], [0.72, -4.7]], brown)
  const p = beak.geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, Math.min(1, (-4.7 - p.getY(i)) / 1.9))
    // No espaço do torno, x aponta para cima depois da rotação.
    if (p.getX(i) < 0) p.setX(i, p.getX(i) * (1 - 0.72 * t))
    p.setZ(i, p.getZ(i) * (1 - 0.1 * t))
  }
  beak.geometry.computeVertexNormals()
  g.add(beak)
  g.add(turn([[0.72, -4.7], [0.76, -4.5], [0.76, -3.1], [0.74, -2.9]], ivory))
  g.add(turn([[0.74, -2.92], [0.86, -2.84], [0.9, -2.6], [0.9, -2.2], [0.86, -1.98], [0.7, -1.9]], brown))
  g.add(turn([[0.68, -1.92], [0.66, 0.5], [0.6, 4.0], [0.6, 4.05]], ivory))
  g.add(turn([[0.58, 4.0], [0.74, 4.08], [0.78, 4.25], [0.74, 4.42], [0.62, 4.5]], brown))
  g.add(turn([[0.6, 4.48], [0.57, 5.4], [0.62, 6.0], [0.78, 6.5], [0.8, 6.66], [0.72, 6.72], [0.34, 6.72], [0.32, 6.3]], ivory))
  // Janela do som.
  g.add(mesh(new BoxGeometry(0.34, 0.3, 0.5), dark, -4.2, 0.68, 0))
  const ramp = mesh(new BoxGeometry(0.95, 0.06, 0.5), ivory, -3.6, 0.62, 0)
  ramp.rotation.z = 0.17
  g.add(ramp)
  const hole = (x: number, r: number, side = 0) => {
    const o = new Group()
    const disc = mesh(new CylinderGeometry(r, r, 0.04, 40), dark, 0, tubeRadius(x) - 0.012, 0)
    const rim = mesh(new TorusGeometry(r + 0.012, 0.02, 10, 48), ivory, 0, tubeRadius(x) - 0.004, 0)
    rim.rotation.x = Math.PI / 2
    o.add(disc, rim)
    o.rotation.x = side
    o.position.x = x
    return o
  }
  for (const x of HOLES.slice(0, 5)) g.add(hole(x, 0.15))
  for (const x of HOLES.slice(5)) g.add(hole(x, 0.12, -0.2), hole(x + 0.06, 0.085, 0.3))
  return g
}
