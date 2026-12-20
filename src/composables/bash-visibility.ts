import { computed, onScopeDispose, shallowReactive, watch, type Ref } from 'vue'
import type { BashPreview } from '@/protocol/types'

const REVEAL_DELAY_MS = 300

export function useVisibleBashCalls(active: Ref<BashPreview[]>) {
  const visible = shallowReactive(new Set<string>())
  const timers = new Map<string, number>()

  // Each call has one deadline, independent of output frequency and other calls.
  watch(active, calls => {
    const ids = new Set(calls.map(call => call.id))
    for (const [id, timer] of timers) {
      if (ids.has(id)) continue
      window.clearTimeout(timer)
      timers.delete(id)
    }
    for (const id of visible) {
      if (!ids.has(id)) visible.delete(id)
    }
    for (const id of ids) {
      if (visible.has(id) || timers.has(id)) continue
      timers.set(id, window.setTimeout(() => {
        timers.delete(id)
        visible.add(id)
      }, REVEAL_DELAY_MS))
    }
  }, { immediate: true })

  onScopeDispose(() => {
    for (const timer of timers.values()) window.clearTimeout(timer)
  })
  return computed(() => active.value.filter(call => visible.has(call.id)))
}
