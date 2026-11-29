import { ref } from 'vue'
import { loadPreference, savePreference } from '@/connection/storage'

function flag(key: string) {
  const value = ref((loadPreference(`deep-sea-${key}`) ?? 'on') === 'on')
  return {
    current: value,
    set(next: boolean) {
      value.value = next
      savePreference(`deep-sea-${key}`, next ? 'on' : 'off')
    },
  }
}

// Deep Sea Thought is a product theme: its choices stay small, two switches
// that default on.
const preferences = {
  slogan: flag('slogan'),
  mark: flag('mark'),
}

export function useDeepSea() {
  return preferences
}
