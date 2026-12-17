import { computed, ref } from 'vue'
import { loadPreference, savePreference } from '@/connection/storage'

export const SKY_MARK = 'M3 18h25M6 15a5 5 0 0 1 5-6 7 7 0 0 1 13 3 4 4 0 0 1 3 3M7 22h16m-12 4h7'

function toggle(key: string) {
  const enabled = ref(loadPreference(key) !== 'off')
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
  return { artwork, artworkFirst, islands, sliders, seed, shuffle, setShuffle, setSeed, reroll }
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
