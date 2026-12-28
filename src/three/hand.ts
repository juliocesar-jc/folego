import { Color, DoubleSide, MeshBasicMaterial, Group, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Quaternion, Vector3, Vector4, type Object3D } from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { shrink } from './load.ts'
import { clamp } from './motion.ts'
import type { Quality } from './quality.ts'

/**
 * A mão foi modelada em centímetros, com os dedos em -z, o dorso em +y e o polegar em +x: é a esquerda.
 * A direita é a mesma malha espelhada. As contas abaixo acontecem sempre no espaço da esquerda.
 */
const LONG = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'] as const
/** Do polegar ao mínimo, como na numeração do piano. */
export const FINGERS = 5
/** Onde fica a polpa: distância depois da última junta e abaixo do osso. */
const PAD = [[1.5, 0.74], [1.32, 0.6], [1.5, 0.62], [1.38, 0.6], [1.22, 0.52]] as const
/**
 * A ponta de cada dedo como uma bola, medida na malha: centro depois da última junta e acima do osso, e raio.
 * É ela que encosta na tecla ou no tubo, em qualquer inclinação, sem afundar.
 */
const BALL = [[1.29, 0.14, 1.08], [1.2, 0.34, 1.02], [1.35, 0.38, 1.08], [1.32, 0.3, 0.98], [1.2, 0.34, 0.92]] as const
/** Centro da bola quando o dedo toca `target`, em uma superfície que olha para `normal`. */
export const ballAt = (finger: number, target: Vector3, normal: Vector3, scale: number, out: Vector3) =>
  out.copy(target).addScaledVector(normal, BALL[finger]![2] * scale)
/** Fração da dobra do meio que a última junta acompanha. */
const FOLLOW = [0.75, 0.55, 0.55, 0.55, 0.55] as const

interface Joint {
  bone: Object3D
  /** Matriz de repouso do osso, e a mesma vista a partir da junta. */
  offset: Matrix4
  at: Vector3
  along: Vector3
  up: Vector3
}

interface Chain {
  /** Três juntas que dobram; a ponta segue a última. */
  joints: Joint[]
  tip: Joint
  /** Eixo da dobradiça, apontando para o lado do polegar. */
  hinge: Vector3
  up: Vector3
  long: [number, number]
}

export interface Bend {
  /** Dobra da raiz e do meio, abertura para o lado, e quanto faltou para alcançar. Em radianos e centímetros. */
  root: number
  middle: number
  aside: number
  miss: number
}

const across = new Vector3()
const basis = (at: Vector3, along: Vector3, up: Vector3, out: Matrix4) =>
  out.makeBasis(across.crossVectors(along, up), up, along).setPosition(at)

const [t, e1, e2, hinge, p2, p3, dir, up] = Array.from({ length: 8 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3]
const m = new Matrix4()

export class HandRig {
  /** Espaço da mão, já espelhado quando é a direita. */
  readonly root = new Group()
  readonly sleeve = new Group()
  readonly chains: Chain[]
  private readonly wrist: Joint
  private readonly rest: Matrix4
  readonly bends: Bend[] = Array.from({ length: FINGERS }, () => ({ root: 0, middle: 0, aside: 0, miss: 0 }))

  /** Com a polpa chapada, como quem tampa um furo, a última junta quase não dobra. */
  constructor(source: Object3D, right: boolean, private readonly flat = false) {
    const model = clone(source)
    model.updateMatrixWorld(true)
    const joint = (name: string): Joint => {
      const bone = model.getObjectByName(name)!
      const at = new Vector3().setFromMatrixPosition(bone.matrixWorld)
      const along = new Vector3().setFromMatrixColumn(bone.matrixWorld, 1).normalize()
      const back = new Vector3().setFromMatrixColumn(bone.matrixWorld, 2).normalize()
      bone.matrixAutoUpdate = false
      return { bone, at, along, up: back, offset: basis(at, along, back, new Matrix4()).invert().multiply(bone.matrixWorld) }
    }
    const chain = (names: string[]): Chain => {
      const [a, b, c, tip] = names.map(joint) as [Joint, Joint, Joint, Joint]
      // Em repouso o osso aponta para a junta seguinte: refaz as direções pela posição, que é exata.
      a.along.subVectors(b.at, a.at).normalize()
      b.along.subVectors(c.at, b.at).normalize()
      c.along.subVectors(tip.at, c.at).normalize()
      const side = new Vector3().crossVectors(a.along, a.up).normalize()
      for (const j of [a, b, c]) {
        j.up.crossVectors(side, j.along).normalize()
        const world = j.bone.matrixWorld
        j.offset.copy(basis(j.at, j.along, j.up, new Matrix4()).invert().multiply(world))
      }
      tip.offset.copy(basis(c.at, c.along, c.up, new Matrix4()).invert().multiply(tip.bone.matrixWorld))
      return { joints: [a, b, c], tip, hinge: side, up: a.up.clone(), long: [a.at.distanceTo(b.at), b.at.distanceTo(c.at)] }
    }
    this.chains = [
      chain(['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']),
      ...LONG.map((f) => chain([`${f}-phalanx-proximal`, `${f}-phalanx-intermediate`, `${f}-phalanx-distal`, `${f}-tip`])),
    ]
    this.wrist = joint('wrist')
    this.rest = this.wrist.bone.matrixWorld.clone()
    // A manga gira em torno do punho, não do meio da mão.
    this.sleeve.position.copy(this.wrist.at)
    for (const name of ['manga', 'punho']) {
      const part = model.getObjectByName(name)
      if (part) this.sleeve.attach(part)
      if (!(part instanceof Mesh) || name !== 'manga') continue
      // Primeiro só a profundidade, depois a cor: na parte que some, as dobras de trás não aparecem através das da frente.
      const veil = new Mesh(part.geometry, VEIL)
      veil.renderOrder = -0.5
      part.add(veil)
    }
    this.root.add(model, this.sleeve)
    if (right) this.root.scale.x = -1
    this.root.traverse((o) => {
      if (o instanceof Mesh) {
        o.receiveShadow = true
        // Manga e unhas não fazem sombra que se note, e a manga sozinha tem um terço dos triângulos.
        o.castShadow = o.name.startsWith('pele')
        o.frustumCulled = false
      }
    })
  }

  /** Dobra um dedo até a polpa, ou a bola da ponta, chegar ao alvo, dado no espaço da mão. */
  reach(finger: number, target: Vector3, roll = 0, write = true, ball = false): Bend {
    const c = this.chains[finger]!
    const [a, b, last] = c.joints as [Joint, Joint, Joint]
    const [pu, ph] = ball ? [BALL[finger]![0], -BALL[finger]![1]] : PAD[finger]!
    const follow = this.flat && finger ? 0.08 : FOLLOW[finger]!
    const [l1, l2] = c.long
    t.subVectors(target, a.at)
    const far = t.length()
    t.divideScalar(far)
    const pad = (bend: number): [number, number] => {
      const s = bend * (1 + follow)
      return [l1 + l2 * Math.cos(bend) + pu * Math.cos(s) - ph * Math.sin(s), -l2 * Math.sin(bend) - pu * Math.sin(s) - ph * Math.cos(s)]
    }
    // Quanto mais dobrado, mais perto a polpa fica da raiz: basta uma busca binária.
    let [low, high] = [0.04, 1.75]
    for (let i = 0; i < 22; i++) {
      const half = (low + high) / 2
      if (Math.hypot(...pad(half)) > far) low = half
      else high = half
    }
    const bend = (low + high) / 2
    const [px, py] = pad(bend)
    const angle = Math.atan2(py, px)
    hinge.copy(c.hinge)
    if (roll) hinge.applyAxisAngle(t, roll)
    hinge.addScaledVector(t, -hinge.dot(t)).normalize()
    up.crossVectors(hinge, t)
    e1.copy(t).multiplyScalar(Math.cos(angle)).addScaledVector(up, -Math.sin(angle))
    e2.copy(t).multiplyScalar(Math.sin(angle)).addScaledVector(up, Math.cos(angle))
    const out = this.bends[finger]!
    out.root = Math.atan2(-e1.dot(c.up), e1.dot(a.along))
    out.aside = Math.asin(clamp(e1.dot(c.hinge), -1, 1))
    out.middle = bend
    out.miss = Math.abs(Math.hypot(px, py) - far)
    if (!write) return out
    const point = (turn: number, j: Joint, at: Vector3) => {
      dir.copy(e1).multiplyScalar(Math.cos(turn)).addScaledVector(e2, -Math.sin(turn))
      up.copy(e1).multiplyScalar(Math.sin(turn)).addScaledVector(e2, Math.cos(turn))
      j.bone.matrix.multiplyMatrices(basis(at, dir, up, m), j.offset)
    }
    p2.copy(a.at).addScaledVector(e1, l1)
    point(0, a, a.at)
    point(bend, b, p2)
    p3.copy(p2).addScaledVector(dir, l2)
    point(bend * (1 + follow), last, p3)
    c.tip.bone.matrix.multiplyMatrices(m, c.tip.offset)
    return out
  }

  /** Aponta o antebraço, dado no espaço da mão. O punho dobra até o limite natural. */
  forearm(toElbow: Vector3, limit = 0.5) {
    dir.copy(toElbow).normalize()
    const q = this.sleeve.quaternion.setFromUnitVectors(BACK, dir)
    const angle = 2 * Math.acos(clamp(Math.abs(q.w)))
    if (angle > limit) q.copy(half.identity().slerp(q, limit / angle))
    // A pele perto da manga acompanha só uma parte, para a dobra ficar redonda.
    m.makeRotationFromQuaternion(half.identity().slerp(q, 0.8))
    m.setPosition(this.wrist.at)
    this.wrist.bone.matrix.copy(m).multiply(back.makeTranslation(-this.wrist.at.x, -this.wrist.at.y, -this.wrist.at.z)).multiply(this.rest)
  }
}

const BACK = new Vector3(0, 0, 1)
const half = new Quaternion()
const back = new Matrix4()
const VEIL = new MeshBasicMaterial({ colorWrite: false, transparent: true, side: DoubleSide })
VEIL.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vArm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvArm = position.z;')
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vArm;').replace('#include <opaque_fragment>', 'if ( vArm > 0.72 ) discard;\n#include <opaque_fragment>')
}

/** Veste uma mão já montada; o arquivo lido fica intacto. Pele com luz espalhada por baixo: a passagem da luz para a sombra fica quente, em vez de cinza. */
export function dress(hand: Object3D, { texture, rich }: Pick<Quality, 'texture' | 'rich'>) {
  /** Luz que escapa da tecla ou do furo e pega o lado de baixo de cada dedo: ponto visto da câmera e força. */
  const lamp = { at: Array.from({ length: FINGERS }, () => new Vector4()), tint: new Color() }
  const skin = new MeshPhysicalMaterial({ color: '#e6e2e4', roughness: 1.08, sheen: 0.14, sheenColor: '#ffb49a', sheenRoughness: 0.5, specularIntensity: 0.4 })
  const nail = new MeshPhysicalMaterial({ color: '#b07864', roughness: 0.42, clearcoat: 0.22, clearcoatRoughness: 0.28, specularIntensity: 0.6 })
  // Meia-lua clara na raiz, borda livre um tom acima e o contorno puxando para a pele: sem isso a unha parece colada.
  nail.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vNail;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNail = vec2( uv.x, 1.0 - uv.y );')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vNail;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float side = abs( vNail.x - 0.5 ) * 2.0;
        float moon = 1.0 - smoothstep( 0.1, 0.27, vNail.y + side * side * 0.32 );
        float tip = smoothstep( 0.8, 0.88, vNail.y + side * side * 0.1 );
        float rim = max( smoothstep( 0.72, 1.0, side ), 1.0 - smoothstep( 0.0, 0.09, vNail.y - 0.39 * ( 1.0 - sqrt( max( 0.0, 1.0 - side * side ) ) ) ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.16, 1.24, 1.26 ), moon * 0.5 );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.62, 0.42, 0.31 ), tip * 0.45 );
        diffuseColor.rgb *= 1.0 - 0.3 * rim;`)
  }
  const cloth = new MeshPhysicalMaterial({ color: '#141b1f', roughness: 0.86, sheen: 1, sheenColor: '#5d7480', sheenRoughness: 0.5, specularIntensity: 0.2 })
  // A manga some antes da ponta: o braço continua no escuro em vez de acabar em um corte.
  cloth.transparent = true
  cloth.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vArm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvArm = position.z;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vArm;')
      .replace('#include <opaque_fragment>', 'diffuseColor.a *= 1.0 - smoothstep(0.1, 0.8, vArm);\n#include <opaque_fragment>')
  }
  const shirt = new MeshPhysicalMaterial({ color: '#ece8dd', roughness: 0.82, sheen: 0.4, sheenColor: '#ffffff', specularIntensity: 0.25 })
  const all: Record<string, MeshStandardMaterial> = { pele: skin, unha: nail, manga: cloth, punho: shirt }
  hand.traverse((o) => {
    if (!(o instanceof Mesh)) return
    const old = o.material as MeshStandardMaterial
    const next = all[old.name]
    if (!next) return
    if (old.name === 'pele') {
      const [map, normalMap, rough] = [old.map, old.normalMap, old.roughnessMap].map((t) => shrink(t, texture))
      Object.assign(skin, { map, normalMap: rich ? normalMap : null, roughnessMap: rough, aoMap: rough })
    }
    next.name = old.name
    o.material = next
  })
  if (!rich) for (const m of [skin, nail, cloth, shirt]) Object.assign(m, { sheen: 0, clearcoat: 0 })
  skin.onBeforeCompile = (shader) => {
    shader.uniforms.lamp = { value: lamp.at }
    shader.uniforms.lampTint = { value: lamp.tint }
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec4 lamp[${FINGERS}];
      uniform vec3 lampTint;`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      for ( int i = 0; i < ${FINGERS}; i ++ ) {
        if ( lamp[ i ].w < 0.004 ) continue;
        vec3 toLamp = lamp[ i ].xyz + vViewPosition;
        // A luz vem de baixo e em volta do dedo: de cima, só os lados dele a recebem.
        reflectedLight.directDiffuse += lampTint * diffuseColor.rgb * lamp[ i ].w * pow( 1.0 - saturate( normal.z ), 1.5 ) * exp( - dot( toLamp, toLamp ) * 5.0 );
      }`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void directSkin( const in IncidentLight light, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial mat, inout ReflectedLight r ) {
        RE_Direct_Physical( light, p, n, v, cn, mat, r );
        float d = dot( n, light.direction );
        vec3 wrap = vec3( 0.42, 0.16, 0.08 );
        vec3 soft = clamp( ( d + wrap ) / ( ( 1.0 + wrap ) * ( 1.0 + wrap ) ), 0.0, 1.0 ) - saturate( d );
        r.directDiffuse += max( soft, vec3( 0.0 ) ) * light.color * BRDF_Lambert( mat.diffuseContribution );
      }
      #undef RE_Direct
      #define RE_Direct directSkin`)
  }
  return lamp
}

