<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { ArrowDown, CircleAlert } from '@lucide/vue'
import { server } from '@/app/server'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import RotatingCube from '@/components/common/RotatingCube.vue'
import MarkdownView from '@/components/render/MarkdownView.vue'
import { useStickToBottom } from '@/composables/stick-to-bottom'
import { useConversationWidth } from '@/composables/conversation-width'
import { useDisplayStyle } from '@/composables/display-style'
import { useTranscriptSteps } from '@/composables/transcript-steps'
import { t } from '@/i18n'
import { compactionSummary, toBlocks } from '@/session/blocks'
import { retryLine } from '@/session/progress'
import ReportBlock from '@/components/report/ReportBlock.vue'
import { useMessageNavigation } from '@/composables/message-navigation'
import { useTranscriptNavigation } from '@/composables/transcript-navigation'
import MessageNavigation from './MessageNavigation.vue'
import MessageBlock from './MessageBlock.vue'
import ProcessGroup from './ProcessGroup.vue'
import SummaryCard from './SummaryCard.vue'
import StepView from './StepView.vue'

const model = server.model
const { fullWidth } = useConversationWidth()
const blocks = computed(() => toBlocks(model.conversation, model.notices))
const live = computed(() => model.live)
const { fadeIn } = useDisplayStyle()
const turnBlocks = computed(() => {
  // A pursued objective can resume without a user message between turns.
  const firstStep = blocks.value.findIndex((block) => 'index' in block && block.index !== undefined && block.index >= model.turnStart)
  const boundary = firstStep < 0 ? blocks.value.length : firstStep
  return {
    history: blocks.value.slice(0, boundary),
    current: blocks.value.slice(boundary),
  }
})
const { entries, latest } = useTranscriptSteps(
  () => turnBlocks.value.history,
  () => turnBlocks.value.current,
  () => live.value,
  () => model.turnActive,
  () => model.conversation.length,
)
const retry = computed(() => {
  const current = live.value
  return current && current.retries > 0 ? retryLine(current.retries, current.retryMessage) : null
})
const pending = computed(() => model.notices.filter((notice) => notice.at === null))

// Stick to the bottom only while the reader is already there. Once they scroll
// up, streaming text must not pull them back down.
const { enabled: navigationEnabled, side: navigationSide, density: navigationDensity } = useMessageNavigation()
const desktopNavigation = useMediaQuery('(min-width: 768px) and (hover: hover) and (pointer: fine)')
const content = ref<HTMLElement | null>(null)
const { bind, scroller, pinned, unseen, onScroll, toBottom, pause } = useStickToBottom(() => [
  blocks.value.length,
  live.value?.text.length,
  live.value?.reasoning.length,
  live.value?.toolCalls.length,
  live.value?.retries,
  model.notices.length,
  fullWidth.value,
])
const navigationAvailable = computed(() => navigationEnabled.value && model.loaded)
const { messages, activeKey, highlightedKey, jump } = useTranscriptNavigation(entries, scroller, content, navigationAvailable, pause, () => model.conversation)
const showNavigation = computed(() => messages.value.length > 0)

// Blocks that were there when the page finished loading do not animate.
const settled = ref(false)
watch(
  () => model.loaded,
  (loaded) => {
    if (loaded) requestAnimationFrame(() => (settled.value = true))
    else settled.value = false
  },
  { immediate: true },
)
// The live round does not fade as it streams in, only when it is saved.
const enter = computed(() => (settled.value && fadeIn.value && !live.value ? 'block-enter' : ''))

const isEmpty = computed(() => model.loaded && blocks.value.length === 0 && !live.value && model.notices.length === 0)
watch(() => model.sessionId, () => { void nextTick(toBottom) })
watch(isEmpty, (empty) => { if (empty) void nextTick(toBottom) })

</script>

<template>
  <!-- The scroller is pinned to this slot. A percentage height resolves
       against the content once a sibling such as the progress row changes
       size, which stretches the column and traps the scroll position. -->
  <div class="relative min-h-0 flex-1 overflow-hidden">
    <div :ref="bind" data-transcript-scroll class="absolute inset-0 overflow-y-auto [overflow-anchor:none]" :class="showNavigation && !desktopNavigation ? 'top-11' : undefined" tabindex="0" :aria-label="t('session.transcript')" @scroll.passive="onScroll">
      <div ref="content" class="conv-column flex flex-col gap-5 py-6" :data-full="fullWidth ? '' : undefined" :data-navigation-side="showNavigation && desktopNavigation ? navigationSide : undefined">
        <p v-if="!model.loaded" class="text-muted-foreground flex items-center justify-center gap-2 py-12 text-sm">
          <Spinner />
          {{ t('session.loading') }}
        </p>
        <div v-else-if="isEmpty" class="flex flex-col items-center gap-3 py-16">
          <RotatingCube class="text-muted-foreground" />
          <p class="text-muted-foreground text-center text-sm">{{ t('session.empty') }}</p>
        </div>

        <div
          v-for="block in entries"
          :key="block.key"
          class="flex min-w-0 flex-col rounded-md"
          :class="[enter, showNavigation && block.kind === 'message' && 'message-navigation-target']"
          :data-navigation-highlight="highlightedKey === block.key ? '' : undefined"
          :data-message-key="showNavigation && block.kind === 'message' && (block.role === 'user' || block.role === 'assistant') ? block.key : undefined"
          :tabindex="showNavigation && block.kind === 'message' ? -1 : undefined"
        >
          <section v-if="block.kind === 'message' && block.streaming" class="mr-4">
            <MarkdownView :source="block.text" streaming />
          </section>
          <MessageBlock v-else-if="block.kind === 'message'" :role="block.role" :text="block.text" :content="block.content" />

          <ProcessGroup v-else-if="block.kind === 'process'" :thinking="block.thinking" :tools="block.tools" :default-open="block.key === latest.run">
            <StepView v-for="step in block.steps" :key="step.key" :step="step" :latest-reasoning="latest.reasoning" :latest-tool="latest.tool" />
          </ProcessGroup>

          <StepView
            v-else-if="block.kind === 'toolgroup' || block.kind === 'reasoning' || block.kind === 'tool'"
            :step="block"
            :latest-reasoning="latest.reasoning"
            :latest-tool="latest.tool"
          />

          <SummaryCard v-else-if="block.kind === 'summary'" :text="block.text" />

          <div
            v-else-if="block.kind === 'turn_failure' || (block.kind === 'notice' && block.notice.kind === 'error')"
            role="alert"
            class="border-destructive/40 text-destructive flex items-start gap-2 rounded-lg border px-3 py-2 text-sm"
          >
            <CircleAlert class="mt-0.5 size-4 shrink-0" />
            <span class="wrap-anywhere whitespace-pre-wrap">
              <strong>{{ t('session.notice.error') }}</strong>
              <template v-if="block.kind === 'turn_failure' && block.failure">
                <span class="block">{{ block.failure.summary }}</span>
                <span v-if="block.failure.httpStatusCode !== null" class="block">{{ t('session.failure.httpStatus', { status: block.failure.httpStatusCode }) }}</span>
                <span v-if="block.failure.errorCode" class="block">{{ t('session.failure.providerCode', { code: block.failure.errorCode }) }}</span>
                <span v-if="block.failure.providerMessage || block.failure.message" class="block">
                  {{ t(block.failure.providerMessage ? 'session.failure.providerMessage' : 'session.failure.message', { message: block.failure.providerMessage || block.failure.message }) }}
                </span>
              </template>
              <span v-else class="block">{{ block.kind === 'turn_failure' ? block.text : block.notice.text }}</span>
            </span>
          </div>

          <template v-else-if="block.kind === 'notice'">
            <template v-if="block.notice.kind === 'note'">
              <SummaryCard v-if="compactionSummary(block.notice.text) !== null" :text="compactionSummary(block.notice.text)!" />
              <p v-else class="text-muted-foreground text-sm wrap-anywhere whitespace-pre-wrap">{{ block.notice.text }}</p>
            </template>
            <ReportBlock v-else :notice="block.notice" />
          </template>
        </div>

        <template v-if="live">
          <p v-if="retry" class="text-muted-foreground text-sm wrap-anywhere whitespace-pre-wrap">{{ t(retry.key, retry.params) }}</p>
        </template>

        <template v-for="notice in pending" :key="notice.seq">
          <div
            v-if="notice.kind === 'error'"
            role="alert"
            class="border-destructive/40 text-destructive flex items-start gap-2 rounded-lg border px-3 py-2 text-sm"
          >
            <CircleAlert class="mt-0.5 size-4 shrink-0" />
            <span class="wrap-anywhere whitespace-pre-wrap"><strong>{{ t('session.notice.error') }}</strong> {{ notice.text }}</span>
          </div>
          <template v-else-if="notice.kind === 'note'">
            <SummaryCard v-if="compactionSummary(notice.text) !== null" :text="compactionSummary(notice.text)!" />
            <p v-else class="text-muted-foreground text-sm wrap-anywhere whitespace-pre-wrap">{{ notice.text }}</p>
          </template>
          <ReportBlock v-else :notice="notice" />
        </template>

      </div>
    </div>
    <MessageNavigation v-if="showNavigation" :messages="messages" :active-key="activeKey" :side="navigationSide" :density="navigationDensity" :desktop="desktopNavigation" @navigate="jump" />
    <Button
      v-if="!pinned"
      variant="secondary"
      size="sm"
      class="acrylic-float absolute bottom-3 left-1/2 -translate-x-1/2 shadow-md"
      @click="toBottom"
    >
      <ArrowDown class="size-4" />
      {{ unseen > 0 && live ? t('session.jump.new') : t('session.jump') }}
    </Button>
  </div>
</template>

<style scoped>
/* Keep the centered column aligned with the composer while reserving a gutter
   only where the available margin is too narrow for the navigation rail. */
.conv-column[data-navigation-side='right'] {
  padding-inline-end: max(var(--pad), 3.5rem, calc((100% - 48rem) / 2 + var(--pad)));
}

.conv-column[data-navigation-side='left'] {
  padding-inline-start: max(var(--pad), 3rem, calc((100% - 48rem) / 2 + var(--pad)));
}

.conv-column[data-full][data-navigation-side='right'] {
  padding-inline-end: max(var(--pad), 3.5rem);
}

.conv-column[data-full][data-navigation-side='left'] {
  padding-inline-start: max(var(--pad), 3rem);
}

.message-navigation-target {
  position: relative;
  isolation: isolate;
}

/* Expand the highlight into the existing message gaps without reflowing text. */
.message-navigation-target::before {
  content: '';
  position: absolute;
  inset: -0.5rem -0.75rem;
  z-index: -1;
  border-radius: var(--radius-xl);
  background: var(--site-accent);
  opacity: 0;
  transition: opacity 200ms cubic-bezier(0.23, 1, 0.32, 1);
  pointer-events: none;
}

.message-navigation-target[data-navigation-highlight]::before {
  opacity: 0.12;
}

@media (prefers-reduced-motion: reduce) {
  .message-navigation-target::before {
    transition: none;
  }
}
</style>
