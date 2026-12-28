import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, InstancedBufferAttribute, InstancedBufferGeometry, PlaneGeometry, ShaderMaterial, Vector2, Vector3, type Mesh } from 'three'
import { useTick } from './beat.tsx'
import { calm, damp } from './motion.ts'
import { useQuality } from './quality.ts'
import type { Point } from './stage.tsx'

export const AIR = { blow: '#ff7a45', draw: '#4fb0ff' }

const RIBBON = {
  // t vai de 0 (no instrumento) a 1 (longe). Cada fita gira em volta do caminho e vira a face para a câmera.
  vertex: /* glsl */ `
    attribute float seed;
    uniform vec3 near; uniform vec3 far; uniform vec3 sag; uniform float time; uniform float spread; uniform float size;
    varying float t; varying float side; varying float own;
    vec3 way(float k) {
      vec3 axis = normalize(far - near);
      vec3 a = normalize(cross(axis, abs(axis.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
      vec3 b = cross(axis, a);
      float turn = seed * 6.2832 + k * (1.1 + 0.8 * sin(seed * 40.0)) + time * 0.25;
      float r = spread * pow(k, 1.35) * (0.45 + 0.55 * fract(seed * 7.3)) + 0.03;
      return mix(near, far, k) + sag * k * k + (a * cos(turn) + b * sin(turn) * 0.8) * r;
    }
    void main() {
      t = position.x + 0.5; side = position.y * 2.0; own = seed;
      vec4 p = modelViewMatrix * vec4(way(t), 1.0);
      vec4 q = modelViewMatrix * vec4(way(t + 0.02), 1.0);
      vec3 across = normalize(cross(q.xyz - p.xyz, p.xyz));
      p.xyz += across * side * size * (0.35 + 0.65 * sqrt(t)) * (0.7 + 0.6 * fract(seed * 3.7));
      gl_Position = projectionMatrix * p;
    }`,
  // Cada fita leva riscos de luz com cabeça e cauda: a cabeça mostra para onde o ar vai.
  fragment: /* glsl */ `
    uniform vec3 tint; uniform float power; uniform float time; uniform float inward; uniform float speed;
    varying float t; varying float side; varying float own;
    void main() {
      float u = fract(inward * t * 1.15 + time * speed * (0.85 + 0.3 * fract(own * 5.1)) + own * 3.0);
      float comet = exp(-3.4 * u) * smoothstep(0.0, 0.05, u);
      float soft = pow(max(0.0, 1.0 - side * side), 2.0);
      float core = pow(max(0.0, 1.0 - side * side), 9.0);
      float ends = smoothstep(0.0, 0.07, t) * (1.0 - smoothstep(0.62, 1.0, t));
      float a = (comet * 1.15 + 0.10) * soft * ends * power;
      vec3 c = mix(tint, vec3(1.0, 0.97, 0.92), 0.5 * core * comet);
      gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }`,
}

export interface AirProps {
  /** Ponto no instrumento e ponto de onde o ar vem (ou para onde vai). */
  near: Point
  far: Point
  /** Curva do caminho. */
  sag?: Point
  /** `true` quando o ar entra no instrumento. */
  inward: boolean
  color: string
  on: boolean
  /** Dica do que tocar, ainda sem som. */
  faint?: boolean
  spread?: number
  size?: number
}

export function Air({ near, far, sag = [0, 0, 0], inward, color, on, faint = false, spread = 0.5, size = 0.1 }: AirProps) {
  const { ribbons } = useQuality()
  const { invalidate } = useThree()
  const mesh = useRef<Mesh>(null)
  const still = useMemo(calm, [])
  const geometry = useMemo(() => {
    const strip = new PlaneGeometry(1, 1, 28, 2)
    const g = new InstancedBufferGeometry()
    g.index = strip.index
    g.setAttribute('position', strip.getAttribute('position'))
    g.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: ribbons }, (_, i) => (i * 0.618034 + 0.13) % 1), 1))
    g.instanceCount = ribbons
    return g
  }, [ribbons])
  const material = useMemo(() => new ShaderMaterial({
    vertexShader: RIBBON.vertex, fragmentShader: RIBBON.fragment, transparent: true, depthWrite: false, side: 2, toneMapped: false,
    uniforms: {
      near: { value: new Vector3() }, far: { value: new Vector3() }, sag: { value: new Vector3() }, tint: { value: new Color() }, time: { value: 0 },
      power: { value: 0 }, inward: { value: 1 }, speed: { value: 1 }, spread: { value: 0.5 }, size: { value: 0.1 },
    },
  }), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => invalidate(), [on, faint, inward, invalidate])
  useTick((dt, { live }) => {
    const u = material.uniforms
    const goal = on ? (faint ? 0.4 : 1) : 0
    u.power!.value = damp(u.power!.value, goal, on ? 18 : 24, dt)
    if (mesh.current) mesh.current.visible = u.power!.value > 0.01
    if (!on && u.power!.value < 0.01) return
    u.near!.value.set(...near)
    u.far!.value.set(...far)
    u.sag!.value.set(...sag)
    // A cor muda só com o ar visível: ao sumir, mantém a da nota que acabou.
    if (on) {
      u.tint!.value.set(color)
      u.inward!.value = inward ? 1 : -1
    }
    u.speed!.value = faint ? 0.55 : 1.05
    u.spread!.value = spread
    u.size!.value = size
    // Com a cena em repouso as fitas param onde estão, e ninguém pede quadro novo.
    u.time!.value += (still ? dt * 0.35 : dt) * live
    if (live > 0 || Math.abs(u.power!.value - goal) > 0.01) invalidate()
  })
  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />
}

/** Moldura de luz de cantos redondos: contorno fino, miolo aceso e halo que se desfaz. */
export function haloMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { tint: { value: new Color() }, power: { value: 0 }, box: { value: new Vector2(0.3, 0.3) }, round: { value: 0.1 }, line: { value: 0.03 }, glow: { value: 0.3 }, fill: { value: 0 } },
    vertexShader: 'varying vec2 p; void main() { p = position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec3 tint; uniform float power; uniform vec2 box; uniform float round; uniform float line; uniform float glow; uniform float fill; varying vec2 p;
      void main() {
        vec2 q = abs(p) - box + round;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round;
        float w = fwidth(d);
        float edge = 1.0 - smoothstep(line - w, line + w, abs(d));
        float out_ = exp(-max(d, 0.0) / glow * 3.2) * step(0.0, d) * 0.5;
        // Mais forte no meio: dentro do furo, a luz vem do fundo.
        float in_ = fill * (1.0 - smoothstep(-0.02, 0.02, d)) * (0.62 + 0.38 * exp(-dot(p, p) * 14.0));
        float a = max(edge, max(out_, in_)) * power;
        gl_FragColor = vec4(mix(tint, vec3(1.0), edge * 0.12), a);
        #include <colorspace_fragment>
      }`,
  })
}
