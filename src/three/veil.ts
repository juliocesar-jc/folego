import { Matrix4, Mesh, MeshBasicMaterial, SkinnedMesh, Vector4, type MeshStandardMaterial, type Object3D } from 'three'

/** Trecho de tecla, no espaço do instrumento, que a mão não pode esconder. */
export interface Window {
  /** Meio e meia largura da tecla. */
  x: number
  half: number
  /** Onde a tecla começa, atrás, e onde acaba, na frente. */
  back: number
  front: number
  /** Altura do topo da tecla. */
  top: number
}

/** Quanto da mão resta sobre a tecla, no meio do dedo e na beirada: a cor passa e o contorno fica. */
const LEFT = 0.42
const RIM = 0.5

const DEPTH = new MeshBasicMaterial({ colorWrite: false, transparent: true })

/**
 * Deixa pele e unhas translúcidas só onde, vistas da câmera, estão na frente da tecla.
 * A conta segue o olhar até o topo da tecla, então vale para qualquer ângulo e formato de tela.
 */
export function seeThrough(hand: Object3D) {
  const uniforms = {
    keyFromView: { value: new Matrix4() },
    keyBox: { value: new Vector4() },
    keyTop: { value: 0 },
    keyOn: { value: 0 },
  }
  const meshes: Mesh[] = []
  hand.traverse((o) => { if (o instanceof Mesh && /^(pele|unha)$/.test((o.material as MeshStandardMaterial).name)) meshes.push(o) })
  for (const mesh of meshes) {
    const material = mesh.material as MeshStandardMaterial
    if (!material.userData.veiled) {
      material.userData.veiled = true
      material.transparent = true
      const before = material.onBeforeCompile
      material.onBeforeCompile = (shader, renderer) => {
        before.call(material, shader, renderer)
        Object.assign(shader.uniforms, uniforms)
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform mat4 keyFromView;\nuniform vec4 keyBox;\nuniform float keyTop;\nuniform float keyOn;')
          .replace('#include <opaque_fragment>', `if ( keyOn > 0.0 ) {
            vec3 eye = keyFromView[ 3 ].xyz;
            vec3 here = ( keyFromView * vec4( - vViewPosition, 1.0 ) ).xyz;
            vec3 hit = eye + ( here - eye ) * ( ( keyTop - eye.y ) / ( here.y - eye.y ) );
            float cover = 1.0 - smoothstep( keyBox.y - 0.02, keyBox.y + 0.09, abs( hit.x - keyBox.x ) );
            cover *= smoothstep( keyBox.z - 0.12, keyBox.z, hit.z ) * ( 1.0 - smoothstep( keyBox.w, keyBox.w + 0.12, hit.z ) );
            float edge = 1.0 - abs( dot( normal, normalize( vViewPosition ) ) );
            diffuseColor.a *= mix( 1.0, ${LEFT} + ${RIM} * edge * edge, cover * keyOn );
          }
          #include <opaque_fragment>`)
      }
      // Sem isto o programa da pele opaca, igual no resto, seria reaproveitado.
      material.customProgramCacheKey = () => `veu-${material.name}`
    }
    // Primeiro só a profundidade: sem ela, a parte translúcida mostraria o avesso da mão.
    const depth = mesh instanceof SkinnedMesh ? new SkinnedMesh(mesh.geometry, DEPTH) : new Mesh(mesh.geometry, DEPTH)
    if (depth instanceof SkinnedMesh && mesh instanceof SkinnedMesh) depth.bind(mesh.skeleton, mesh.bindMatrix)
    depth.position.copy(mesh.position)
    depth.quaternion.copy(mesh.quaternion)
    depth.scale.copy(mesh.scale)
    depth.frustumCulled = false
    // Depois da luz da tecla, para ela aparecer por baixo.
    depth.renderOrder = 3.5
    mesh.renderOrder = 4
    mesh.parent!.add(depth)
  }
  return {
    set(window: Window | null, keyFromView: Matrix4) {
      uniforms.keyOn.value = window ? 1 : 0
      if (!window) return
      uniforms.keyFromView.value.copy(keyFromView)
      uniforms.keyBox.value.set(window.x, window.half, window.back, window.front)
      uniforms.keyTop.value = window.top
    },
  }
}
