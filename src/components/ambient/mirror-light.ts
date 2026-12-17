import type { MirrorOptions } from '@/theme/themes/sky-mirror'

// A stylized twelve-hour arc. Fade both sources at the horizon before
// swapping sides so a fast cycle still has continuous twilight.
export function lightingAt(options: MirrorOptions, dark: boolean, cycleSeconds: number) {
  const { clock, minutes, period, light } = options
  let hour = minutes / 60
  if (clock === 'theme') hour = dark ? 2 : 14
  if (clock === 'cycle') hour += cycleSeconds / (period * 60) * 24
  if (clock === 'local') {
    const now = new Date()
    hour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600
  }
  const angle = (hour - 6) * Math.PI / 12
  const altitude = Math.sin(angle)
  const moon = altitude < 0
  const rise = Math.abs(altitude)
  const day = Math.min(1, Math.max(0, (altitude + .26) / .48))
  const dusk = Math.exp(-((altitude / .29) ** 2))
  const x = light.position + (moon ? 1 : -1) * Math.cos(angle) * .36
  const y = .04 + .9 * light.elevation * rise
  const power = (moon ? .55 * light.moonlight : light.sunlight)
    * Math.min(1, rise * 10) * (1 - options.rain * .76)
  return { x, y, day, dusk, moon, power }
}
