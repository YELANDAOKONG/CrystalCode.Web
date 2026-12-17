import type { MirrorOptions } from '@/theme/themes/sky-mirror'
import { lightingAt } from './mirror-light'
import { cloudLayout } from './mirror-layout'
import { createClouds } from './mirror-clouds'

function layer(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')!
}

function islands(width: number, horizon: number) {
  const height = Math.ceil(horizon * .14)
  const ridge = layer(width, height)
  for (const [i, color] of ['#8894db', '#5d74bf', '#344f9f'].entries()) {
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
  const clouds = createClouds(width, horizon, options)
  const { rain } = options
  const storm = cloudLayout(options, width / horizon)
  const ridge = islands(width, horizon)
  const blue = sky.createLinearGradient(0, 0, 0, horizon)
  blue.addColorStop(0, '#2449bc')
  blue.addColorStop(.55, '#4c8be3')
  blue.addColorStop(.87, '#9dcdf7')
  blue.addColorStop(1, '#ffdbeb')
  const water = ctx.createLinearGradient(0, horizon, 0, height)
  water.addColorStop(0, '#417bda66')
  water.addColorStop(.2, '#5eb6ef45')
  water.addColorStop(1, '#1749a46b')
  let seed = 193
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const lights = Array.from({ length: Math.ceil(width * .63) }, () => ({
    x: random() * width, y: random(), phase: random() * 6.28, size: random(),
  }))

  const { light } = options
  const sunset = sky.createLinearGradient(0, 0, 0, horizon)
  sunset.addColorStop(0, '#683e8100')
  sunset.addColorStop(1, '#ff9557')
  return (time: number, cycleSeconds = time) => {
    const sun = lightingAt(options, night, cycleSeconds)
    const sx = sun.x * width
    const sy = (1 - sun.y) * horizon
    sky.fillStyle = blue
    sky.fillRect(0, 0, width, horizon)
    sky.fillStyle = sunset
    sky.globalAlpha = sun.dusk * .92
    sky.fillRect(0, 0, width, horizon)
    sky.fillStyle = '#080d32'
    sky.globalAlpha = (1 - sun.day) * .89
    sky.fillRect(0, 0, width, horizon)
    sky.globalAlpha = 1
    if (sun.day < 1) {
      sky.fillStyle = '#fff5f9'
      for (const { x, y, phase, size } of lights) {
        sky.globalAlpha = Math.min(1, (.5 + .34 * Math.sin(time * .9 + phase)) * (1 - sun.day) * light.stars)
        const r = (1 + size ** 6 * 3) * horizon / 540
        sky.fillRect(x, y * horizon, r, r)
      }
      sky.globalAlpha = 1
    }
    const tint = sun.moon ? '#c7deff' : '#ffefc7'
    const halo = sky.createRadialGradient(sx, sy, 0, sx, sy, horizon * (.24 + .45 * light.haze))
    halo.addColorStop(0, tint)
    halo.addColorStop(.22, tint + '52')
    halo.addColorStop(1, tint + '00')
    sky.globalAlpha = Math.min(1, light.halo * sun.power)
    sky.fillStyle = halo
    sky.fillRect(0, 0, width, horizon)
    sky.fillStyle = tint
    sky.globalAlpha = Math.min(1, sun.power * 1.7)
    sky.beginPath()
    sky.arc(sx, sy, .033 * horizon, 0, 2 * Math.PI)
    sky.fill()
    clouds.update(time, sun.x)
    const cloud = clouds.canvas
    const visible = clouds.visibility(sun.x, 1 - sun.y)
    sky.globalAlpha = .25
    sky.drawImage(cloud, -width * .23, horizon * .77, width * 1.55, horizon * .2)
    sky.globalAlpha = 1
    sky.drawImage(cloud, 0, 0, width, horizon)
    if (options.islands) sky.drawImage(ridge, 0, horizon - ridge.height)
    sky.fillStyle = '#0c0c39'
    sky.globalAlpha = (1 - sun.day) * .56
    sky.fillRect(0, 0, width, horizon)
    sky.globalAlpha = sun.dusk * .32
    sky.fillStyle = sunset
    sky.fillRect(0, 0, width, horizon)
    sky.globalAlpha = 1
    if (rain) {
      sky.fillStyle = sun.day < .5 ? '#152341' : '#263c5e'
      sky.globalAlpha = .23 + rain * .32
      sky.fillRect(0, 0, width, horizon)
      sky.save()
      sky.translate(width * (.5 + storm.stormX / storm.span), horizon)
      sky.scale(width / storm.span, horizon * .56)
      const mist = sky.createRadialGradient(0, 0, 0, 0, 0, .55)
      mist.addColorStop(0, sun.day < .5 ? '#939dc1' : '#c4d5e1')
      mist.addColorStop(1, 'transparent')
      sky.globalAlpha = Math.min(1, sky.globalAlpha + light.rainLight * sun.power * .36)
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
    ctx.fillStyle = '#080b30'
    ctx.globalAlpha = (1 - sun.day) * .55
    ctx.fillRect(0, horizon, width, depth)
    for (const { x, y, size, phase } of lights) {
      const d = y * y
      ctx.fillStyle = size < .55 ? '#d7f8ff' : '#253877'
      const path = Math.exp(-Math.abs(x - sx) / (depth * (.05 + .13 * d)))
      const glint = light.glint * sun.power * path * visible
      if (glint > .1) ctx.fillStyle = tint
      ctx.globalAlpha = Math.min(1, options.waves * (.095 + .085 * Math.sin(time * 1.33 + phase))
        * (.58 + .42 * sun.day + 4 * glint))
      ctx.fillRect(x + Math.cos(time * .64 + phase) * depth * .02, horizon + d * depth,
        (.012 + size * .17) * depth, 1 + d * depth * .004)
    }
    ctx.globalAlpha = 1
  }
}
