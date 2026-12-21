<script setup lang="ts">
import { showSessionPanel } from '@/composables/session-panel'
import { compactMobileStatusBar } from '@/composables/mobile-status-bar'
import { computed } from 'vue'
import { useClipboard } from '@vueuse/core'
import { Check, Copy, Info } from '@lucide/vue'
import { server } from '@/app/server'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { t } from '@/i18n'
import { displayToken } from '@/session/display-case'
import { pendingText } from '@/session/pending-text'
import { contextTenths, formatContextUsed, formatCount, formatWindow } from '@/session/usage-text'

const props = defineProps<{ narrow: boolean }>()
const emit = defineEmits<{ openSession: [] }>()
const model = server.model
const { copy, copied, text, isSupported } = useClipboard()

// This is an interim layout for the built-in Web status bar. When Web lets
// operators choose their own status fields like the Crystal Code TUI, refactor
// this mode and reevaluate whether to retain, simplify, or remove it.
const compact = computed(() => props.narrow && compactMobileStatusBar.value && !model.statusFields.length)

// The built-in status line of the terminal. The server sends `statusFields`
// only when the operator turned the custom status line on.
const tokens = computed(() => model.cumulativeUsage ?? model.usage)
const windowLabel = computed(() => model.contextWindow ? t('status.context.window', { window: formatWindow(model.contextWindow) }) : '')
const tokensLabel = computed(() => tokens.value ? `${formatCount(tokens.value.inputTokens)} IN / ${formatCount(tokens.value.outputTokens)} OUT` : '')

// CTX is the last call's total over the window, `--` until a call returns.
const contextTokens = computed(() => model.usage?.totalTokens ?? model.estimatedContextTokens ?? null)
const contextLabel = computed(() => formatContextUsed(contextTokens.value, model.contextWindow))

// Colour steps match the terminal: 60% amber, 80% red.
const contextClass = computed(() => {
  const used = contextTokens.value
  if (used === null) return ''
  const percent = contextTenths(used, model.contextWindow) / 10
  if (percent >= 80) return 'text-destructive'
  return percent >= 60 ? 'text-warn' : ''
})

// Settings chosen during a turn wait for the next one. Show them the way the
// terminal's status bar does, so the operator sees they were recorded.
const waiting = computed(() => (model.chrome ? pendingText(model.chrome.pending) : ''))

// The terminal capitalises the stop reason like any other token.
const lastTurn = computed(() => (model.lastTurn ? displayToken(model.lastTurn.reason) : ''))
const compactDetails = computed(() => [
  model.chrome?.serviceTier,
  model.chrome?.speed,
  windowLabel.value,
  tokensLabel.value,
  lastTurn.value && t('status.turn', { reason: lastTurn.value }),
].filter(Boolean))
</script>

<template>
  <footer class="acrylic-panel text-muted-foreground flex shrink-0 flex-wrap gap-x-4 gap-y-1 border-t px-4 text-xs" :class="compact ? 'items-center pb-[env(safe-area-inset-bottom)]' : 'pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]'">
    <template v-if="compact">
      <div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 [overflow-wrap:anywhere]">
        <span v-if="model.chrome?.approval">{{ displayToken(model.chrome.approval) }}</span>
        <span :class="contextClass">{{ contextLabel }}</span>
        <span v-if="model.queue.length">{{ t('status.queued', { count: model.queue.length }) }}</span>
        <span v-if="waiting">{{ t('status.pending', { value: waiting }) }}</span>
      </div>
      <Popover v-if="compactDetails.length || model.sessionId">
        <PopoverTrigger as-child>
          <Button type="button" variant="ghost" size="icon" class="size-11 touch-manipulation" :aria-label="t('status.details')">
            <Info aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent side="top" align="end" class="grid max-h-(--reka-popover-content-available-height) gap-2 overflow-y-auto text-sm [overflow-wrap:anywhere] motion-reduce:animate-none" :aria-label="t('status.details')">
          <p class="font-medium">{{ t('status.details') }}</p>
          <ul v-if="compactDetails.length" class="text-muted-foreground grid gap-1">
            <li v-for="(detail, index) in compactDetails" :key="index">{{ detail }}</li>
          </ul>
          <div v-if="model.sessionId" class="border-t pt-2">
            <div class="flex items-center justify-between gap-2">
              <p>{{ t('session.id') }}</p>
              <Button v-if="isSupported" variant="ghost" size="icon" class="size-11 touch-manipulation" :aria-label="`${t('common.copy')} ${t('session.id')}`" @click="copy(model.sessionId).catch(() => {})">
                <Check v-if="copied && text === model.sessionId" aria-hidden="true" />
                <Copy v-else aria-hidden="true" />
              </Button>
            </div>
            <p class="select-text break-all font-mono text-xs" translate="no">{{ model.sessionId }}</p>
          </div>
        </PopoverContent>
      </Popover>
    </template>
    <template v-else-if="model.statusFields.length">
      <span v-for="field in model.statusFields" :key="field.name">{{ field.text }}</span>
    </template>
    <template v-else>
      <template v-if="model.chrome">
        <span v-if="model.chrome.approval">{{ displayToken(model.chrome.approval) }}</span>
        <span v-if="model.chrome.serviceTier">{{ model.chrome.serviceTier }}</span>
        <span v-if="model.chrome.speed">{{ model.chrome.speed }}</span>
      </template>
      <component
        :is="showSessionPanel ? 'button' : 'span'"
        :type="showSessionPanel ? 'button' : undefined"
        :class="showSessionPanel ? 'flex flex-wrap gap-x-4 gap-y-1 hover:text-foreground focus-visible:ring-2 rounded-sm cursor-pointer' : 'contents'"
        :title="showSessionPanel ? t('settings.sessionPanel') : undefined"
        @click="showSessionPanel && emit('openSession')"
      >
        <span v-if="windowLabel">{{ windowLabel }}</span>
        <span :class="contextClass">{{ contextLabel }}</span>
        <span v-if="tokensLabel">{{ tokensLabel }}</span>
      </component>
      <span v-if="model.queue.length">{{ t('status.queued', { count: model.queue.length }) }}</span>
    </template>
    <template v-if="!compact">
      <span v-if="waiting">{{ t('status.pending', { value: waiting }) }}</span>
      <span v-if="model.lastTurn">{{ t('status.turn', { reason: lastTurn }) }}</span>
      <span v-if="model.sessionId" class="ml-auto max-w-full text-right">
        {{ t('session.id') }}: <span class="select-text break-all font-mono">{{ model.sessionId }}</span>
      </span>
    </template>
  </footer>
</template>
