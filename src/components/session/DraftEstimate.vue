<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import { Calculator } from '@lucide/vue'
import { server } from '@/app/server'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { t } from '@/i18n'

const props = defineProps<{ text: string }>()
const result = ref<Awaited<ReturnType<typeof server.estimate>>>()
const loading = ref(false)
let request: AbortController | undefined

function clear() {
  request?.abort()
  result.value = undefined
  loading.value = false
}

watch([() => props.text, () => server.model.sessionId, () => server.model.chrome?.model,
  () => server.model.chrome?.provider, server.phase], clear)
onBeforeUnmount(clear)

async function preview() {
  clear()
  const controller = new AbortController()
  request = controller
  loading.value = true
  const next = await server.estimate(props.text, controller.signal)
  if (controller.signal.aborted) return
  result.value = next
  loading.value = false
}
</script>

<template>
  <Button type="button" size="sm" variant="ghost" class="min-h-8 gap-1 px-2 text-xs"
    :disabled="loading || server.phase.value !== 'live'" :title="t('est.preview')" :aria-label="t('est.preview')" @click="preview">
    <Spinner v-if="loading" class="size-4" />
    <Calculator v-else class="size-4" />
    <span aria-live="polite" class="tabular-nums">{{ result ? '~' + t('est.count', { count: result.tokens }) : t('est.short') }}</span>
    <span v-if="result?.fallback">{{ t('est.fallback') }}</span>
  </Button>
</template>
