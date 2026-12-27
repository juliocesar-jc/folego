import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, ShaderMaterial, Vector3, type Texture, type WebGLRenderer } from 'three'

/**
 * Estúdio de foto de produto, feito no aparelho em vez de baixado: caixas de luz com queda suave nas bordas,
 * sala escura para dar contraste e um rebatedor quente por baixo. É o reflexo delas que desenha o metal e o verniz.
 */
export function studio(gl: WebGLRenderer): Texture {
  const scene = new Scene()
  const room = new Mesh(new BoxGeometry(40, 40, 40), new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // Mais claro em cima e atrás da câmera; o chão puxa para o verde do palco.
    fragmentShader: 'varying vec3 at; void main() { vec3 d = normalize(at); float up = d.y * 0.5 + 0.5; vec3 c = mix(vec3(0.060, 0.085, 0.078), vec3(0.20, 0.21, 0.21), smoothstep(0.2, 1.0, up)); c += vec3(0.10, 0.10, 0.09) * smoothstep(0.1, 1.0, d.z); gl_FragColor = vec4(c, 1.0); }',
  }))
  scene.add(room)
  const box = (w: number, h: number, at: [number, number, number], color: string, power: number, edge = 0.25) => {
    const m = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { tint: { value: new Color(color).multiplyScalar(power) }, edge: { value: edge } },
      vertexShader: 'varying vec2 p; void main() { p = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 tint; uniform float edge; varying vec2 p; void main() { vec2 q = smoothstep(vec2(0.0), vec2(edge), p) * smoothstep(vec2(0.0), vec2(edge), 1.0 - p); float core = 0.55 + 0.45 * exp(-8.0 * dot(p - 0.5, p - 0.5)); gl_FragColor = vec4(tint * core, q.x * q.y); }',
    }))
    m.position.set(...at)
    m.lookAt(new Vector3())
    scene.add(m)
  }
  // Principal, grande e um pouco à esquerda; faixa de cima; recortes laterais; contraluz.
  box(13, 8, [-7, 11, 9], '#fff3e2', 7.5)
  box(22, 2.2, [0, 14, -2], '#ffffff', 9, 0.4)
  box(30, 8, [3, 13, -9], '#eaf2ff', 1.9, 0.5)
  box(3, 13, [-16, 2, 3], '#ffe4c4', 4.2, 0.4)
  box(3.4, 14, [16, 3, 1], '#cfe6ff', 5, 0.4)
  box(20, 5, [2, 6, -15], '#e6f4ff', 4, 0.45)
  box(26, 9, [0, -11, 8], '#ffe2b8', 1.5, 0.45)
  box(26, 5, [0, -11, -6], '#ffeccd', 1.6, 0.45)
  box(14, 3, [-3, -5, 15], '#ffffff', 1.1, 0.45)
  const maker = new PMREMGenerator(gl)
  const { texture } = maker.fromScene(scene, 0.012, 0.1, 100, { size: 256 })
  maker.dispose()
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return
    o.geometry.dispose()
    ;(o.material as MeshBasicMaterial).dispose()
  })
  return texture
}
