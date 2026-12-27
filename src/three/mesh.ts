import { ExtrudeGeometry, Mesh, Shape, type BufferGeometry, type Material } from 'three'
import { roundRect } from './harp.ts'

export function mesh(g: BufferGeometry, m: Material, x = 0, y = 0, z = 0): Mesh {
  const o = new Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  return o
}

/** Placa de cantos redondos, deitada. */
export function slab(w: number, h: number, d: number, r: number, bevel: number): BufferGeometry {
  const geo = new ExtrudeGeometry(roundRect(new Shape(), w, h, r), { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 12 })
  geo.rotateX(-Math.PI / 2)
  return geo
}
