import type { MirrorOptions } from '@/theme/themes/sky-mirror'

// Integrate the gusts analytically. The predicted cloud frame and the live
// rain then agree even after a slow frame or a renderer switch.
export function windAt(options: MirrorOptions, seconds: number) {
  const { wind, randomWind, seed, cloudTimeOffset } = options
  let speed = wind
  let time = seconds * wind + cloudTimeOffset
  if (randomWind && wind) {
    const phase = (seed % 10007) * .017 * options.variation
    const slow = seconds * .21 + phase
    const fast = seconds * .5371 + phase * 3.7
    const gust = seconds * 1.1937 + phase * .71
    speed += wind * (.46 * Math.sin(slow) + .25 * Math.sin(fast) + .12 * Math.sin(gust))
    time += wind * (.46 / .21 * (Math.cos(phase) - Math.cos(slow))
      + .25 / .5371 * (Math.cos(phase * 3.7) - Math.cos(fast))
      + .12 / 1.1937 * (Math.cos(phase * .71) - Math.cos(gust)))
  }
  return { speed, time }
}
