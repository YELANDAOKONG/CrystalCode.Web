import { ref, shallowRef, watch } from 'vue'
import { useDocumentVisibility } from '@vueuse/core'
import { server } from '@/app/server'
import type { ServerEvent } from '@/protocol/types'

export function useBashFeed<T extends { id: string }>(
  enabled: () => boolean,
  read: (signal: AbortSignal) => Promise<T[] | undefined>,
  parse: (event: ServerEvent) => { id: string; item: T | null } | undefined,
) {
  const visibility = useDocumentVisibility()
  const data = shallowRef<T[]>([])
  const loading = ref(false)
  const failed = ref(false)
  const revision = ref(0)
  const reload = () => { revision.value++ }

  watch([enabled, visibility, server.phase, server.snapshotRevision, revision], async ([active, visible, phase], _, cleanup) => {
    if (!active || phase !== 'live') {
      data.value = []
      return
    }
    if (visible !== 'visible') return
    const controller = new AbortController()
    // Subscribe before reading. A slow snapshot must not resurrect a finished call.
    const changed = new Set<string>()
    loading.value = true
    const stop = watch(server.bashEvent, event => {
      const change = event && parse(event)
      if (!change) return
      const { id, item } = change
      if (loading.value) changed.add(id)
      const rows = data.value.slice()
      const index = rows.findIndex(row => row.id === id)
      if (index >= 0) rows.splice(index, 1)
      if (item) rows.splice(Math.max(0, index), 0, item)
      data.value = rows
    }, { flush: 'sync' })
    cleanup(() => {
      stop()
      controller.abort()
      loading.value = false
    })
    const result = await read(controller.signal)
    if (controller.signal.aborted) return
    loading.value = false
    failed.value = result === undefined
    if (result) {
      data.value = [
        ...data.value.filter(row => changed.has(row.id)),
        ...result.filter(row => !changed.has(row.id)),
      ]
    }
    changed.clear()
  }, { immediate: true })
  return { data, loading, failed, reload }
}
