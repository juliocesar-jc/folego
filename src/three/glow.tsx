import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, CylinderGeometry, ShaderMaterial, type Mesh } from 'three'
import { useTick } from './beat.tsx'
import { damp } from './motion.ts'

/** Anel de luz que abraça o tubo em volta de um furo. Meio furo é tracejado: de cima, o dedo esconde qual dos dois furinhos ficou livre. */
export function HoleGlow({ x, radius, ring, color, power, half = false }: { x: number; radius: number; ring: number; color: string; power: number; half?: boolean }) {
  const mesh = useRef<Mesh>(null)
  const { invalidate } = useThree()
  const geometry = useMemo(() => {
    const size = ring * 3
    const arc = Math.min(Math.PI, size / radius)
    const g = new CylinderGeometry(radius, radius, size, 24, 1, true, -arc / 2, arc)
    // Do eixo do cilindro para o do tubo: o arco fica centrado em +y.
    return g.rotateX(-Math.PI / 2).rotateY(Math.PI / 2)
  }, [radius, ring])
  const material = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { tint: { value: new Color() }, power: { value: 0 }, dash: { value: 0 } },
    vertexShader: 'varying vec2 p; void main() { p = (uv - 0.5) * 3.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec3 tint; uniform float power; uniform float dash; varying vec2 p;
      void main() {
        float d = length(p);
        float w = fwidth(d);
        float line = smoothstep(0.96 - w, 0.96 + w, d) * (1.0 - smoothstep(1.12 - w, 1.12 + w, d));
        line *= mix(1.0, smoothstep(-0.25, 0.25, sin(atan(p.y, p.x) * 7.0)), dash);
        float halo = exp(-abs(d - 1.03) * 5.5) * (1.0 - smoothstep(1.2, 1.5, d)) * 0.85 * (1.0 - dash * 0.6);
        gl_FragColor = vec4(mix(tint, vec3(1.0), line * 0.1), max(line, halo) * power);
        #include <colorspace_fragment>
      }`,
  }), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => invalidate(), [power, color, half, invalidate])
  useTick((dt) => {
    const u = material.uniforms
    u.power!.value = damp(u.power!.value, power, 16, dt)
    if (power > 0) {
      u.tint!.value.set(color)
      u.dash!.value = half ? 1 : 0
    }
    if (mesh.current) mesh.current.visible = u.power!.value > 0.01
    if (Math.abs(u.power!.value - power) > 0.01) invalidate()
  })
  return <mesh ref={mesh} geometry={geometry} material={material} position={[x, 0, 0]} renderOrder={3} />
}
