import { windAt } from './mirror-wind'
import { createCloudStream } from './mirror-layout'
import type { MirrorOptions } from '@/theme/themes/sky-mirror'

// An evolving density field, sampled more slowly than the ripples.
// The upper bound keeps work independent of the display's pixel density.
export function createClouds(width: number, horizon: number, options: MirrorOptions) {
  const scale = Math.min(1, Math.sqrt(210000 / (width * horizon)))
  const canvas = document.createElement('canvas')
  const w = canvas.width = Math.max(1, Math.round(width * scale))
  const h = canvas.height = Math.max(1, Math.round(horizon * scale))
  const c = canvas.getContext('2d')!
  const image = c.createImageData(w, h)
  const pixels = image.data
  const density = new Float32Array(w * h)
  const { coverage } = options
  const stream = createCloudStream(options, width / horizon)
  const { cells, span, offset } = stream.layout
  const storm = { x: stream.layout.stormX, strength: 1, span }
  let seed = 79
  const noise = Float32Array.from({ length: 256 * 256 }, () => {
    seed = seed * 16807 % 2147483647
    return seed / 1073741824 - 1
  })

  function sample(x: number, y: number) {
    const i = Math.floor(x)
    const j = Math.floor(y)
    const a = (j & 255) * 256
    const b = ((j + 1) & 255) * 256
    const left = i & 255
    const right = (i + 1) & 255
    const u = x - i
    const v = y - j
    const fx = u * u * (3 - 2 * u)
    const fy = v * v * (3 - 2 * v)
    const top = noise[a + left]! * (1 - fx) + noise[a + right]! * fx
    const bottom = noise[b + left]! * (1 - fx) + noise[b + right]! * fx
    return top * (1 - fy) + bottom * fy
  }

  const ramp = document.createElement('canvas')
  ramp.width = 256
  ramp.height = 1
  const brush = ramp.getContext('2d')!
  const colors = brush.createLinearGradient(0, 0, 256, 0)
  colors.addColorStop(0, '#425bc6')
  colors.addColorStop(.25, '#738ee0')
  colors.addColorStop(.55, '#bccff6')
  colors.addColorStop(.84, '#fff0f3')
  colors.addColorStop(1, '#fffffa')
  brush.fillStyle = colors
  brush.fillRect(0, 0, 256, 1)
  const palette = brush.getImageData(0, 0, 256, 1).data

  // Sample toward the light at several scales for broad shadows and
  // bright, scalloped edges. No frame or cloud silhouette is pre-rendered.
  function shade(x: number, y: number, step: number, direction: number) {
    return density[Math.max(0, y - step) * w + Math.max(0, Math.min(w - 1, x + direction * step))]!
  }

  // Project the same cells as the GPU pass. Reuse the projection between
  // frames, sampling it with the wind displacement before adding turbulence.
  const margin = Math.ceil(.17 * w / span)
  const stride = w + 2 * margin
  const projected = new Float32Array(stride * h)
  function project(source: typeof cells) {
    projected.fill(-1)
    for (const cell of source) {
      const reach = cell.radius + .4
      const left = Math.max(0, Math.floor((.5 + (cell.x - reach) / span) * w + margin))
      const right = Math.min(stride, Math.ceil((.5 + (cell.x + reach) / span) * w + margin))
      for (let y = 0; y < h; y++) {
        const dy = (1 - y / h - cell.y) * cell.squash
        if (Math.abs(dy) > reach) continue
        for (let x = left; x < right; x++) {
          const dx = ((x - margin) / w - .5) * span - cell.x
          const i = y * stride + x
          projected[i] = Math.max(projected[i]!, cell.radius - Math.sqrt(dx * dx + dy * dy))
        }
      }
    }
  }
  if (!options.evolve) project(cells)
  const near = Math.max(1, Math.round(h * .012))
  const smooth = (options.evolve || options.clock === 'cycle') && options.cloudLight === 'smooth'
  const previous = smooth ? canvas.cloneNode() as HTMLCanvasElement : undefined
  const blended = smooth ? canvas.cloneNode() as HTMLCanvasElement : undefined
  let last = -1
  function update(seconds: number, lightX: number) {
    const realtime = (options.evolve || options.clock === 'cycle') && options.cloudLight === 'realtime'
    if (!coverage || (!realtime && seconds - last < .16)) return
    if (previous && last >= 0) {
      const prior = previous.getContext('2d')!
      prior.globalCompositeOperation = 'copy'
      prior.drawImage(canvas, 0, 0)
    }
    const initial = last < 0
    last = seconds
    const { time } = windAt(options, seconds)
    if (options.evolve) {
      const bank = stream.sample(time)
      project(bank.cells)
      storm.x = bank.stormX
      storm.strength = bank.stormStrength
    }
    const travel = options.evolve ? time * stream.velocity * w / span : 0
    const wind = Math.sin(time * .041)
    for (let y = 0; y < h; y++) {
      const v = y / h
      const shift = wind * (.15 - .09 * v) * w / span
      const start = margin + y * stride - shift
      const index = Math.floor(start)
      const blend = start - index
      for (let x = 0; x < w; x++) {
        const d = projected[index + x]! * (1 - blend) + projected[index + x + 1]! * blend
        let value = Math.min(d + (coverage - .5) * .28, (.88 - v) * 2, .13)
        if (value > -.25) {
          let px = (x - shift - travel) / h * 5.5 + 43 + offset[0]
          let py = v * 5.5 + 25 + offset[1]
          let strength = .145
          for (let octave = 0; octave < 7; octave++) {
            const n = sample(px - time * .063, py + time * .029 * (octave + 1))
            value += strength * (.25 - .55 * Math.abs(n) + .44 * n)
            strength *= .55
            const next = px * 1.64 + py * 1.23
            py = py * 1.64 - px * 1.23
            px = next
          }
        }
        density[y * w + x] = value
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        const d = density[i]!
        pixels[i * 4 + 3] = (d + .004) * 12500
        if (d < -.004) continue
        const direction = x < lightX * w ? 1 : -1
        const light = .54 + options.light.scattering * .11 + 4 * (d - Math.max(-.012, shade(x, y, near, direction)))
          + 2 * (d - Math.max(-.02, shade(x, y, near * 4, direction))) - 1.1 * Math.max(0, shade(x, y, near * 12, direction))
          + (.56 - y / h) * .39
        const key = 4 * Math.min(255, Math.max(0, Math.round(255 * light)))
        pixels[4 * i] = palette[key]!
        pixels[4 * i + 1] = palette[key + 1]!
        pixels[4 * i + 2] = palette[key + 2]!
      }
    }
    c.putImageData(image, 0, 0)
    if (initial && previous) previous.getContext('2d')!.drawImage(canvas, 0, 0)
  }
  return {
    storm,
    frame(seconds: number, lightX: number) {
      update(seconds, lightX)
      if (!previous || !blended || !coverage) return canvas
      const mix = blended.getContext('2d')!
      const weight = Math.min(1, (seconds - last) / .16)
      mix.globalCompositeOperation = 'copy'
      mix.globalAlpha = 1 - weight
      mix.drawImage(previous, 0, 0)
      mix.globalCompositeOperation = 'lighter'
      mix.globalAlpha = weight
      mix.drawImage(canvas, 0, 0)
      return blended
    },
    visibility(x: number, y: number) {
      if (x < 0 || x >= 1 || y < 0 || y >= 1) return 0
      return 1 - pixels[(Math.floor(y * h) * w + Math.floor(x * w)) * 4 + 3]! / 255
    },
  }
}
