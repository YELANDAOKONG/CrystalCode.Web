import { ref } from 'vue'
import { loadPreference, savePreference } from '@/connection/storage'

function flag(key: string) {
  const value = ref((loadPreference(`deep-exploration-${key}`) ?? 'on') === 'on')
  return {
    current: value,
    set(next: boolean) {
      value.value = next
      savePreference(`deep-exploration-${key}`, next ? 'on' : 'off')
    },
  }
}

// A product theme: two switches that default on.
const preferences = {
  slogan: flag('slogan'),
  mark: flag('mark'),
}

export function useDeepExploration() {
  return preferences
}
