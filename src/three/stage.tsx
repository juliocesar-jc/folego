import { Canvas, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { NeutralToneMapping, DirectionalLight, Euler, Group, PCFShadowMap, PerspectiveCamera, Vector3 } from 'three'
import { BeatContext, newBeat, Pulse, useTick } from './beat.tsx'
import { calm, clamp, damp } from './motion.ts'
import { dprFor, isPinned, judge, qualityOf, QualityContext, startLevel, useQuality } from './quality.ts'
import { studio } from './studio.ts'

export type Point = readonly [number, number, number]

/** Como o instrumento se apresenta em cada formato de tela. */
export interface View {
  /** Pontos que precisam aparecer. */
  points: readonly Point[]
  /** Giro de repouso: primeiro em x, depois em y e por fim no plano da tela. */
  rest: Point
  /** Fração da largura que precisa caber. Abaixo de 1, a câmera chega perto e acompanha a região tocada. */
  crop?: number
  /** Quanto a câmera acompanha a região tocada quando tudo já cabe. */
  sway?: number
}

function Reflections({ power }: { power: number }) {
  const { gl, scene, invalidate } = useThree()
  useEffect(() => {
    const map = studio(gl)
    scene.environment = map
    scene.environmentIntensity = power
    invalidate()
    return () => {
      scene.environment = null
      map.dispose()
    }
  }, [gl, scene, power, invalidate])
  return null
}

/** Penumbra na parede do fundo: solta o instrumento do verde sem o contorno duro de uma sombra projetada. */
const SHADE = {
  vertex: 'varying vec2 p; void main() { p = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragment: 'varying vec2 p; void main() { float a = smoothstep(1.0, 0.0, length(p)); gl_FragColor = vec4(0.004, 0.03, 0.022, a * a * 0.42); }',
}

/** Luz principal com sombra, recorte frio por trás e luz quente de baixo. */
function Lights({ power, reach, wall }: { power: number; reach: number; wall: number }) {
  const { shadow } = useQuality()
  const key = useRef<DirectionalLight>(null)
  useLayoutEffect(() => {
    const light = key.current!
    const c = light.shadow.camera
    Object.assign(c, { left: -reach, right: reach, top: reach, bottom: -reach, near: 2, far: 70 })
    c.updateProjectionMatrix()
    light.shadow.map?.dispose()
    light.shadow.map = null
    light.shadow.mapSize.setScalar(shadow || 256)
  }, [reach, shadow])
  return (
    <>
      <directionalLight ref={key} position={[-11, 17, 19]} intensity={2.5 * power} color="#ffeeda" castShadow={shadow > 0} shadow-radius={shadow > 1024 ? 5 : 3} shadow-bias={-0.0006} shadow-normalBias={0.03} />
      <directionalLight position={[13, 8, -14]} intensity={2.2 * power} color="#bfe0ff" />
      <directionalLight position={[-14, -2, -8]} intensity={0.9 * power} color="#ffd9a8" />
      <mesh position={[wall * 0.35, -wall * 0.55, -wall]} scale={[reach * 2.7, reach * 1.25, 1]} renderOrder={-1}>
        <planeGeometry />
        <shaderMaterial transparent depthWrite={false} vertexShader={SHADE.vertex} fragmentShader={SHADE.fragment} />
      </mesh>
    </>
  )
}

/** Giro pedido pelo dedo; a mesa persegue e volta devagar à posição de tocar. */
interface Spin {
  from: { x: number; y: number } | null
  x: number
  y: number
  wake: () => void
}

function Turntable({ rest, spin, children }: { rest: Point; spin: RefObject<Spin>; children: ReactNode }) {
  const group = useRef<Group>(null)
  const now = useRef({ x: 0, y: 0 })
  const { invalidate } = useThree()
  useEffect(() => {
    spin.current.wake = () => invalidate()
  }, [spin, invalidate])
  useTick((dt) => {
    const s = now.current
    const goal = spin.current
    if (!group.current || Math.abs(goal.x - s.x) + Math.abs(goal.y - s.y) < 0.001) return
    s.x = damp(s.x, goal.x, 7, dt)
    s.y = damp(s.y, goal.y, 7, dt)
    group.current.rotation.set(s.x, s.y, 0)
    invalidate()
  })
  return <group ref={group}><group rotation={[rest[0], rest[1], rest[2], 'ZYX']}>{children}</group></group>
}

const AWAY = 34
const spot = new Vector3()

interface Room {
  /** Retângulo livre dentro da tela desenhada, em pixels: o resto fica atrás dos controles. */
  x: number
  y: number
  width: number
  height: number
}

/** Enquadra o instrumento na parte livre da tela e acompanha, de leve, a região tocada. */
function CameraRig({ view, room, focus }: { view: View; room: RefObject<Room | null>; focus?: RefObject<Vector3 | null> }) {
  const { size, invalidate } = useThree()
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const now = useRef({ x: 0, y: 0, turn: 0, fresh: true })
  const still = useMemo(calm, [])
  const frame = useMemo(() => {
    const turn = new Euler(...view.rest, 'ZYX')
    const points = view.points.map((p) => new Vector3(...p).applyEuler(turn))
    let [cx, cy, width, height] = [0, 0, 1, 1]
    // Duas passadas: a perspectiva aumenta o que está mais perto, e isso muda o centro.
    for (let i = 0; i < 3; i++) {
      const xs = points.map((p) => ((p.x - cx) * AWAY) / (AWAY - p.z))
      const ys = points.map((p) => ((p.y - cy) * AWAY) / (AWAY - p.z))
      const [l, r, b, t] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
      cx += (l + r) / 2
      cy += (b + t) / 2
      width = r - l
      height = t - b
    }
    return { cx, cy, width, height, turn }
  }, [view])
  useEffect(() => {
    now.current.fresh = true
    invalidate()
  }, [frame, size, invalidate])
  useTick((dt) => {
    const free = room.current ?? { x: 0, y: 0, width: size.width, height: size.height }
    const crop = view.crop ?? 1
    const scale = Math.min(free.width / (frame.width * crop), free.height / frame.height)
    const s = now.current
    const at = focus?.current
    let [goalX, goalY, turn] = [0, 0, 0]
    if (at) {
      spot.copy(at).applyEuler(frame.turn)
      // Só anda o que está fora do quadro; nas bordas para, para não mostrar vazio.
      const slackX = Math.max(0, (frame.width - free.width / scale) / 2)
      const slackY = Math.max(0, (frame.height - free.height / scale) / 2)
      const sway = still ? 0 : (view.sway ?? 0.07)
      goalX = clamp(spot.x - frame.cx, -slackX, slackX) + (slackX ? 0 : (spot.x - frame.cx) * sway)
      goalY = clamp(spot.y - frame.cy, -slackY, slackY)
      turn = still ? 0 : (spot.x - frame.cx) / frame.width
    }
    if (s.fresh) Object.assign(s, { x: goalX, y: goalY, turn, fresh: false })
    s.x = damp(s.x, goalX, 2.2, dt)
    s.y = damp(s.y, goalY, 2.2, dt)
    s.turn = damp(s.turn, turn, 1.6, dt)
    if (Math.abs(goalX - s.x) + Math.abs(goalY - s.y) + Math.abs(turn - s.turn) > 0.004) invalidate()
    const [x, y] = [frame.cx + s.x, frame.cy + s.y]
    camera.position.set(x + s.turn * 5, y + 0.4, AWAY)
    camera.lookAt(x, y, 0)
    camera.fov = (Math.atan(size.height / 2 / (scale * AWAY)) * 360) / Math.PI
    camera.aspect = size.width / size.height
    camera.near = 4
    camera.far = 90
    camera.setViewOffset(size.width, size.height, size.width / 2 - free.x - free.width / 2, size.height / 2 - free.y - free.height / 2, size.width, size.height)
  }, -1)
  return null
}

/** Quadros por medida; em aparelho muito lento, segundos bastam. */
const WINDOW = 70
const PATIENCE = 2.5

/** Mede os quadros enquanto algo se mexe. O reconhecimento da nota tem prioridade: primeiro baixa a qualidade, só depois desiste do 3D. */
function Watch({ onLevel }: { onLevel: (level: number | null) => void }) {
  const seen = useRef({ frames: -10, time: 0 })
  const before = useRef<number | null>(null)
  const { level } = useQuality()
  useEffect(() => {
    // Trocar de nível custa alguns quadros: eles não contam.
    seen.current = { frames: -10, time: 0 }
  }, [level])
  useTick((_, { gap }) => {
    const s = seen.current
    // Quadro depois de um repouso não diz nada sobre o aparelho.
    if (isPinned() || gap > 0.5) return
    s.frames++
    if (s.frames <= 0) return
    // Uma travada isolada pesa pouco.
    s.time += Math.min(gap, 0.25)
    if (s.frames < WINDOW && (s.time < PATIENCE || s.frames < 8)) return
    const average = s.time / s.frames
    const next = judge(level, average, before.current)
    before.current = next !== null && next > level ? average : null
    seen.current = { frames: 0, time: 0 }
    if (next !== level) onLevel(next)
  })
  return null
}

/** De volta à tela, um quadro novo: o desenho de antes pode ter sido descartado. */
function Wake({ visible }: { visible: boolean }) {
  const { invalidate } = useThree()
  useEffect(() => {
    if (!visible) return
    const id = requestAnimationFrame(() => invalidate())
    return () => cancelAnimationFrame(id)
  }, [visible, invalidate])
  return null
}

interface StageProps {
  label: string
  /** Enquadramento para cada proporção (largura ÷ altura) do espaço livre. */
  view: (aspect: number) => View
  /** Ponto do instrumento que a câmera acompanha. */
  focus?: RefObject<Vector3 | null>
  light?: number
  /** Meia largura coberta pelas sombras e distância da parede do fundo. */
  reach?: number
  wall?: number
  /** Uma nota soa agora. */
  playing: boolean
  /** O que se espera da pessoa; muda quando a pergunta muda. Vazio, a cena pode parar. */
  asking?: string
  /** O aparelho não deu conta nem no nível mais simples: trocar pelo desenho. */
  onSlow: () => void
  children: ReactNode
}

export function Stage3D({ label, view, focus, light = 1, reach = 12, wall = 7, playing, asking = '', onSlow, children }: StageProps) {
  const [visible, setVisible] = useState(true)
  const [life, setLife] = useState(0)
  const beat = useMemo(newBeat, [life])
  const [level, setLevel] = useState(startLevel)
  const [shape, setShape] = useState({ aspect: 0, width: 1, height: 1 })
  const area = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLDivElement>(null)
  const room = useRef<Room | null>(null)
  useEffect(() => {
    // Rolada para fora da tela ou em outra aba, a cena não desenha nada.
    let seen = true
    const check = () => setVisible(seen && document.visibilityState === 'visible')
    const watch = new IntersectionObserver((all) => {
      seen = all.at(-1)!.isIntersecting
      check()
    }, { rootMargin: '80px' })
    watch.observe(canvas.current!)
    document.addEventListener('visibilitychange', check)
    return () => {
      watch.disconnect()
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  useLayoutEffect(() => {
    const measure = () => {
      // O desenho começa logo abaixo da fita de notas e vai até as bordas da tela. Na lição, sem fita,
      // começa um pouco acima da caixa quando há texto por cima, e se desfaz ali em vez de ser cortado.
      const play = area.current!.closest('.play')
      if (play) {
        const [box, whole] = [area.current!.getBoundingClientRect(), play.getBoundingClientRect()]
        const strip = play.querySelector(':scope > .strip')?.getBoundingClientRect().bottom
        const stacked = strip === undefined && box.width > whole.width * 0.7
        canvas.current!.style.top = `${(strip ?? (stacked ? box.top - 20 : whole.top)) - whole.top}px`
        canvas.current!.classList.toggle('soft', stacked)
      }
      const [a, c] = [area.current!.getBoundingClientRect(), canvas.current!.getBoundingClientRect()]
      if (!a.width || !a.height) return
      // Em pé, a frase por cima do palco ganha a sua faixa.
      const say = play?.querySelector<HTMLElement>(':scope > .say')
      const top = say && say.offsetHeight === 0 && a.height > a.width ? 52 : 0
      room.current = { x: a.left - c.left, y: a.top - c.top + top, width: a.width, height: a.height - top }
      setShape({ aspect: a.width / (a.height - top), width: c.width, height: c.height })
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(area.current!)
    watch.observe(canvas.current!)
    return () => watch.disconnect()
  }, [])
  const spin = useRef<Spin>({ from: null, x: 0, y: 0, wake: () => {} })
  const grab = (e: PointerEvent<HTMLElement>) => {
    spin.current.from = { x: e.clientX, y: e.clientY }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const drag = (e: PointerEvent<HTMLElement>) => {
    const s = spin.current
    if (!s.from) return
    s.y = clamp(s.y + (e.clientX - s.from.x) * 0.006, -0.75, 0.75)
    s.x = clamp(s.x + (e.clientY - s.from.y) * 0.006, -0.5, 0.8)
    s.from = { x: e.clientX, y: e.clientY }
    s.wake()
  }
  const drop = () => {
    Object.assign(spin.current, { from: null, x: 0, y: 0 })
    spin.current.wake()
  }
  const quality = qualityOf(level)
  const shot = useMemo(() => view(shape.aspect || 1), [view, shape.aspect])
  const change = (next: number | null) => (next === null ? onSlow() : setLevel(next))
  return (
    <div className="stage3d" role="img" aria-label={label} ref={area} onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}>
      <div className="stage3d-view" ref={canvas}>
        {shape.aspect > 0 && (
          <Canvas
            dpr={dprFor(quality, shape.width, shape.height)} shadows={{ type: PCFShadowMap }} camera={{ fov: 20, position: [0, 0, AWAY] }}
            key={life} frameloop={visible ? 'demand' : 'never'} onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextrestored', () => setLife((n) => n + 1), { once: true })}
            gl={{ antialias: true, alpha: true, powerPreference: 'low-power', toneMapping: NeutralToneMapping, toneMappingExposure: 1 }}
          >
            <QualityContext value={quality}><BeatContext value={beat}>
              <Pulse playing={playing} asking={asking} />
              <Wake visible={visible} />
              <Reflections power={light} />
              <CameraRig view={shot} room={room} focus={focus} />
              <Watch onLevel={change} />
              <Lights power={light} reach={reach} wall={wall} />
              <Turntable rest={shot.rest} spin={spin}>{children}</Turntable>
            </BeatContext></QualityContext>
          </Canvas>
        )}
      </div>
    </div>
  )
}
