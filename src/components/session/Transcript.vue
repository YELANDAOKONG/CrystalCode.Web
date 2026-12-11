<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowDown, CircleAlert } from '@lucide/vue'
import { server } from '@/app/server'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import RotatingCube from '@/components/common/RotatingCube.vue'
import MarkdownView from '@/components/render/MarkdownView.vue'
import { useStickToBottom } from '@/composables/stick-to-bottom'
import { useConversationWidth } from '@/composables/conversation-width'
import { useDisplayStyle } from '@/composables/display-style'
import { t } from '@/i18n'
import { compactionSummary, foldRuns, groupToolBlocks, toBlocks, type Block, type FoldedBlock } from '@/session/blocks'
import { retryLine } from '@/session/progress'
import ReportBlock from '@/components/report/ReportBlock.vue'
import MessageBlock from './MessageBlock.vue'
import ProcessGroup from './ProcessGroup.vue'
import SummaryCard from './SummaryCard.vue'
import StepView from './StepView.vue'

const model = server.model
const { fullWidth } = useConversationWidth()
const blocks = computed(() => toBlocks(model.conversation, model.notices))
const live = computed(() => model.live)
const { groupTools, groupSingleTool, foldRuns: foldRunsSetting, keepNewestRun, foldThinking, foldTools, reopenPreviousSteps, fadeIn } = useDisplayStyle()

// The round still streaming is drawn with the saved blocks, so a run of
// thinking and tool calls folds as one whether or not it has finished.
const liveBlocks = computed<Block[]>(() => {
  const current = live.value
  if (!current) return []
  const list: Block[] = []
  if (current.reasoning) list.push({ kind: 'reasoning', key: 'live-reasoning', text: current.reasoning, streaming: true })
  if (current.text) list.push({ kind: 'message', key: 'live-text', role: 'assistant', text: current.text, content: [], streaming: true })
  for (const call of current.toolCalls) list.push({ kind: 'tool', key: `live-${call.callId}`, call, result: null, running: true })
  return list
})
function groupSteps(list: Block[]): FoldedBlock[] {
  return foldRuns(groupToolBlocks(list, groupTools.value, groupSingleTool.value), foldRunsSetting.value)
}

const turnEntries = computed(() => {
  // A pursued objective can resume without a user message between turns.
  const firstStep = blocks.value.findIndex((block) => 'index' in block && block.index !== undefined && block.index >= model.turnStart)
  const boundary = firstStep < 0 ? blocks.value.length : firstStep
  return {
    history: groupSteps(blocks.value.slice(0, boundary)),
    current: groupSteps([...blocks.value.slice(boundary), ...liveBlocks.value]),
  }
})
const entries = computed(() => [...turnEntries.value.history, ...turnEntries.value.current])
const retry = computed(() => {
  const current = live.value
  return current && current.retries > 0 ? retryLine(current.retries, current.retryMessage) : null
})
const pending = computed(() => model.notices.filter((notice) => notice.at === null))

// Stick to the bottom only while the reader is already there. Once they scroll
// up, streaming text must not pull them back down.
const { bind, pinned, unseen, onScroll, toBottom } = useStickToBottom(() => [
  blocks.value.length,
  live.value?.text.length,
  live.value?.reasoning.length,
  live.value?.toolCalls.length,
  live.value?.retries,
  model.notices.length,
  fullWidth.value,
])

// A step inside a folded run closes with it. "Fold after the reply" limits
// automatic expansion to the active turn unless the reader allows reopening.
const latest = computed(() => {
  const result = { reasoning: null as string | null, tool: null as string | null, run: null as string | null }
  const reopenHistory = model.turnActive && reopenPreviousSteps.value
  const runEntries = keepNewestRun.value || reopenHistory ? entries.value : model.turnActive ? turnEntries.value.current : []
  for (const entry of runEntries) {
    if (entry.kind === 'process' || entry.kind === 'reasoning' || entry.kind === 'tool' || entry.kind === 'toolgroup') result.run = entry.key
  }
  const visit = (entry: FoldedBlock, active: boolean) => {
    if (entry.kind === 'process') {
      if (entry.key === result.run) entry.steps.forEach((step) => visit(step, active))
    } else if (entry.kind === 'reasoning' && (active || foldThinking.value === 'earlier')) {
      result.reasoning = entry.key
    } else if ((entry.kind === 'tool' || entry.kind === 'toolgroup') && (active || foldTools.value === 'earlier')) {
      result.tool = entry.key
    }
  }
  turnEntries.value.history.forEach((entry) => visit(entry, reopenHistory))
  turnEntries.value.current.forEach((entry) => visit(entry, model.turnActive))
  return result
})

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

</script>

<template>
  <!-- The scroller is pinned to this slot. A percentage height resolves
       against the content once a sibling such as the progress row changes
       size, which stretches the column and traps the scroll position. -->
  <div class="relative min-h-0 flex-1 overflow-hidden">
    <div :ref="bind" data-transcript-scroll class="absolute inset-0 overflow-y-auto [overflow-anchor:none]" tabindex="0" :aria-label="t('session.transcript')" @scroll.passive="onScroll">
      <div class="conv-column flex flex-col gap-5 py-6" :data-full="fullWidth ? '' : undefined">
        <p v-if="!model.loaded" class="text-muted-foreground flex items-center justify-center gap-2 py-12 text-sm">
          <Spinner />
          {{ t('session.loading') }}
        </p>
        <div v-else-if="isEmpty" class="flex flex-col items-center gap-3 py-16">
          <RotatingCube class="text-muted-foreground" />
          <p class="text-muted-foreground text-center text-sm">{{ t('session.empty') }}</p>
        </div>

        <div v-for="block in entries" :key="block.key" class="flex min-w-0 flex-col" :class="enter">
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
