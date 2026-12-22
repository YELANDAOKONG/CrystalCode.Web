import { computed, onBeforeUnmount, ref, watch, type Ref, type WatchSource } from 'vue'
import { useEventListener, useResizeObserver } from '@vueuse/core'
import { t } from '@/i18n'
import type { FoldedBlock } from '@/session/blocks'

export interface NavigationMessage {
  key: string
  role: 'user' | 'assistant'
  preview: string
}

export function useTranscriptNavigation(
  entries: Ref<FoldedBlock[]>,
  scroller: Ref<HTMLElement | null>,
  content: Ref<HTMLElement | null>,
  enabled: Ref<boolean>,
  pauseFollowing: () => void,
  revision: WatchSource,
) {
  const messages = computed<NavigationMessage[]>(() => {
    if (!enabled.value) return []
    return entries.value.flatMap((entry) => {
      if (entry.kind !== 'message' || (entry.role !== 'user' && entry.role !== 'assistant')) return []
      const text = entry.text || entry.content.map((part) => part.type === 'text' ? part.text : t('attachment.number', {
        kind: t(`attachment.kind.${part.kind}`), number: part.number,
      })).join(' ')
      return [{ key: entry.key, role: entry.role, preview: text.slice(0, 600).replace(/\s+/gu, ' ').trim() || t('navigation.emptyMessage') }]
    })
  })
  const activeKey = ref<string | null>(null)
  const highlightedKey = ref<string | null>(null)
  let positions: { key: string; top: number; element: HTMLElement }[] = []
  let dirty = true
  let frame = 0
  let highlightTimer: ReturnType<typeof setTimeout> | undefined

  function update(): void {
    frame = 0
    const element = scroller.value
    if (!element || !messages.value.length) {
      positions = []
      activeKey.value = null
      return
    }
    if (dirty) {
      const top = element.getBoundingClientRect().top
      positions = Array.from(element.querySelectorAll<HTMLElement>('[data-message-key]'), (target) => ({
        key: target.dataset.messageKey!,
        top: target.getBoundingClientRect().top - top + element.scrollTop,
        element: target,
      }))
      dirty = false
    }
    if (element.scrollHeight - element.scrollTop - element.clientHeight < 1) {
      activeKey.value = positions.at(-1)?.key ?? null
      return
    }
    const threshold = element.scrollTop + 32
    let first = 0
    let last = positions.length - 1
    while (first < last) {
      const middle = Math.ceil((first + last) / 2)
      if (positions[middle]!.top <= threshold) first = middle
      else last = middle - 1
    }
    activeKey.value = positions[first]?.key ?? null
  }

  function schedule(): void {
    if (!enabled.value || frame) return
    frame = requestAnimationFrame(update)
  }

  function measure(): void {
    dirty = true
    schedule()
  }

  function jump(key: string): void {
    const element = scroller.value
    if (!element) return
    cancelAnimationFrame(frame)
    dirty = true
    update()
    const target = positions.find((position) => position.key === key)
    if (!target) return
    pauseFollowing()
    element.scrollTo({ top: Math.max(0, target.top - 24), behavior: 'instant' })
    target.element.focus({ preventScroll: true })
    activeKey.value = key
    highlightedKey.value = key
    clearTimeout(highlightTimer)
    highlightTimer = setTimeout(() => (highlightedKey.value = null), 900)
  }

  useEventListener(scroller, 'scroll', schedule, { passive: true })
  useResizeObserver([scroller, content], measure)
  watch(() => messages.value.map((message) => message.key).join(','), () => {
    highlightedKey.value = null
    measure()
  }, { flush: 'post' })
  watch(revision, () => {
    highlightedKey.value = null
    measure()
  }, { flush: 'post' })
  watch(enabled, measure, { flush: 'post' })
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    clearTimeout(highlightTimer)
  })

  return { messages, activeKey, highlightedKey, jump }
}
