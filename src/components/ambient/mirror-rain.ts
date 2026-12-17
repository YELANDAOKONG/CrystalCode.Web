import { windAt } from './mirror-wind'
import type { MirrorOptions } from '@/theme/themes/sky-mirror'

// Each streak and its expanding ring share an impact point and a clock.
// Farther drops have shorter trails and flatter, smaller rings.
export function createRain(canvas: HTMLCanvasElement, width: number, height: number, options: MirrorOptions) {
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')!
  const { rain } = options
  const scale = height / 900
  const w = width / scale
  c.scale(scale, scale)
  let seed = 1 + Math.round(options.seed * options.variation) % 2147483646
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const drops = Array.from({ length: Math.ceil(Math.min(1600, w * (.048 + .62 * rain))) }, () => {
    const distance = random()
    const impact = 509 + 498 * distance
    const speed = 454 + 670 * distance + random() * 135
    const flight = (impact + 48) / speed
    const lifetime = .32 + .47 * random()
    const cycle = flight + lifetime + random() * .26
    return {
      x: random(), offset: random() * cycle, cycle, flight, lifetime, speed, impact,
      distance, length: speed * (.012 + random() * .018), brightness: .55 + random() * .45,
    }
  })
  return (time: number) => {
    c.clearRect(0, 0, w, 900)
    c.strokeStyle = '#d9efff'
    c.lineCap = 'round'
    const { speed: wind } = windAt(options, time)
    const gust = .032 * Math.sin(time * .94) + .017 * Math.sin(time * 2.2)
    for (const drop of drops) {
      const { impact, distance, cycle, brightness } = drop
      const elapsed = time + drop.offset
      const age = elapsed % cycle - drop.flight
      const x = ((drop.x + Math.floor(elapsed / cycle) * .618034) % 1) * (w + 440) - 16
      const alpha = brightness * (.16 + .36 * distance) * (.6 + .4 * rain)
      c.lineWidth = .75 + 1.25 * distance
      if (age < 0) {
        const tilt = wind * (.11 + .078 * distance + gust + .033 * Math.sin(drop.offset * 6 + time * .8))
        const y = impact + age * drop.speed
        const head = x + (y - impact) * tilt
        c.globalAlpha = alpha
        c.beginPath()
        c.moveTo(head, y)
        c.lineTo(head - drop.length * tilt, y - drop.length)
        c.stroke()
      } else if (age < drop.lifetime && impact < 900) {
        const phase = age / drop.lifetime
        const radius = (3 + 23 * distance) * Math.sqrt(phase)
        c.globalAlpha = alpha * (1 - phase)
        c.beginPath()
        c.ellipse(x, impact, radius, radius * (.09 + distance * .18), 0, 0, Math.PI * 2)
        c.stroke()
      }
    }
    c.globalAlpha = 1
  }
}
