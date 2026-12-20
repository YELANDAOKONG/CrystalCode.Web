import { ref, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useDocumentVisibility } from '@vueuse/core'
import { server } from '@/app/server'

// Only schedule the next read after the previous one has settled.
export function useLiveQuery<T>(enabled: () => boolean, read: (signal: AbortSignal) => Promise<T | undefined>, interval: MaybeRefOrGetter<number>) {
  const visibility = useDocumentVisibility()
  const data = shallowRef<T>()
  const loading = ref(false)
  const failed = ref(false)
  const revision = ref(0)
  const reload = () => { revision.value++ }

  watch([enabled, visibility, server.phase, revision, () => toValue(interval)], ([active, visible, phase], _, cleanup) => {
    if (!active || phase !== 'live') {
      data.value = undefined
      return
    }
    if (visible !== 'visible') return
    const controller = new AbortController()
    let timer: number | undefined
    cleanup(() => {
      controller.abort()
      window.clearTimeout(timer)
      loading.value = false
    })
    async function poll() {
      loading.value = true
      const result = await read(controller.signal)
      if (controller.signal.aborted) return
      loading.value = false
      failed.value = result === undefined
      if (result !== undefined) data.value = result
      timer = window.setTimeout(poll, failed.value ? 5000 : toValue(interval))
    }
    void poll()
  }, { immediate: true })
  return { data, loading, failed, reload }
}
