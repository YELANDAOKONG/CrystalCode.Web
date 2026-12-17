import type { MirrorOptions } from '@/theme/themes/sky-mirror'

// An evolving density field, sampled more slowly than the ripples.
// The upper bound keeps work independent of the display's pixel density.
export function createClouds(width: number, horizon: number, night: boolean, options: MirrorOptions) {
  const scale = Math.min(1, Math.sqrt(210000 / (width * horizon)))
  const canvas = document.createElement('canvas')
  const w = canvas.width = Math.max(1, Math.round(width * scale))
  const h = canvas.height = Math.max(1, Math.round(horizon * scale))
  const c = canvas.getContext('2d')!
  const image = c.createImageData(w, h)
  const pixels = image.data
  const density = new Float32Array(w * h)
  const { variation, coverage } = options
  let seed = 79 + Math.round(options.seed * variation)
  const anchor = .4 + .34 * variation * ((options.seed * 48271 % 2147483647) / 1073741824 - 1)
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
  colors.addColorStop(0, night ? '#192058' : '#425bc6')
  colors.addColorStop(.25, night ? '#333777' : '#738ee0')
  colors.addColorStop(.55, night ? '#665ea5' : '#bccff6')
  colors.addColorStop(.84, night ? '#b6acdf' : '#fff0f3')
  colors.addColorStop(1, night ? '#dfd6f7' : '#fffffa')
  brush.fillStyle = colors
  brush.fillRect(0, 0, 256, 1)
  const palette = brush.getImageData(0, 0, 256, 1).data

  // Sample toward the light at several scales for broad shadows and
  // bright, scalloped edges. No frame or cloud silhouette is pre-rendered.
  function shade(x: number, y: number, step: number) {
    return density[Math.max(0, y - step) * w + Math.min(w - 1, x + step)]!
  }

  const span = Math.max(w, h * 2.1)
  const near = Math.max(1, Math.round(h * .012))
  let last = -1
  return (time: number) => {
    if (!coverage || time - last < .16) return canvas
    last = time
    for (let x = 0; x < w; x++) {
      const u = (x - w * anchor) / span - Math.sin(time * .04) * .035
      const peak = .49 * Math.exp(-((u * 5) ** 2)) + .21 * Math.exp(-(((u - .46) * 7) ** 2))
      for (let y = 0; y < h; y++) {
        const v = y / h
        let value = Math.min(v - .68 + peak, (.86 - v) * 4, .13)
        value += (coverage - .5) * .26
        if (value > -.25) {
          let px = (x - w * anchor) / h * 5.5 - .44 * Math.sin(time * .04) + 43
          let py = v * 5.5 + 25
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
        const light = .61 + 4 * (d - Math.max(-.012, shade(x, y, near)))
          + 2 * (d - Math.max(-.02, shade(x, y, near * 4))) - 1.1 * Math.max(0, shade(x, y, near * 12))
          + (.56 - y / h) * .39
        const key = 4 * Math.min(255, Math.max(0, Math.round(255 * light)))
        pixels[4 * i] = palette[key]!
        pixels[4 * i + 1] = palette[key + 1]!
        pixels[4 * i + 2] = palette[key + 2]!
      }
    }
    c.putImageData(image, 0, 0)
    return canvas
  }
}
