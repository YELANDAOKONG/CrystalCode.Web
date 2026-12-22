<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { ArrowDown, ChevronRight, Circle, CircleCheck, CircleDot, CircleX, Maximize2, Minimize2, RefreshCw } from '@lucide/vue'
import { server } from '@/app/server'
import MarkdownView from '@/components/render/MarkdownView.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import PanelCloseButton from './PanelCloseButton.vue'
import { Spinner } from '@/components/ui/spinner'
import { useConversationWidth } from '@/composables/conversation-width'
import { useTranscriptSteps } from '@/composables/transcript-steps'
import { useStickToBottom } from '@/composables/stick-to-bottom'
import { t, type MessageKey } from '@/i18n'
import { displayToken } from '@/session/display-case'
import type { ChildSummary } from '@/protocol/types'
import { toBlocks } from '@/session/blocks'
import { childActivity, isChildActive } from '@/session/child-trace'
import { retryLine } from '@/session/progress'
import MessageBlock from './MessageBlock.vue'
import ProcessGroup from './ProcessGroup.vue'
import StepView from './StepView.vue'

const { fullWidth } = useConversationWidth()
const expanded = ref(false)
const moving = ref(false)
let motion: Animation | undefined

function stopMotion() {
  motion?.cancel()
  motion = undefined
  moving.value = false
}

onBeforeUnmount(stopMotion)
const infoPanel = ref<'details' | 'notes' | null>(null)
const column = ref<HTMLElement | null>(null)

const childId = defineModel<string | null>('childId', { required: true })

const model = server.model
const child = ref<ChildSummary | null>(null)
const loading = ref(false)
const failed = ref(false)

let request = 0
async function load(): Promise<void> {
  const id = childId.value
  if (!id) return
  const generation = ++request
  loading.value = true
  failed.value = false
  const result = await server.loadChild(id)
  if (generation !== request || id !== childId.value) return
  if (result) child.value = result
  failed.value = result === undefined
  loading.value = false
  // The saved archive now covers everything the trace showed.
  if (result && !isChildActive(result.status)) model.dropChildTrace(id)
}

watch(childId, (id) => {
  stopMotion()
  expanded.value = false
  infoPanel.value = null
  child.value = null
  if (id) void load()
})

// The list entry changes as the child runs. Show its newest numbers at once,
// and read the archive again when it stops, because the server saves it then.
const entry = computed(() => model.children.find((item) => item.id === childId.value))
const trace = computed(() => (childId.value ? (model.childTraces.get(childId.value) ?? null) : null))
const summary = computed<ChildSummary | null>(() =>
  entry.value && child.value ? { ...child.value, ...entry.value, archive: child.value.archive } : child.value,
)
const running = computed(() => (entry.value ? isChildActive(entry.value.status) : false))
const activity = computed(() => childActivity(trace.value))

watch(
  () => entry.value?.status,
  (status, before) => {
    if (status && before && isChildActive(before) && !isChildActive(status)) void load()
  },
)

// What the archive does not hold yet. Once the child has stopped and the
// archive is fresh, the trace repeats it, so it is hidden.
const showTrace = computed(() => trace.value !== null)
const archiveLength = computed(() => child.value?.archive?.length ?? 0)
const archiveBlocks = computed(() => toBlocks(child.value?.archive ?? []))
const traceBlocks = computed(() => {
  const blocks = trace.value ? toBlocks(trace.value.items, [], archiveLength.value) : []
  for (const block of blocks) {
    if (block.kind === 'tool') block.running = running.value && block.result === null
  }
  return blocks
})
const live = computed(() => (showTrace.value ? (trace.value?.live ?? null) : null))
const retry = computed(() => {
  const current = live.value
  return current && current.retries > 0 ? retryLine(current.retries, current.retryMessage) : null
})
const hasContent = computed(
  () => archiveBlocks.value.length > 0 || traceBlocks.value.length > 0 || live.value !== null,
)

const { bind, pinned, onScroll, toBottom } = useStickToBottom(() => [
  archiveBlocks.value.length,
  traceBlocks.value.length,
  live.value?.text.length,
  live.value?.reasoning.length,
  live.value?.toolCalls.length,
  live.value?.retries,
])

const { entries, latest } = useTranscriptSteps(
  () => archiveBlocks.value,
  () => traceBlocks.value,
  () => live.value,
  () => running.value,
  () => archiveLength.value + (trace.value?.items.length ?? 0),
)

const number = new Intl.NumberFormat()
const usage = computed(() => summary.value?.cumulativeUsage ?? summary.value?.usage)

const TODO_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled'] as const

function todoStatusLabel(status: string): string {
  return (TODO_STATUSES as readonly string[]).includes(status) ? t(`todo.status.${status}` as MessageKey) : displayToken(status)
}

function isKnownTodoStatus(status: string): boolean {
  return (TODO_STATUSES as readonly string[]).includes(status)
}

async function toggleView(event: MouseEvent) {
  const content = column.value
  const scroll = content?.parentElement
  const reader = scroll?.closest<HTMLElement>('.child-reader')
  if (!content || !scroll || !reader || moving.value) return

  const top = scroll.getBoundingClientRect().top
  const atEnd = pinned.value
  const anchor = Array.from(content.children).find(item => item.getBoundingClientRect().bottom > top)
  const bounds = anchor?.getBoundingClientRect()
  const fraction = bounds ? (top - bounds.top) / Math.max(1, bounds.height) : 0
  const from = reader.offsetWidth
  const animate = event.detail > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches

  expanded.value = !expanded.value
  await nextTick()
  const to = reader.offsetWidth
  const width = scroll.offsetWidth
  if (atEnd) toBottom()
  else if (anchor?.isConnected) {
    const rect = anchor.getBoundingClientRect()
    scroll.scrollTop += rect.top - scroll.getBoundingClientRect().top + fraction * rect.height
  }
  if (!animate || !reader.isConnected) return

  // Lay out the transcript once at its destination width. Only the outer
  // edge moves, so long messages never rewrap on each animation frame.
  reader.style.setProperty('--reader-width', width + 'px')
  moving.value = true
  const easing = getComputedStyle(reader).getPropertyValue('--ease-out').trim() || 'ease-out'
  const duration = 350
  const slide = reader.animate(
    [{ maxWidth: from + 'px' }, { maxWidth: to + 'px' }],
    { duration, easing },
  )
  motion = slide
  // Track the center of the moving panel without scaling the glyphs.
  const reveal = scroll.animate(
    [
      { opacity: 0.55, transform: `translateX(${(to - from) / 2}px)` },
      { opacity: 1, transform: 'none' },
    ],
    { duration, easing },
  )
  try {
    await slide.finished
  } catch {
    // Closing or switching children cancels the in-flight slide.
  } finally {
    reveal.cancel()
    reader.style.removeProperty('--reader-width')
    if (motion === slide) stopMotion()
  }
}

const activityText = computed(() => {
  const now = activity.value
  switch (now.kind) {
    case 'tool':
      return t('child.activity.tool', { name: displayToken(now.name) })
    case 'uploading':
      return t('progress.uploading')
    case 'writing':
      return t('child.activity.writing')
    case 'thinking':
      return t('child.activity.thinking')
    case 'retrying': {
      const line = retryLine(now.count, now.message)
      return t(line.key, line.params)
    }
    default:
      return t('child.activity.waiting')
  }
})
</script>

<template>
  <Sheet :open="childId !== null" @update:open="(open) => !open && (childId = null)">
    <SheetContent
      side="right"
      hide-close
      :data-moving="moving ? '' : undefined"
      :overlay-class="expanded && !moving ? 'bg-transparent' : 'bg-black/15'"
      class="child-reader w-full gap-0 transition-none"
      :class="expanded ? 'child-fullscreen border-l-0 shadow-none sm:max-w-none' : 'sm:max-w-xl'"
    >
      <SheetHeader class="shrink-0 border-b pt-2" :class="expanded ? 'bg-card gap-1 pb-2' : 'pb-3'">
        <div class="flex items-start gap-2">
          <div class="min-w-0 flex-1 pt-1.5" :class="{ 'md:flex md:min-h-9 md:items-center md:gap-3 md:pt-0': expanded }">
            <SheetTitle class="truncate">{{ summary?.label || summary?.agent || t('child.title') }}</SheetTitle>
            <SheetDescription class="mt-1 flex flex-wrap items-center gap-2" :class="{ 'md:mt-0 md:shrink-0': expanded }">
              <template v-if="summary">
                <Badge :variant="running ? 'outline' : 'secondary'" class="gap-1.5">
                  <Spinner v-if="running" class="size-3 motion-reduce:animate-none" />
                  {{ displayToken(summary.status) }}
                </Badge>
                <span class="max-w-40 truncate font-mono text-xs">{{ summary.agent }}</span>
                <span v-if="!expanded" class="text-xs tabular-nums">{{ t('panel.children.calls', { model: summary.modelCalls, tool: summary.toolCalls }) }}</span>
              </template>
            </SheetDescription>
          </div>
          <div class="flex shrink-0 items-center gap-1 sm:gap-2">
            <Button
              variant="ghost"
              size="icon"
              class="size-9 shrink-0"
              :disabled="loading"
              :title="t('child.refresh')"
              :aria-label="t('child.refresh')"
              @click="load"
            >
              <RefreshCw class="size-4" :class="loading ? 'animate-spin motion-reduce:animate-none' : ''" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              class="size-9 shrink-0"
              :title="t(expanded ? 'child.restore' : 'child.expand')"
              :aria-label="t(expanded ? 'child.restore' : 'child.expand')"
              :aria-disabled="moving"
              @click="toggleView"
            >
              <Minimize2 v-if="expanded" class="size-4" />
              <Maximize2 v-else class="size-4" />
            </Button>
            <PanelCloseButton />
          </div>
        </div>
        <p v-if="running" role="status" class="text-muted-foreground flex items-center gap-2 text-xs">{{ t('child.live') }}: {{ activityText }}</p>
        <template v-if="summary">
          <div class="text-muted-foreground flex items-center gap-4 text-xs">
            <button
              type="button"
              class="hover:text-foreground flex items-center gap-1 rounded-sm py-1"
              :aria-expanded="infoPanel === 'details'"
              @click="infoPanel = infoPanel === 'details' ? null : 'details'"
            >
              <ChevronRight class="size-3.5 motion-safe:transition-transform" :class="{ 'rotate-90': infoPanel === 'details' }" />
              {{ t('child.details') }}
            </button>
            <button
              v-if="summary.notes.length"
              type="button"
              class="hover:text-foreground flex items-center gap-1 rounded-sm py-1"
              :aria-expanded="infoPanel === 'notes'"
              @click="infoPanel = infoPanel === 'notes' ? null : 'notes'"
            >
              <ChevronRight class="size-3.5 motion-safe:transition-transform" :class="{ 'rotate-90': infoPanel === 'notes' }" />
              {{ t('child.notes') }}
              <span class="tabular-nums">{{ summary.notes.length }}</span>
            </button>
          </div>
          <ul v-if="infoPanel === 'notes' && summary.notes.length" tabindex="0" class="text-muted-foreground max-h-[30dvh] list-disc space-y-1 overflow-y-auto pl-5 text-sm">
            <li v-for="(note, index) in summary.notes" :key="index" class="wrap-anywhere whitespace-pre-wrap">{{ note }}</li>
          </ul>
          <dl v-else-if="infoPanel === 'details'" tabindex="0" class="text-muted-foreground grid max-h-[30dvh] grid-cols-[5rem_1fr] gap-x-3 gap-y-1 overflow-y-auto text-xs">
            <template v-if="summary.model.model">
              <dt>{{ t('child.model') }}</dt>
              <dd class="min-w-0 wrap-anywhere">{{ [summary.model.provider, summary.model.model, summary.model.thinking].filter(Boolean).join(' · ') }}</dd>
            </template>
            <template v-if="summary.tools.length">
              <dt>{{ t('child.tools') }}</dt>
              <dd class="max-h-32 min-w-0 overflow-y-auto font-mono wrap-anywhere" tabindex="0">{{ summary.tools.join(', ') }}</dd>
            </template>
            <template v-if="usage">
              <dt>{{ t('child.usage') }}</dt>
              <dd class="tabular-nums">
                {{ number.format(usage.inputTokens) }} IN /
                {{ number.format(usage.outputTokens) }} OUT
              </dd>
            </template>
            <dt>{{ t('session.id') }}</dt>
            <dd class="min-w-0 font-mono break-all select-text">{{ childId }}</dd>
          </dl>
        </template>
      </SheetHeader>

      <div class="relative min-h-0 flex-1">
        <div :ref="bind" data-transcript-scroll class="h-full overflow-x-hidden overflow-y-auto" tabindex="0" @scroll.passive="onScroll">
          <div ref="column" class="conv-column space-y-5" :class="expanded ? 'py-6' : 'py-4'" :data-full="expanded && fullWidth ? '' : undefined">
            <p v-if="loading && !child?.archive" class="text-muted-foreground text-sm">{{ t('child.loading') }}</p>
            <p v-else-if="failed" role="alert" class="text-destructive text-sm">{{ t('child.failed') }}</p>
            <p v-else-if="child && !hasContent && !running" class="text-muted-foreground text-sm">{{ t('child.empty') }}</p>

            <p v-if="showTrace && trace && !trace.complete" class="text-muted-foreground text-xs">{{ t('child.partial') }}</p>
            <template v-for="block in entries" :key="block.key">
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
            </template>
            <template v-if="showTrace">
              <p v-if="retry" class="text-muted-foreground text-sm wrap-anywhere whitespace-pre-wrap">{{ t(retry.key, retry.params) }}</p>
              <div v-if="trace?.errors.length" role="alert" class="border-destructive/40 text-destructive space-y-1 rounded-lg border px-3 py-2 text-sm">
                <p v-for="(text, index) in trace.errors" :key="index" class="wrap-anywhere whitespace-pre-wrap">{{ text }}</p>
              </div>
            </template>

            <section v-if="summary?.todos.length" class="bg-card/90 rounded-lg border p-3">
              <h3 class="mb-2 text-sm font-medium">{{ t('child.tasks') }}</h3>
              <ul class="space-y-2.5 text-sm">
                <li v-for="todo in summary.todos" :key="todo.id" class="flex items-start gap-2.5">
                  <CircleCheck v-if="todo.status === 'completed'" class="text-ok mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <CircleDot v-else-if="todo.status === 'in_progress'" class="text-ring mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <CircleX v-else-if="todo.status === 'cancelled'" class="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <Circle v-else-if="todo.status === 'pending'" class="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span v-if="isKnownTodoStatus(todo.status)" class="sr-only">{{ todoStatusLabel(todo.status) }}:</span>
                  <span v-else class="text-muted-foreground w-24 shrink-0 text-xs leading-5">{{ todoStatusLabel(todo.status) }}</span>
                  <span
                    class="min-w-0 wrap-anywhere"
                    :class="{
                      'text-muted-foreground': todo.status === 'completed' || todo.status === 'cancelled',
                      'line-through': todo.status === 'cancelled',
                    }"
                  >
                    {{ todo.content }}
                  </span>
                </li>
              </ul>
            </section>
          </div>
        </div>
        <Button
          v-if="!pinned && running"
          variant="secondary"
          size="sm"
          class="acrylic-float absolute bottom-3 left-1/2 -translate-x-1/2 shadow-md"
          @click="toBottom"
        >
          <ArrowDown class="size-4" />
          {{ t('session.jump') }}
        </Button>
      </div>
      <footer v-if="expanded" class="bg-card text-muted-foreground flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2 text-xs tabular-nums">
        <span class="text-foreground font-medium">{{ t('child.readOnly') }}</span>
        <template v-if="summary">
          <span class="min-w-0 truncate">{{ summary.model.model }}</span>
          <span>{{ t('panel.children.calls', { model: summary.modelCalls, tool: summary.toolCalls }) }}</span>
          <span v-if="usage">{{ number.format(usage.inputTokens) }} IN / {{ number.format(usage.outputTokens) }} OUT</span>
        </template>
      </footer>
    </SheetContent>
  </Sheet>
</template>
