import { ref } from 'vue'
import { loadPreference, savePreference } from '@/connection/storage'

export const compactMobileStatusBar = ref(loadPreference('mobile-status-bar') !== 'full')

export function setCompactMobileStatusBar(compact: boolean): void {
  compactMobileStatusBar.value = compact
  savePreference('mobile-status-bar', compact ? 'compact' : 'full')
}
