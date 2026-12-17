import { cloudLayout, MAX_CELLS } from './mirror-layout'
import type { MirrorOptions } from '@/theme/themes/sky-mirror'
import {
  Camera, Vector3, Data3DTexture, LinearFilter, Mesh, PlaneGeometry, RedFormat,
  RepeatWrapping, ShaderMaterial, WebGLRenderer, WebGLRenderTarget,
} from 'three'
import skyShader from './mirror-sky.glsl?raw'
import waterShader from './mirror-water.glsl?raw'

const vertexShader = `
  varying vec2 coord;
  void main() {
    coord = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`

function turbulence() {
  const data = new Uint8Array(64 ** 3)
  let seed = 725
  for (let i = 0; i < data.length; i++) {
    seed = seed * 16807 % 2147483647
    data[i] = seed >>> 23
  }
  const field = new Data3DTexture(data, 64, 64, 64)
  field.format = RedFormat
  field.wrapS = field.wrapT = field.wrapR = RepeatWrapping
  field.minFilter = field.magFilter = LinearFilter
  field.needsUpdate = true
  return field
}

export function createMirrorRenderer(canvas: HTMLCanvasElement, onFailure: () => void) {
  const context = canvas.getContext('webgl2', { alpha: false, powerPreference: 'low-power' })
  if (!context) return null
  const renderer = new WebGLRenderer({ canvas, context })
  renderer.debug.onShaderError = () => queueMicrotask(onFailure)
  const camera = new Camera()
  const plane = new PlaneGeometry(2, 2)
  const field = turbulence()
  const sky = new WebGLRenderTarget(1, 1, { depthBuffer: false })
  const uniforms = {
    seconds: { value: 0 },
    span: { value: 0 },
    cells: { value: new Float32Array(MAX_CELLS * 4) },
    squash: { value: new Float32Array(MAX_CELLS) },
    cellCount: { value: 0 },
    islandShift: { value: 0 },
    offset: { value: new Vector3() },
    coverage: { value: .5 },
    islands: { value: true },
    waves: { value: 1 },
    rain: { value: 0 },
    stormX: { value: 0 },
    wind: { value: 1 },
    field: { value: field },
    night: { value: false },
  }
  const air = new ShaderMaterial({ defines: { MAX_CELLS }, uniforms, vertexShader, fragmentShader: skyShader })
  const sea = new ShaderMaterial({
    uniforms: { ...uniforms, sky: { value: sky.texture } },
    vertexShader, fragmentShader: waterShader,
  })
  const quad = new Mesh(plane, air)
  quad.frustumCulled = false
  let lastSky = -1
  return {
    configure(width: number, height: number, night: boolean, options: MirrorOptions) {
      if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
      const { coverage, islands, wind, waves } = options
      const bank = cloudLayout(options, width / (height * .55))
      uniforms.span.value = bank.span
      uniforms.offset.value.set(...bank.offset)
      uniforms.islandShift.value = bank.islandShift
      uniforms.cellCount.value = bank.cells.length
      bank.cells.forEach(({ x, y, z, radius, squash }, i) => {
        uniforms.cells.value.set([x, y, z, radius], i * 4)
        uniforms.squash.value[i] = squash
      })
      uniforms.rain.value = options.rain
      uniforms.stormX.value = bank.stormX
      uniforms.coverage.value = coverage
      uniforms.islands.value = islands
      uniforms.wind.value = wind
      uniforms.waves.value = waves
      // The volumetric pass changes slowly and is softened by the panel blur.
      const scale = Math.min(1, Math.sqrt(240000 / (width * height * .55)))
      sky.setSize(Math.ceil(width * scale), Math.ceil(height * .55 * scale))
      uniforms.night.value = night
      lastSky = -1
    },
    draw(seconds: number) {
      uniforms.seconds.value = seconds
      if (seconds - lastSky >= .16) {
        lastSky = seconds
        renderer.setRenderTarget(sky)
        quad.material = air
        renderer.render(quad, camera)
        renderer.setRenderTarget(null)
      }
      quad.material = sea
      renderer.render(quad, camera)
    },
    dispose() {
      sky.dispose()
      air.dispose()
      sea.dispose()
      plane.dispose()
      field.dispose()
      renderer.dispose()
    },
  }
}
