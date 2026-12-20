<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useClipboard, useDocumentVisibility } from '@vueuse/core'
import { server } from '@/app/server'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'
import type { BackgroundTask } from '@/protocol/types'

const props = defineProps<{ task: BackgroundTask }>()
const { copy, copied, isSupported } = useClipboard()
const visibility = useDocumentVisibility()
const output = ref<HTMLPreElement>()
const following = ref(true)
const text = ref('')
const failed = ref(false)
const retry = ref(0)
let next = props.task.logStartOffset

function bottom() {
  const element = output.value
  if (element) element.scrollTop = element.scrollHeight
}

function toggleFollow() {
  following.value = !following.value
  if (following.value) bottom()
}

// The catalog supplies offsets. Drain only the unread range and discard expired prefixes.
watch([() => props.task.logStartOffset, () => props.task.logEndOffset, visibility, retry],
  async ([start, end, visible], _, cleanup) => {
    if (visible !== 'visible') return
    const controller = new AbortController()
    cleanup(() => controller.abort())
    failed.value = false
    if (next < start || next > end) {
      text.value = ''
      next = start
    }
    const bufferStart = next - text.value.length
    if (bufferStart < start) text.value = text.value.slice(start - bufferStart)
    while (next < end) {
      const chunk = await server.loadTaskLog(props.task.id, next, controller.signal)
      if (controller.signal.aborted) return
      if (!chunk || chunk.nextOffset <= next) {
        failed.value = true
        return
      }
      text.value = (text.value + chunk.text).slice(-1_048_576)
      next = chunk.nextOffset
    }
    await nextTick()
    if (!controller.signal.aborted && following.value) bottom()
  }, { immediate: true })
</script>

<template>
  <div class="overflow-hidden rounded-lg border">
    <div class="flex flex-wrap items-center gap-1 border-b px-2 py-1">
      <span class="mr-auto text-xs font-medium">{{ t('catalog.tasks.log') }}</span>
      <Button v-if="isSupported" variant="ghost" size="sm" :disabled="!text" @click="copy(text)">
        {{ t(copied ? 'common.copied' : 'common.copy') }}
      </Button>
      <Button v-if="task.status === 'running' || task.status === 'starting'" variant="outline" size="sm"
        :aria-pressed="following" @click="toggleFollow">{{ t(following ? 'bash.pause' : 'bash.follow') }}</Button>
      <Button variant="ghost" size="sm" @click="bottom">{{ t('bash.bottom') }}</Button>
    </div>
    <pre ref="output" tabindex="0" class="bg-muted max-h-[min(42dvh,24rem)] overflow-auto overscroll-contain p-3 font-mono text-xs leading-5 wrap-anywhere whitespace-pre-wrap"
      :aria-label="t('catalog.tasks.log')">{{ text || t('catalog.tasks.logEmpty') }}</pre>
    <div v-if="failed" class="flex items-center justify-between p-2 text-xs" role="status">
      {{ t('catalog.failed') }}
      <Button variant="outline" size="sm" @click="retry++">{{ t('catalog.refresh') }}</Button>
    </div>
  </div>
</template>
