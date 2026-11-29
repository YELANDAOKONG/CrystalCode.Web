import { ref } from 'vue'
import { loadPreference, savePreference } from '@/connection/storage'

function flag(key: string) {
  const value = ref((loadPreference(`boundless-dark-${key}`) ?? 'on') === 'on')
  return {
    current: value,
    set(next: boolean) {
      value.value = next
      savePreference(`boundless-dark-${key}`, next ? 'on' : 'off')
    },
  }
}

// A product theme: two switches that default on.
const preferences = {
  slogan: flag('slogan'),
  mark: flag('mark'),
}

export function useBoundlessDark() {
  return preferences
}
