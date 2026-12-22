import { ref } from 'vue'
import { loadPreference, savePreference } from '@/connection/storage'

export const CHILD_PANEL_MODES = ['inline', 'combined', 'tabs'] as const
export type ChildPanelMode = (typeof CHILD_PANEL_MODES)[number]

const storedMode = loadPreference('child-panel-mode')
export const childPanelMode = ref<ChildPanelMode>(
  CHILD_PANEL_MODES.find((mode) => mode === storedMode) ?? 'combined',
)

export function setChildPanelMode(value: string): void {
  const mode = CHILD_PANEL_MODES.find((candidate) => candidate === value)
  if (!mode) return

  childPanelMode.value = mode
  savePreference('child-panel-mode', mode)
}
