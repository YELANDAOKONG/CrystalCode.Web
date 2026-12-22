<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useClipboard, useDocumentVisibility } from '@vueuse/core'
import { server } from '@/app/server'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'
import type { BackgroundTask } from '@/protocol/types'

const props = defineProps<{ task: BackgroundTask; fill?: boolean }>()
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

// Keep a single gap read alive even if newer SSE events arrive during the request.
watch([visibility, retry], ([visible], _, cleanup) => {
  if (visible !== 'visible') return
  const controller = new AbortController()
  let reading = false

  async function drain() {
    if (reading) return
    reading = true
    failed.value = false
    try {
      while (!controller.signal.aborted) {
        const { id, logStartOffset: start, logEndOffset: end, suffix } = props.task
        if (next < start) {
          text.value = ''
          next = start
        }
        const expired = start - (next - text.value.length)
        if (expired > 0) text.value = text.value.slice(expired)
        if (next >= end) break
        if (suffix && end - next <= suffix.length) {
          text.value += suffix.slice(next - end)
          next = end
          break
        }
        const chunk = await server.loadTaskLog(id, next, controller.signal)
        if (controller.signal.aborted) return
        if (!chunk || chunk.nextOffset <= next) {
          failed.value = true
          return
        }
        text.value = (text.value + chunk.text).slice(-1_048_576)
        next = chunk.nextOffset
      }
    } finally {
      reading = false
    }
    await nextTick()
    if (!controller.signal.aborted && following.value) bottom()
  }

  const stop = watch(() => props.task, drain, { immediate: true })
  cleanup(() => {
    stop()
    controller.abort()
  })
}, { immediate: true })
</script>

<template>
  <div class="overflow-hidden rounded-lg border" :class="props.fill && 'flex h-full min-h-0 flex-col'">
    <div class="flex flex-wrap items-center gap-1 border-b px-2 py-1">
      <span class="mr-auto text-xs font-medium">{{ t('catalog.tasks.log') }}</span>
      <Button v-if="isSupported" variant="ghost" size="sm" :disabled="!text" @click="copy(text)">
        {{ t(copied ? 'common.copied' : 'common.copy') }}
      </Button>
      <Button v-if="task.status === 'running' || task.status === 'starting'" variant="outline" size="sm"
        :aria-pressed="following" @click="toggleFollow">{{ t(following ? 'bash.pause' : 'bash.follow') }}</Button>
      <Button variant="ghost" size="sm" @click="bottom">{{ t('bash.bottom') }}</Button>
    </div>
    <pre ref="output" tabindex="0" class="bg-muted overflow-auto overscroll-contain p-3 font-mono text-xs leading-5 wrap-anywhere whitespace-pre-wrap"
      :class="props.fill ? 'min-h-0 flex-1' : 'max-h-[min(42dvh,24rem)]'"
      :aria-label="t('catalog.tasks.log')">{{ text || t('catalog.tasks.logEmpty') }}</pre>
    <div v-if="failed" class="flex items-center justify-between p-2 text-xs" role="status">
      {{ t('catalog.failed') }}
      <Button variant="outline" size="sm" @click="retry++">{{ t('catalog.refresh') }}</Button>
    </div>
  </div>
</template>
