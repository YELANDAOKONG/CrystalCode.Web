import { ref } from 'vue'
import { loadPreference, savePreference } from '@/connection/storage'

const current = ref(loadPreference('frontier-mark') !== 'off')
const mark = {
  current,
  set(value: boolean) {
    current.value = value
    savePreference('frontier-mark', value ? 'on' : 'off')
  },
}

export function useFrontier() {
  return { mark }
}
