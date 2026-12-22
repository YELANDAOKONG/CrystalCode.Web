import { ref } from 'vue'
import { loadPreference, savePreference } from '@/connection/storage'

const enabled = ref(loadPreference('message-navigation') !== 'off')
const side = ref<'left' | 'right'>(loadPreference('message-navigation-side') === 'left' ? 'left' : 'right')
export const NAVIGATION_DENSITIES = ['compact', 'standard', 'comfortable'] as const
export type NavigationDensity = (typeof NAVIGATION_DENSITIES)[number]
const savedDensity = loadPreference('message-navigation-density')
const density = ref<NavigationDensity>(NAVIGATION_DENSITIES.find((value) => value === savedDensity) ?? 'standard')

export function useMessageNavigation() {
  return {
    enabled,
    side,
    density,
    setDensity(value: string) {
      if (!NAVIGATION_DENSITIES.some((option) => option === value)) return
      density.value = value as NavigationDensity
      savePreference('message-navigation-density', value)
    },
    setEnabled(value: boolean) {
      enabled.value = value
      savePreference('message-navigation', value ? 'on' : 'off')
    },
    setSide(value: string) {
      if (value !== 'left' && value !== 'right') return
      side.value = value
      savePreference('message-navigation-side', value)
    },
  }
}
