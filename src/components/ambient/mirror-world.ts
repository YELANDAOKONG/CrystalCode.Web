import {
  DoubleSide, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial,
  Vector3, WebGLRenderTarget, type Texture, type WebGLRenderer,
} from 'three'
import type { MirrorOptions } from '@/theme/themes/sky-mirror'
import common from './mirror-light.glsl?raw'
import oceanVertex from './mirror-ocean.vert.glsl?raw'
import oceanFragment from './mirror-ocean.frag.glsl?raw'
import terrainVertex from './mirror-island.vert.glsl?raw'
import terrainFragment from './mirror-island.frag.glsl?raw'

export function createWorld(renderer: WebGLRenderer, sky: Texture,
  shared: Record<string, { value: unknown }>) {
  const world = new Scene()
  const camera = new PerspectiveCamera(52, 1, .1, 3000)
  const reflected = new PerspectiveCamera()
  const reflection = new WebGLRenderTarget(1, 1)
  const uniforms = {
    ...shared, sky: { value: sky }, reflection: { value: reflection.texture },
    eye: { value: 3 }, swell: { value: .5 }, turquoise: { value: .35 },
    relief: { value: 1 }, extent: { value: 1 }, sunDir: { value: new Vector3() },
  }
  const backdrop = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { sky: uniforms.sky }, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 uvSky;
      void main() {
        uvSky = vec2(uv.x, (uv.y - .45) / .55);
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 uvSky;
      uniform sampler2D sky;
      void main() { gl_FragColor = vec4(texture(sky,uvSky).rgb,1.); }`,
  }))
  backdrop.renderOrder = -1
  const land = new Mesh(new PlaneGeometry(2, 1, 320, 104), new ShaderMaterial({
    uniforms, side: DoubleSide, vertexShader: terrainVertex, fragmentShader: common + terrainFragment,
  }))
  const sea = new Mesh(new PlaneGeometry(2, 1, 144, 112), new ShaderMaterial({
    uniforms, side: DoubleSide, vertexShader: oceanVertex, fragmentShader: common + oceanFragment,
  }))
  // Both grids expand into world coordinates on the GPU.
  for (const mesh of [backdrop, land, sea]) {
    mesh.frustumCulled = false
    world.add(mesh)
  }
  let refresh = true
  return {
    configure(width: number, height: number, options: MirrorOptions) {
      camera.aspect = width / height
      camera.fov = options.fieldOfView
      camera.position.y = options.eyeHeight
      camera.updateProjectionMatrix()
      // Keep the horizon at 45% from the bottom, matching the sky target.
      camera.projectionMatrix.elements[9] = .1
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      reflected.copy(camera)
      reflected.position.y *= -1
      uniforms.eye.value = options.eyeHeight
      uniforms.extent.value = camera.aspect / camera.projectionMatrix.elements[5]
      uniforms.swell.value = options.swell
      uniforms.turquoise.value = options.turquoise
      uniforms.relief.value = options.relief
      land.visible = options.islands
      const scale = Math.min(1, Math.sqrt(650000 / (width * height)))
      reflection.setSize(Math.ceil(width * scale), Math.ceil(height * scale))
      refresh = true
    },
    draw(updateLight: boolean, x: number, y: number) {
      if (updateLight || refresh) {
        uniforms.sunDir.value.set((2*x - 1) * uniforms.extent.value,
          1.1 * y / camera.projectionMatrix.elements[5], -1).normalize()
        // A second view below sea level captures the hidden sides of ridges.
        sea.visible = false
        renderer.setRenderTarget(reflection)
        renderer.render(world, reflected)
        renderer.setRenderTarget(null)
        sea.visible = true
        refresh = false
      }
      renderer.render(world, camera)
    },
    dispose() {
      reflection.dispose()
      for (const mesh of [backdrop, land, sea]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    },
  }
}
