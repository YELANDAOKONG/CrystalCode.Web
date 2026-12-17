import type { MirrorOptions } from '@/theme/themes/sky-mirror'
import { cloudLayout } from './mirror-layout'
import { createClouds } from './mirror-clouds'

function layer(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')!
}

function islands(width: number, horizon: number, night: boolean) {
  const height = Math.ceil(horizon * .14)
  const ridge = layer(width, height)
  for (const [i, color] of (night ? ['#575088', '#302f64', '#161c46'] : ['#8894db', '#5d74bf', '#344f9f']).entries()) {
    ridge.fillStyle = color
    ridge.beginPath()
    ridge.moveTo(0, height)
    for (let x = 0; x <= width; x++) {
      const u = x / width
      const t = u * 24 + i * 4
      const peak = Math.exp(-(((u - [.72, .25, .34][i]!) * 7) ** 2))
      const relief = .13 * Math.sin(t) + .065 * Math.cos(2.76 * t) + .032 * Math.sin(6 * t)
        + .013 * Math.cos(13 * t) + .008 * Math.sin(61 * t)
      ridge.lineTo(x, height * (1 - Math.max(0, .18 - i * .09 + .52 * peak + relief)))
    }
    ridge.lineTo(width, height)
    ridge.fill()
  }
  return ridge.canvas
}

export function createMirror(ctx: CanvasRenderingContext2D, night: boolean, options: MirrorOptions) {
  const { width, height } = ctx.canvas
  const horizon = Math.ceil(height * .545)
  const depth = height - horizon
  const sky = layer(width, horizon)
  const clouds = createClouds(width, horizon, night, options)
  const { rain } = options
  const storm = cloudLayout(options, width / horizon)
  const ridge = islands(width, horizon, night)
  const blue = sky.createLinearGradient(0, 0, 0, horizon)
  blue.addColorStop(0, night ? '#090f33' : '#2449bc')
  blue.addColorStop(.55, night ? '#263578' : '#4c8be3')
  blue.addColorStop(.87, night ? '#865e9b' : '#9dcdf7')
  blue.addColorStop(1, night ? '#ffadc3' : '#ffdbeb')
  const water = ctx.createLinearGradient(0, horizon, 0, height)
  water.addColorStop(0, night ? '#35377877' : '#417bda66')
  water.addColorStop(.2, night ? '#17235a44' : '#5eb6ef45')
  water.addColorStop(1, night ? '#070e37a8' : '#1749a46b')
  let seed = 193
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const lights = Array.from({ length: Math.ceil(width * .63) }, () => ({
    x: random() * width, y: random(), phase: random() * 6.28, size: random(),
  }))

  return (time: number) => {
    sky.fillStyle = blue
    sky.fillRect(0, 0, width, horizon)
    if (night) {
      sky.fillStyle = '#fff5f9'
      for (const { x, y, phase, size } of lights) {
        sky.globalAlpha = .5 + .34 * Math.sin(time * .9 + phase)
        const r = (1 + size ** 6 * 3) * horizon / 540
        sky.fillRect(x, y * horizon, r, r)
      }
      sky.globalAlpha = 1
    }
    const cloud = clouds(time * options.wind)
    sky.globalAlpha = .25
    sky.drawImage(cloud, -width * .23, horizon * .77, width * 1.55, horizon * .2)
    sky.globalAlpha = 1
    sky.drawImage(cloud, 0, 0, width, horizon)
    if (options.islands) sky.drawImage(ridge, 0, horizon - ridge.height)
    if (rain) {
      sky.fillStyle = night ? '#152341' : '#263c5e'
      sky.globalAlpha = .23 + rain * .32
      sky.fillRect(0, 0, width, horizon)
      sky.save()
      sky.translate(width * (.5 + storm.stormX / storm.span), horizon)
      sky.scale(width / storm.span, horizon * .56)
      const mist = sky.createRadialGradient(0, 0, 0, 0, 0, .55)
      mist.addColorStop(0, night ? '#939dc1' : '#c4d5e1')
      mist.addColorStop(1, 'transparent')
      sky.fillStyle = mist
      sky.fillRect(-.55, -.55, 1.1, .55)
      sky.restore()
      sky.globalAlpha = 1
    }
    ctx.drawImage(sky.canvas, 0, 0)

    // Sample the same frame upside down. Reflected features break into
    // broader, less regular wavelets as they approach the viewer.
    ctx.save()
    ctx.translate(0, horizon)
    ctx.scale(1, -1)
    const band = Math.max(1, Math.round(depth / 310))
    for (let y = 0; y < depth; y += band) {
      const d = y / depth
      const wave = Math.sin(d * 183 + time * 1.6) + .6 * Math.sin(d * 443 - time * 2.4)
        + .45 * Math.cos(d * 729 + time)
      const offset = (options.waves + rain * .8) * wave * depth * (.001 + d * .009)
      const source = Math.min(horizon - band, horizon - y - band + offset)
      ctx.drawImage(sky.canvas, 0, source, width, band, 0, -y - band, width, band)
    }
    ctx.restore()
    ctx.fillStyle = water
    ctx.fillRect(0, horizon, width, depth)
    for (const { x, y, size, phase } of lights) {
      const d = y * y
      ctx.fillStyle = size < .55 ? '#d7f8ff' : '#253877'
      ctx.globalAlpha = options.waves * (.095 + .085 * Math.sin(time * 1.33 + phase)) * (night ? .58 : 1)
      ctx.fillRect(x + Math.cos(time * .64 + phase) * depth * .02, horizon + d * depth,
        (.012 + size * .17) * depth, 1 + d * depth * .004)
    }
    ctx.globalAlpha = 1
  }
}
