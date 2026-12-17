import { computed, ref, watchEffect } from 'vue'
import { loadPreference, savePreference } from '@/connection/storage'

export const SKY_MARK = 'M3 18h25M6 15a5 5 0 0 1 5-6 7 7 0 0 1 13 3 4 4 0 0 1 3 3M7 22h16m-12 4h7'

function toggle(key: string, initial = true) {
  const saved = loadPreference(key)
  const enabled = ref(saved === 'on' || (saved !== 'off' && initial))
  return computed({
    get: () => enabled.value,
    set(next: boolean) {
      enabled.value = next
      savePreference(key, next ? 'on' : 'off')
    },
  })
}

function range(key: string, initial: number, min: number, max: number) {
  const saved = Number(loadPreference(key) ?? initial)
  const value = ref(Number.isInteger(saved) && saved >= min && saved <= max ? saved : initial)
  return {
    current: value, initial, min, max,
    set(next: number) {
      if (!Number.isInteger(next) || next < min || next > max) return
      value.value = next
      savePreference(key, String(next))
    },
  }
}

function choice<T extends string>(key: string, options: readonly T[], initial: T) {
  const current = ref<T>(options.find(item => item === loadPreference(key)) ?? initial)
  function set(next: string) {
    const match = options.find(item => item === next)
    if (!match) return
    current.value = match
    savePreference(key, match)
  }
  return { current, options, set }
}

export const SKY_SPINNERS = ['drift', 'ripple', 'orbit', 'breathe'] as const
export type SkySpinnerStyle = typeof SKY_SPINNERS[number]
const font = toggle('sky-mirror-font')
const spinner = toggle('sky-mirror-spinner')
const spinnerStyle = choice('sky-mirror-spinner-style', SKY_SPINNERS, 'drift')
const particles = toggle('sky-mirror-particles', false)
const shower = toggle('sky-mirror-shower', false)
const shape = choice('sky-mirror-shape', ['mix', 'sparkle', 'drop'] as const, 'mix')
const placement = choice('sky-mirror-placement', ['over', 'behind', 'idle', 'both'] as const, 'over')
const driftSettings = {
  count: range('sky-mirror-count', 10, 4, 100),
  speed: range('sky-mirror-speed', 75, 50, 250),
}
const showerSettings = {
  showerCount: range('sky-mirror-shower-count', 18, 4, 100),
  showerSpeed: range('sky-mirror-shower-speed', 100, 50, 250),
}

watchEffect(() => {
  document.documentElement.dataset.skyFont = font.value ? 'on' : 'off'
})

const artwork = toggle('sky-mirror-artwork')
const artworkFirst = toggle('sky-mirror-first')
const randomWind = toggle('sky-mirror-random-wind', false)
const evolve = toggle('sky-mirror-evolve', false)
const rain = toggle('sky-mirror-rain', false)
const intensity = range('sky-mirror-intensity', 55, 1, 100)
const islands = toggle('sky-mirror-islands')
const shuffle = toggle('sky-mirror-shuffle')
const sliders = {
  variation: range('sky-mirror-variation', 75, 0, 100),
  coverage: range('sky-mirror-coverage', 50, 0, 100),
  wind: range('sky-mirror-wind', 100, 0, 200),
  waves: range('sky-mirror-waves', 70, 0, 150),
}

const spatial = toggle('sky-mirror-spatial', false)
const perspective = {
  eyeHeight: range('sky-mirror-eye-height', 3, 1, 12),
  fieldOfView: range('sky-mirror-fov', 52, 35, 75),
  swell: range('sky-mirror-swell', 50, 0, 150),
  turquoise: range('sky-mirror-turquoise', 35, 0, 100),
  relief: range('sky-mirror-relief', 100, 25, 180),
}
const clock = choice('sky-mirror-clock', ['theme', 'fixed', 'random', 'local', 'cycle'] as const, 'theme')
const minutes = range('sky-mirror-minutes', 840, 0, 1439)
const cloudLight = choice('sky-mirror-cloud-light', ['economy', 'smooth', 'realtime'] as const, 'smooth')
const period = range('sky-mirror-period', 20, 1, 120)
const randomMinute = Math.floor(Math.random() * 1440)
const lighting = {
  elevation: range('sky-mirror-elevation', 82, 0, 100),
  position: range('sky-mirror-position', 50, 0, 100),
  sunlight: range('sky-mirror-sunlight', 100, 0, 200),
  moonlight: range('sky-mirror-moonlight', 80, 0, 200),
  stars: range('sky-mirror-stars', 75, 0, 150),
  halo: range('sky-mirror-halo', 65, 0, 150),
  haze: range('sky-mirror-haze', 40, 0, 100),
  scattering: range('sky-mirror-scattering', 65, 0, 100),
  rim: range('sky-mirror-rim', 65, 0, 150),
  shafts: range('sky-mirror-shafts', 55, 0, 150),
  shadow: range('sky-mirror-shadow', 45, 0, 100),
  glint: range('sky-mirror-glint', 80, 0, 150),
  rainLight: range('sky-mirror-rain-light', 60, 0, 150),
  flare: range('sky-mirror-flare', 0, 0, 100),
  tone: range('sky-mirror-tone', 55, 0, 100),
}

const SEED_SPACE = 1_000_000_000_000
function roll() {
  return Math.floor(Math.random() * SEED_SPACE)
}

// The random choice belongs to a page load, never to a renderer or resize.
const saved = loadPreference('sky-mirror-seed')
const seed = ref(!shuffle.value && saved && /^\d{1,12}$/.test(saved) ? Number(saved) : roll())

function setSeed(next: number) {
  if (!Number.isInteger(next) || next < 0 || next >= SEED_SPACE) return
  seed.value = next
  if (!shuffle.value) savePreference('sky-mirror-seed', String(next))
}

function setShuffle(next: boolean) {
  shuffle.value = next
  if (!next) setSeed(seed.value)
}

function reroll() {
  const next = roll()
  setSeed(next === seed.value ? (next + 1) % SEED_SPACE : next)
}

export function useSkyMirror() {
  return {
    spatial, perspective, clock, minutes, period, cloudLight, lighting,
    artwork, artworkFirst, islands, evolve, randomWind, rain, intensity, sliders, seed, shuffle, setShuffle, setSeed, reroll,
    font, spinner, spinnerStyle, particles, shower, shape, placement, driftSettings, showerSettings,
  }
}

export function mirrorOptions() {
  const coverage = sliders.coverage.current.value / 100
  return {
    spatial: spatial.value,
    eyeHeight: perspective.eyeHeight.current.value,
    fieldOfView: perspective.fieldOfView.current.value,
    swell: perspective.swell.current.value / 100,
    turquoise: perspective.turquoise.current.value / 100,
    relief: perspective.relief.current.value / 100,
    clock: clock.current.value,
    cloudLight: cloudLight.current.value,
    minutes: clock.current.value === 'random' ? randomMinute : minutes.current.value,
    period: period.current.value,
    light: Object.fromEntries(Object.entries(lighting).map(([key, slider]) =>
      [key, slider.current.value / 100])) as Record<keyof typeof lighting, number>,
    seed: seed.value,
    rain: rain.value ? intensity.current.value / 100 : 0,
    islands: islands.value,
    variation: sliders.variation.current.value / 100,
    coverage: rain.value ? .32 + .68 * coverage : coverage,
    evolve: evolve.value,
    randomWind: randomWind.value,
    cloudTimeOffset: 0,
    wind: sliders.wind.current.value / 100,
    waves: sliders.waves.current.value / 100,
  }
}
export type MirrorOptions = ReturnType<typeof mirrorOptions>
