import { ref } from 'vue'
import { loadPreference, savePreference } from '@/connection/storage'

export const showSessionPanel = ref(loadPreference('session-panel') !== 'hidden')

export function setSessionPanel(value: boolean): void {
  showSessionPanel.value = value
  savePreference('session-panel', value ? 'visible' : 'hidden')
}
