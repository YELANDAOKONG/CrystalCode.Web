import { ref } from 'vue'
import { loadPreference, savePreference } from '@/connection/storage'

function markPreference(key: string) {
  const current = ref(loadPreference(key) !== 'off')
  return {
    current,
    set(value: boolean) {
      current.value = value
      savePreference(key, value ? 'on' : 'off')
    },
  }
}

export const productMarks = {
  'frontier-intelligence': markPreference('frontier-mark'),
  'open-intelligence': markPreference('open-intelligence-mark'),
  'twin-stars': markPreference('twin-stars-mark'),
}

export const LOOP_ANGLES = [0, 120, 240]
export const LOOP = 'M9 13C7 8 10 3 16 3S25 8 23 13L16 24Z'
export const STARS = 'M12 6C13.5 14 16 16.5 24 18C16 19.5 13.5 22 12 30C10.5 22 8 19.5 0 18C8 16.5 10.5 14 12 6ZM25 1Q26 7 32 8Q26 9 25 15Q24 9 18 8Q24 7 25 1Z'
