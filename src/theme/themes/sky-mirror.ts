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
const islands = toggle('sky-mirror-islands')
const shuffle = toggle('sky-mirror-shuffle')
const sliders = {
  variation: range('sky-mirror-variation', 75, 0, 100),
  coverage: range('sky-mirror-coverage', 50, 0, 100),
  wind: range('sky-mirror-wind', 100, 0, 200),
  waves: range('sky-mirror-waves', 70, 0, 150),
}

function roll() {
  return 100000 + Math.floor(Math.random() * 900000)
}

// The random choice belongs to a page load, never to a renderer or resize.
const saved = Number(loadPreference('sky-mirror-seed'))
const seed = ref(!shuffle.value && Number.isInteger(saved) && saved >= 100000 && saved <= 999999 ? saved : roll())

function setSeed(next: number) {
  if (!Number.isInteger(next) || next < 100000 || next > 999999) return
  seed.value = next
  if (!shuffle.value) savePreference('sky-mirror-seed', String(next))
}

function setShuffle(next: boolean) {
  shuffle.value = next
  if (!next) setSeed(seed.value)
}

function reroll() {
  const next = roll()
  setSeed(next === seed.value ? (next === 999999 ? 100000 : next + 1) : next)
}

export function useSkyMirror() {
  return {
    artwork, artworkFirst, islands, sliders, seed, shuffle, setShuffle, setSeed, reroll,
    font, spinner, spinnerStyle, particles, shower, shape, placement, driftSettings, showerSettings,
  }
}

export function mirrorOptions() {
  return {
    seed: seed.value,
    islands: islands.value,
    variation: sliders.variation.current.value / 100,
    coverage: sliders.coverage.current.value / 100,
    wind: sliders.wind.current.value / 100,
    waves: sliders.waves.current.value / 100,
  }
}
export type MirrorOptions = ReturnType<typeof mirrorOptions>
