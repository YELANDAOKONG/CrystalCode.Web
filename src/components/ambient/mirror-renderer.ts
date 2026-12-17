import { windAt } from './mirror-wind'
import { createCloudStream, MAX_CELLS } from './mirror-layout'
import type { MirrorOptions } from '@/theme/themes/sky-mirror'
import {
  Camera, Vector2, Vector3, Data3DTexture, LinearFilter, Mesh, PlaneGeometry, RedFormat,
  RepeatWrapping, ShaderMaterial, WebGLRenderer, WebGLRenderTarget,
} from 'three'
import { createWorld } from './mirror-world'
import { lightingAt } from './mirror-light'
import common from './mirror-light.glsl?raw'
import atmosphere from './mirror-air.glsl?raw'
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
  const interval = .16
  let ahead: WebGLRenderTarget | undefined
  let rawSky = new WebGLRenderTarget(1, 1, { depthBuffer: false })
  let options: MirrorOptions
  let stream: ReturnType<typeof createCloudStream>
  let dark = false
  const lighting = {
    halo: { value: 0 }, haze: { value: 0 }, scattering: { value: 0 },
    rim: { value: 0 }, shafts: { value: 0 }, shadow: { value: 0 },
    glint: { value: 0 }, rainLight: { value: 0 }, flare: { value: 0 },
    tone: { value: 0 }, stars: { value: 0 },
  }
  const uniforms = {
    source: { value: new Vector2() },
    radiance: { value: new Vector3() },
    aspect: { value: 1 },
    day: { value: 1 },
    dusk: { value: 0 },
    ...lighting,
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
    stormStrength: { value: 1 },
    cloudTime: { value: 0 },
    waveTime: { value: 0 },
    advection: { value: 0 },
    wind: { value: 1 },
    field: { value: field },
  }
  const air = new ShaderMaterial({ defines: { MAX_CELLS }, uniforms, vertexShader, fragmentShader: common + skyShader })
  const samples = {
    rawSky: { value: rawSky.texture },
    nextSky: { value: rawSky.texture },
    blend: { value: 0 },
    drift: { value: new Vector2() },
  }
  const composite = new ShaderMaterial({
    uniforms: { ...uniforms, ...samples },
    vertexShader, fragmentShader: common + atmosphere,
  })
  const sea = new ShaderMaterial({
    uniforms: { ...uniforms, sky: { value: sky.texture } },
    vertexShader, fragmentShader: common + waterShader,
  })
  const quad = new Mesh(plane, air)
  quad.frustumCulled = false
  let world: ReturnType<typeof createWorld> | undefined
  let lastSky = -1
  let predicted = false
  let smooth = false

  function setLight(cycleSeconds: number) {
    const { x, y, day, dusk, moon, power } = lightingAt(options, dark, cycleSeconds)
    uniforms.source.value.set(x, y)
    uniforms.day.value = day
    uniforms.dusk.value = dusk
    const tint = uniforms.radiance.value
    if (moon) tint.set(.69, .81, 1)
    else tint.set(1, .97 - dusk * .4, .91 - dusk * .64)
    tint.multiplyScalar(power)
  }

  function setCells(bank: Pick<typeof stream.layout, 'cells'>) {
    uniforms.cellCount.value = bank.cells.length
    bank.cells.forEach(({ x, y, z, radius, squash }, i) => {
      const offset = i * 4
      uniforms.cells.value[offset] = x
      uniforms.cells.value[offset + 1] = y
      uniforms.cells.value[offset + 2] = z
      uniforms.cells.value[offset + 3] = radius
      uniforms.squash.value[i] = squash
    })
  }

  function renderClouds(target: WebGLRenderTarget, time: number, cycleSeconds: number) {
    const { time: cloudTime, speed } = windAt(options, time)
    uniforms.wind.value = speed
    uniforms.cloudTime.value = cloudTime
    if (options.evolve) {
      const frame = stream.sample(cloudTime)
      setCells(frame)
      uniforms.stormX.value = frame.stormX
      uniforms.stormStrength.value = frame.stormStrength
    }
    uniforms.seconds.value = time
    setLight(cycleSeconds)
    renderer.setRenderTarget(target)
    quad.material = air
    renderer.render(quad, camera)
  }

  return {
    configure(width: number, height: number, night: boolean, settings: MirrorOptions) {
      options = settings
      dark = night
      uniforms.aspect.value = width / (height * .55)
      for (const key of Object.keys(lighting) as (keyof typeof lighting)[]) {
        lighting[key].value = options.light[key]
      }
      if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
      const { coverage, islands, wind, waves } = options
      stream = createCloudStream(options, uniforms.aspect.value)
      const bank = stream.layout
      uniforms.span.value = bank.span
      uniforms.offset.value.set(...bank.offset)
      uniforms.islandShift.value = bank.islandShift
      setCells(bank)
      uniforms.advection.value = options.evolve ? stream.velocity : 0
      uniforms.stormStrength.value = 1
      uniforms.rain.value = options.rain
      uniforms.stormX.value = bank.stormX
      uniforms.coverage.value = coverage
      uniforms.islands.value = islands && !options.spatial
      uniforms.wind.value = wind
      uniforms.waves.value = waves
      // The volumetric pass changes slowly and is softened by the panel blur.
      const scale = Math.min(1, Math.sqrt(240000 / (width * height * .55)))
      sky.setSize(Math.ceil(width * scale), Math.ceil(height * .55 * scale))
      rawSky.setSize(sky.width, sky.height)
      smooth = options.cloudLight === 'smooth'
      if (smooth) {
        ahead?.setSize(sky.width, sky.height)
      } else {
        ahead?.dispose()
        ahead = undefined
      }
      if (options.spatial) {
        world ??= createWorld(renderer, sky.texture, uniforms)
        world.configure(width, height, options)
      } else {
        world?.dispose()
        world = undefined
      }
      lastSky = -1
    },
    draw(seconds: number, cycleSeconds = seconds) {
      const cycling = options.clock === 'cycle'
      const realtime = options.cloudLight === 'realtime'
      // Predict the next sample on the same timeline as the sun. Reuse
      // it at the interval boundary without delaying the live light.
      const elapsed = seconds - lastSky
      const reset = lastSky < 0 || elapsed < 0 || elapsed >= 2 * interval
      const updateClouds = reset || realtime || elapsed >= interval
      if (updateClouds) {
        if (smooth && !reset && ahead && predicted) {
          const previous = rawSky
          rawSky = ahead
          ahead = previous
          lastSky += interval
        } else {
          lastSky = seconds
          renderClouds(rawSky, seconds, cycleSeconds)
        }
        predicted = false
      }
      if (smooth && !predicted && seconds > lastSky) {
        ahead ??= rawSky.clone()
        const lead = lastSky + interval - seconds
        renderClouds(ahead, seconds + lead, cycleSeconds + lead)
        predicted = true
      }
      uniforms.seconds.value = seconds
      uniforms.waveTime.value = windAt(options, seconds).time
      const updateLight = cycling || smooth || updateClouds
      if (updateLight) {
        setLight(cycleSeconds)
        samples.rawSky.value = rawSky.texture
        samples.nextSky.value = ahead?.texture ?? rawSky.texture
        samples.blend.value = predicted ? (seconds - lastSky) / interval : 0
        if (predicted && options.evolve) {
          const start = windAt(options, lastSky).time
          const end = windAt(options, lastSky + interval).time
          const scale = stream.velocity / stream.layout.span
          const now = uniforms.waveTime.value
          samples.drift.value.set((start - now) * scale, (end - now) * scale)
        } else {
          samples.drift.value.set(0, 0)
        }
        renderer.setRenderTarget(sky)
        quad.material = composite
        renderer.render(quad, camera)
        renderer.setRenderTarget(null)
      }
      if (world) {
        const { x, y } = uniforms.source.value
        world.draw(updateLight, x, y)
        return
      }
      quad.material = sea
      renderer.render(quad, camera)
    },
    dispose() {
      world?.dispose()
      ahead?.dispose()
      rawSky.dispose()
      composite.dispose()
      sky.dispose()
      air.dispose()
      sea.dispose()
      plane.dispose()
      field.dispose()
      renderer.dispose()
    },
  }
}
