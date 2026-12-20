<script setup lang="ts">
import { computed, ref, watch, watchPostEffect } from 'vue'
import { ChevronDown, Terminal } from '@lucide/vue'
import { server } from '@/app/server'
import { useConversationWidth } from '@/composables/conversation-width'
import { useDisplayStyle } from '@/composables/display-style'
import { useVisibleBashCalls } from '@/composables/bash-visibility'
import { useBashFeed } from '@/composables/bash-feed'
import { parsePreviewChange } from '@/protocol/parse'
import { argumentSummary } from '@/session/blocks'
import { t } from '@/i18n'

const { fullWidth } = useConversationWidth()
const { bashMode, bashLines } = useDisplayStyle()
const model = server.model
const pending = computed(() => {
  const ids = new Map<string, string>()
  for (const item of model.conversation.slice(model.turnStart)) {
    if (item.kind === 'tool_call' && item.name === 'bash') ids.set(item.callId, argumentSummary(item.arguments))
    if (item.kind === 'tool_result') ids.delete(item.callId)
  }
  return ids
})
const { data } = useBashFeed(
  () => bashMode.value !== 'off' && pending.value.size > 0,
  server.loadBashPreviews,
  parsePreviewChange,
)
const active = computed(() => data.value.filter(call => !call.background && pending.value.has(call.id)))
const calls = useVisibleBashCalls(active)
const selected = ref('')
const current = computed(() => calls.value.find(call => call.id === selected.value) ?? calls.value[0])
const toggled = ref(new Map<string, boolean>())
const expanded = computed(() => toggled.value.get(current.value?.id ?? '') ?? (bashMode.value === 'expanded'))
const output = ref<HTMLPreElement>()
const tail = computed(() => {
  const text = current.value?.text ?? ''
  return text.replace(/\r\n?/g, '\n').trimEnd().split('\n')
    .slice(expanded.value ? -Number(bashLines.value) : -1).join('\n') || t('catalog.tasks.logEmpty')
})

watch(bashMode, () => toggled.value.clear())
watchPostEffect(() => {
  const element = output.value
  if (element && tail.value) element.scrollTop = element.scrollHeight
})

function nextCall() {
  const index = calls.value.findIndex(call => call.id === current.value?.id)
  selected.value = calls.value[index + 1]?.id ?? calls.value[0]?.id ?? ''
}
</script>

<template>
  <div v-if="current" class="conv-column w-full min-w-0 shrink-0 py-1" :data-full="fullWidth ? '' : undefined">
    <section class="bg-card/90 overflow-hidden rounded-lg border">
      <div class="flex items-center">
        <button type="button" class="hover:bg-accent flex min-h-10 min-w-0 flex-1 items-center gap-2 px-3 text-left text-xs"
          :aria-expanded="expanded" @click="toggled.set(current.id, !expanded)">
          <Terminal class="size-4 shrink-0" />
          <span class="shrink-0 font-medium">{{ t('bash.preview') }}</span>
          <span class="text-muted-foreground min-w-0 flex-1 truncate font-mono">{{ expanded ? pending.get(current.id) : tail }}</span>
          <ChevronDown class="size-4 shrink-0" :class="{ 'rotate-180': expanded }" />
        </button>
        <button v-if="calls.length > 1" type="button" class="hover:bg-accent min-h-10 border-l px-3 text-xs"
          :aria-label="t('bash.next')" :title="t('bash.next')" @click="nextCall">
          {{ calls.indexOf(current) + 1 }}/{{ calls.length }}
        </button>
      </div>
      <pre v-if="expanded" ref="output" tabindex="0" :aria-label="t('bash.preview')"
        class="bg-muted/50 overflow-auto overscroll-contain border-t px-3 py-2 font-mono text-xs leading-5 wrap-anywhere whitespace-pre-wrap"
        :style="{ maxHeight: 'min(22dvh, ' + (Number(bashLines) * 1.25 + 1) + 'rem)' }">{{ tail }}</pre>
    </section>
  </div>
</template>
