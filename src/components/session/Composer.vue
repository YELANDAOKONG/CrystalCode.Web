<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { toast } from 'vue-sonner'
import { Spinner } from '@/components/ui/spinner'
import { useBusy } from '@/composables/busy'
import { useConversationWidth } from '@/composables/conversation-width'
import { ArrowUp, Paperclip, Maximize2, ShieldCheck, SlidersHorizontal, Sparkles, Square, Zap } from '@lucide/vue'
import { server } from '@/app/server'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { t } from '@/i18n'
import { displayToken } from '@/session/display-case'
import { modeLabel } from '@/session/mode'
import { approvalModes, currentByLabel, findArguments, modeChoices, toOptions } from '@/session/settings'
import { ATTACHMENT_ACCEPT, editPlacements, type AttachmentDraft, type TextEdit } from '@/session/attachment'
import { useComposerAttachments } from '@/composables/composer-attachments'
import type { MessageContent } from '@/protocol/types'
import DraftEstimate from './DraftEstimate.vue'
import OrderedContent from './OrderedContent.vue'
import { bodyBytes, formatBytes, MAX_BODY_BYTES, sizeState } from '@/session/draft-size'
import { promptHistory, rememberPrompt } from '@/session/prompt-history'
import { aliasesOf, completedText, createPicker, isExact } from '@/session/slash'
import ComposerAttachments from './ComposerAttachments.vue'
import ComposerChip from './ComposerChip.vue'
import FullscreenComposer from './FullscreenComposer.vue'
import QuickPromptPicker from './QuickPromptPicker.vue'

const model = server.model
const { fullWidth } = useConversationWidth()
const { canOperate, isAdmin } = server

const text = ref('')
const composerId = useId()
const commandsId = `${composerId}-commands`
const sizeId = `${composerId}-size`
const draftSize = computed(() => sizeState(inputFor(currentDraft(), true)))
const draftBytes = computed(() => formatBytes(bodyBytes(inputFor(currentDraft(), true))))
const limit = formatBytes(MAX_BODY_BYTES)
const field = ref<InstanceType<typeof Textarea> | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const composing = ref(false)
const fullOpen = ref(false)
const choice = ref(0)
const historyIndex = ref<number | null>(null)
const remembered = ref<string[]>([])
const attachments = useComposerAttachments()
const { placements, savedDraft, recovered, tray, uploading, failed, canAttach } = attachments
const isEmpty = computed(() => text.value.trim() === '' && placements.value.length === 0)
let replacingDraft = false
let editHint: TextEdit | undefined
let pickerOffset: number | undefined

function currentDraft(): AttachmentDraft {
  return { text: text.value, placements: placements.value }
}

function inputFor(draft: AttachmentDraft, measure = false) {
  if (!draft.placements.length && (draft.text.trimStart().startsWith('/') || !draft.text.trim())) return draft.text
  return attachments.wireDraft(draft, measure)
}

const prompts = computed(() => promptHistory(model.promptHistory, remembered.value))
const busy = computed(() => model.turnActive || model.activity === 'compacting')
const blocked = computed(() => !canOperate.value)

// --- slash command suggestions ------------------------------------------

// Commands, their aliases, and their arguments, three levels deep, from the
// server's own list. A picker is only offered while the draft is one line.
// A recalled slash command stays text until it is edited, as in the terminal.
const pickerDismissed = ref(false)
watch(text, () => { pickerDismissed.value = false }, { flush: 'sync' })
const picker = computed(() => (historyIndex.value === null && !placements.value.length && !pickerDismissed.value ? createPicker(text.value, model.commands) : null))
const suggestions = computed(() => picker.value?.matches ?? [])
const options = useTemplateRef<HTMLLIElement[]>('options')

watch(picker, () => {
  choice.value = 0
})

watch(choice, () => {
  void nextTick(() => options.value?.[choice.value]?.scrollIntoView({ block: 'nearest' }))
})

function complete(index: number): void {
  const current = picker.value
  const picked = current?.matches[index]
  if (!current || !picked) return
  text.value = completedText(current, picked)
  void nextTick(() => {
    const target = element()
    target?.focus()
    target?.setSelectionRange(text.value.length, text.value.length)
  })
}

// Enter completes the highlighted entry until the text already is that entry.
const needsCompletion = () => {
  const current = picker.value
  const picked = current?.matches[choice.value]
  return !!current && !!picked && !isExact(current, picked, text.value)
}

// --- sending --------------------------------------------------------------

const { busy: acting, run: track } = useBusy()
const awaiting = ref(false)
const sending = computed(() => awaiting.value && !busy.value)
const stop = () => void track('stop', () => server.interrupt())
let latestSend = 0

async function submit(): Promise<void> {
  const draft = currentDraft()
  if (blocked.value || draftSize.value === 'over') return
  if (uploading.value || failed.value) {
    toast.message(t(uploading.value ? 'composer.attach.wait' : 'composer.attach.resolve'))
    return
  }
  if (isEmpty.value) {
    if (busy.value && model.queue.length > 0) void attachments.serialize(() => server.send(''))
    return
  }

  showDraft(null, attachments.emptyDraft(), 'start')
  savedDraft.value = null
  const ticket = ++latestSend
  if (!busy.value) awaiting.value = true
  const accepted = await attachments.send(draft, inputFor, keepDraft)
  if (ticket === latestSend) awaiting.value = false
  if (accepted && !draft.placements.length) remembered.value = rememberPrompt(remembered.value, draft.text)
}

function keepDraft(draft: AttachmentDraft): void {
  if (text.value === '' && !placements.value.length) showDraft(null, draft, 'end')
  else attachments.recover(draft)
}

function restoreDraft(id: number): void {
  if (text.value !== '' || placements.value.length) return
  const draft = attachments.takeRecovered(id)
  if (!draft) return
  showDraft(null, draft, 'end')
  void nextTick(() => element()?.focus())
}

function element(): HTMLTextAreaElement | null {
  const root = field.value?.$el as HTMLElement | undefined
  return root instanceof HTMLTextAreaElement ? root : (root?.querySelector('textarea') ?? null)
}

function showDraft(index: number | null, draft: AttachmentDraft, cursor: 'start' | 'end'): void {
  replacingDraft = true
  historyIndex.value = index
  editHint = undefined
  text.value = draft.text
  placements.value = draft.placements
  replacingDraft = false
  void nextTick(() => {
    const target = element()
    const at = cursor === 'start' ? 0 : draft.text.length
    target?.setSelectionRange(at, at)
  })
}

function beforeEdit(event: InputEvent): void {
  if (event.inputType.startsWith('history')) {
    editHint = undefined
    return
  }
  const area = event.target as HTMLTextAreaElement
  const deletion = event.inputType.endsWith('Backward') ? 'backward'
    : event.inputType.endsWith('Forward') ? 'forward' : undefined
  editHint = { start: area.selectionStart, end: area.selectionEnd, deletion }
}

function onFirstLine(area: HTMLTextAreaElement): boolean {
  return !area.value.slice(0, area.selectionStart).includes('\n')
}

function onLastLine(area: HTMLTextAreaElement): boolean {
  return !area.value.slice(area.selectionEnd).includes('\n')
}

// Ctrl+C matches the terminal where the server allows it. A selection still
// copies. An empty box takes the newest follow-up back before it recalls or
// interrupts. A deferred /clear, /resume, or /fork stays queued.
async function onCancel(): Promise<void> {
  if (blocked.value || acting('retract')) return
  if (text.value === '' && !placements.value.length && model.queue.length > 0) {
    // Interrupt would send the oldest follow-up. Without retract, leave it alone.
    if (!server.can('POST /queue/retract')) return
    const sessionId = model.sessionId
    const revision = model.attachmentRevision
    const sameSession = () => model.sessionId === sessionId && model.attachmentRevision === revision
    const restored = await track('retract', () => attachments.serialize(async () => {
      if (!sameSession()) return false
      const popped = await server.retractQueue()
      if (!popped || !sameSession()) return false
      keepDraft(attachments.fromMessage(popped))
      return true
    }))
    if (!sameSession()) return
    if (restored) {
      if (!fullOpen.value) void nextTick(() => element()?.focus())
      return
    }
  }

  const empty = text.value === '' && !placements.value.length
  // A second press after a retract must not interrupt and release the rest.
  if (!empty && model.queue.length > 0) return
  if (empty && busy.value) {
    void recallOrStop()
    return
  }

  if (busy.value) {
    void server.interrupt()
    return
  }

  if (!empty) discardDraft()
}

async function recallOrStop(): Promise<void> {
  const recalled = await server.recall()
  if (recalled) return
  // Follow-up text is already gone. A deferred /clear, /resume, or /fork may
  // still be listed, and stopping the turn is what lets it run.
  if (text.value === '' && !placements.value.length && busy.value) void server.interrupt()
}

function onKeydown(event: KeyboardEvent): void {
  if (composing.value || event.isComposing) return
  const area = event.target as HTMLTextAreaElement

  if (event.ctrlKey && !event.metaKey && !event.altKey && event.code === 'KeyC') {
    if (area.selectionStart !== area.selectionEnd) return
    event.preventDefault()
    void onCancel()
    return
  }

  if (suggestions.value.length > 0) {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      pickerDismissed.value = true
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const count = suggestions.value.length
      choice.value = (choice.value + (event.key === 'ArrowDown' ? 1 : count - 1)) % count
      return
    }

    if ((event.key === 'Tab' && !event.shiftKey) || (event.key === 'Enter' && !event.shiftKey && needsCompletion())) {
      event.preventDefault()
      complete(choice.value)
      return
    }
  }

  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    void submit()
    return
  }

  // Up on the first line and Down on the last line walk history. The cursor
  // does not have to be at column 0; that is how the terminal moves.
  const plainArrow = !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey
  if (plainArrow && event.key === 'ArrowUp' && onFirstLine(area) && prompts.value.length > 0) {
    event.preventDefault()
    if (historyIndex.value === null) savedDraft.value = currentDraft()
    const next = historyIndex.value === null ? prompts.value.length - 1 : Math.max(0, historyIndex.value - 1)
    showDraft(next, { text: prompts.value[next] ?? '', placements: [] }, 'start')
  } else if (plainArrow && event.key === 'ArrowDown' && historyIndex.value !== null && onLastLine(area)) {
    event.preventDefault()
    const next = historyIndex.value + 1
    if (next >= prompts.value.length) {
      showDraft(null, savedDraft.value ?? attachments.emptyDraft(), 'end')
      savedDraft.value = null
    } else showDraft(next, { text: prompts.value[next] ?? '', placements: [] }, 'end')
  } else if (event.key === 'Escape' && busy.value) {
    void server.interrupt()
  }
}

// The textarea keeps its native text undo. Only typing moves attachment
// positions. Inserting or removing a file never changes the textarea value.
watch(text, (value, previous) => {
  if (replacingDraft) return
  placements.value = editPlacements(placements.value, previous, value, editHint)
  editHint = undefined
  if (historyIndex.value !== null) {
    historyIndex.value = null
    savedDraft.value = null
    attachments.scheduleSync()
  }
}, { flush: 'sync' })

watch(busy, (active) => {
  if (active) awaiting.value = false
})

watch(() => model.sessionId, () => {
  remembered.value = []
  historyIndex.value = null
})

watch(() => model.recalledDraft, (recalled: MessageContent | null) => {
  if (!recalled) return
  keepDraft(attachments.fromMessage(recalled))
  if (!fullOpen.value) void nextTick(() => element()?.focus())
})

function discardDraft(): void {
  showDraft(null, attachments.emptyDraft(), 'start')
  savedDraft.value = null
  attachments.scheduleSync()
}

function addFiles(files: File[], offset = element()?.selectionStart ?? text.value.length): void {
  if (historyIndex.value !== null && files.length) {
    historyIndex.value = null
    savedDraft.value = null
  }
  attachments.addFiles(files, Math.min(text.value.length, offset))
}

function chooseFiles(offset = element()?.selectionStart ?? text.value.length): void {
  pickerOffset = offset
  fileInput.value?.click()
}

const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false
function allowDrop(event: DragEvent): void {
  if (hasFiles(event)) event.preventDefault()
}

function onPaste(event: ClipboardEvent): void {
  if (!canAttach.value) return
  const files = [...(event.clipboardData?.files ?? [])]
  if (files.length === 0) return
  event.preventDefault()
  addFiles(files, (event.target as HTMLTextAreaElement).selectionStart)
}

// The overlay counts enter and leave events, because moving over a child fires
// a leave on its parent first.
const dragging = ref(false)
let dragDepth = 0

function onDragEnter(event: DragEvent): void {
  if (!canAttach.value || !hasFiles(event)) return
  dragDepth++
  dragging.value = true
}

function onDragLeave(): void {
  if (dragDepth > 0 && --dragDepth === 0) dragging.value = false
}

function onDrop(event: DragEvent): void {
  dragDepth = 0
  dragging.value = false
  if (!hasFiles(event)) return
  // A file dropped on the page would otherwise open in this tab and end the session view.
  event.preventDefault()
  if (!canAttach.value) {
    toast.error(t('composer.attach.unavailable'))
    return
  }
  addFiles([...(event.dataTransfer?.files ?? [])])
}

function onPick(event: Event): void {
  const input = event.target as HTMLInputElement
  addFiles([...(input.files ?? [])], pickerOffset)
  pickerOffset = undefined
  input.value = ''
}


// --- quick prompts and mode ------------------------------------------------

const quickOpen = ref(false)

// Fill puts the template at the cursor and keeps the draft, as the terminal does.
function fillQuick(template: string): void {
  const area = element()
  const at = area?.selectionStart ?? text.value.length
  const end = area?.selectionEnd ?? at
  editHint = { start: at, end }
  text.value = `${text.value.slice(0, at)}${template}${text.value.slice(end)}`
  void nextTick(() => {
    const target = element()
    target?.focus()
    const end = at + template.length
    target?.setSelectionRange(end, end)
  })
}

const canQuick = computed(() => canOperate.value && server.can('GET /quick-prompts'))
const pickMode = (value: string) => void server.setMode('set', value)
const pickApproval = (value: string) => void server.send(`/approval ${value}`)
const pickThinking = (value: string) => void server.send(`/thinking ${value}`)

const mode = computed(() => modeLabel(model.chrome?.mode ?? ''))

// The choices come from the server's own command list, so a custom mode or a
// model with its own thinking gears shows exactly what the terminal offers.
const modeOptions = computed(() => modeChoices(model.commands))
const approvalOptions = computed(() => approvalModes(model.commands))
const thinkingOptions = computed(() => toOptions(findArguments(model.commands, 'thinking')))
const approvalValue = computed(() => (model.chrome?.approval ? displayToken(model.chrome.approval) : ''))

// The chrome carries "Think High". An empty string means the model has no thinking.
const thinkingValue = computed(() => (model.chrome?.thinking ?? '').replace(/^Think\s+/i, ''))
const currentThinking = computed(() => currentByLabel(thinkingOptions.value, thinkingValue.value))
</script>

<template>
  <div class="conv-composer shrink-0 pt-2 pb-2 md:pt-3 md:pb-3" :data-full="fullWidth ? '' : undefined" @dragover="allowDrop" @dragenter="onDragEnter" @dragleave="onDragLeave" @drop="onDrop">
    <div class="relative">
      <ul
        v-if="suggestions.length"
        :id="commandsId"
        role="listbox"
        :aria-label="t('composer.commands')"
        class="bg-popover text-popover-foreground acrylic-float absolute right-0 bottom-full left-0 z-10 mb-2 max-h-64 overflow-auto rounded-lg border p-1 shadow-md"
      >
        <li
          v-for="(command, index) in suggestions"
          :key="command.name"
          :id="`${commandsId}-${index}`"
          ref="options"
          role="option"
          :aria-selected="index === choice"
          class="flex cursor-pointer items-baseline gap-3 rounded-md px-3 py-1.5 text-sm"
          :class="index === choice ? 'bg-accent text-accent-foreground' : ''"
          @pointerdown.prevent
          @click="complete(index)"
        >
          <span class="font-mono">{{ picker?.nested ? '' : '/' }}{{ command.name }}</span>
          <span v-if="aliasesOf(command, picker?.nested ?? false).length" class="text-muted-foreground font-mono text-xs">
            ({{ aliasesOf(command, picker?.nested ?? false).join(', ') }})
          </span>
          <span class="text-muted-foreground truncate text-xs">{{ command.help }}</span>
        </li>
      </ul>

      <QuickPromptPicker v-model:open="quickOpen" @fill="fillQuick" />
      <FullscreenComposer
        v-model:open="fullOpen"
        v-model:text="text"
        :busy="busy"
        :blocked="blocked"
        :can-attach="canAttach"
        :can-send="!isEmpty && !uploading && !failed && draftSize !== 'over'"
        :empty="isEmpty"
        :draft-size="draftSize"
        :draft-bytes="draftBytes"
        @send="submit"
        @cancel="onCancel"
        @discard="discardDraft"
        @beforeinput="beforeEdit"
        @paste="onPaste"
        @choose="chooseFiles"
        @files="addFiles"
      >
        <ComposerAttachments v-if="fullOpen" :items="tray" :disabled="blocked" @remove="attachments.remove" @retry="attachments.upload" />
      </FullscreenComposer>

      <p v-if="blocked" class="text-muted-foreground mb-2 text-sm">{{ t('composer.readonly') }}</p>

      <div class="bg-card focus-within:ring-ring relative rounded-2xl border shadow-sm transition-shadow focus-within:ring-2" :class="dragging && 'ring-ring ring-2'">
        <div
          v-if="dragging"
          aria-hidden="true"
          class="bg-background/90 border-ring text-foreground pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-2xl border-2 border-dashed text-sm font-medium"
        >
          <span class="flex items-center gap-2"><Paperclip class="size-4" />{{ t('composer.attach.drop') }}</span>
        </div>
        <div v-if="recovered.length" class="border-b px-3 py-2" role="status">
          <p class="text-muted-foreground mb-1 text-xs font-medium">{{ t('composer.recovered') }}</p>
          <ul class="max-h-36 space-y-1 overflow-y-auto">
            <li v-for="item in recovered" :key="item.id" class="flex items-center gap-2 text-sm">
              <span class="min-w-0 flex-1 truncate" :title="item.draft.text">{{ item.draft.text || t('composer.attach.list') }}</span>
              <Button variant="outline" size="sm" :disabled="text !== '' || placements.length > 0 || blocked" @click="restoreDraft(item.id)">{{ t('composer.restore') }}</Button>
            </li>
          </ul>
        </div>
        <div v-if="model.queue.length" class="border-b px-3 py-2">
          <p class="text-muted-foreground mb-1 text-xs font-medium">{{ t('composer.queued', { count: model.queue.length }) }}</p>
          <ol class="max-h-36 space-y-1 overflow-y-auto" :aria-label="t('composer.queued', { count: model.queue.length })">
            <li v-for="(item, index) in model.queue" :key="index" class="flex gap-2 text-sm">
              <span class="text-muted-foreground w-5 shrink-0 font-mono text-xs tabular-nums">{{ index + 1 }}.</span>
              <OrderedContent :content="item.content" class="min-w-0 flex-1" compact />
            </li>
          </ol>
          <p class="text-muted-foreground mt-1 text-xs">{{ t('composer.queue.release') }}</p>
        </div>
        <ComposerAttachments v-if="!fullOpen" :items="tray" :disabled="blocked" @remove="attachments.remove" @retry="attachments.upload" />
        <Textarea
          ref="field"
          v-model="text"
          rows="1"
          :disabled="blocked"
          :placeholder="busy ? t('composer.placeholder.busy') : t('composer.placeholder')"
          :aria-label="t('composer.placeholder')"
          role="combobox"
          aria-haspopup="listbox"
          :aria-controls="suggestions.length ? commandsId : undefined"
          :aria-expanded="suggestions.length > 0"
          :aria-activedescendant="suggestions.length ? `${commandsId}-${choice}` : undefined"
          aria-autocomplete="list"
          :aria-invalid="draftSize === 'over' || undefined"
          :aria-describedby="draftSize !== 'ok' ? sizeId : undefined"
          class="max-h-[min(14rem,35dvh)] min-h-10 resize-none border-0 bg-transparent text-[16px] leading-snug shadow-none [-webkit-text-size-adjust:100%] focus-visible:ring-0 md:min-h-[3.5rem] dark:bg-transparent"
          @keydown="onKeydown"
          @beforeinput="beforeEdit"
          @paste="onPaste"
          @compositionstart="composing = true"
          @compositionend="composing = false"
        />
        <div v-if="draftSize !== 'ok'" :id="sizeId" class="flex flex-col gap-1 px-3 pb-2 text-xs" :class="draftSize === 'over' ? 'text-destructive' : 'text-warn'" :role="draftSize === 'over' ? 'alert' : 'status'">
          <span>{{ t('composer.size', { size: draftBytes }) }}</span>
          <span>{{ draftSize === 'over' ? t('full.tooLarge', { limit }) : t('full.nearLimit', { limit }) }}</span>
        </div>
        <div class="flex items-end gap-1 px-2 pb-2">
          <div class="flex min-w-0 flex-1 flex-wrap items-center gap-0.5 sm:gap-1">
            <ComposerChip
              v-if="mode"
              :icon="SlidersHorizontal"
              :name="t('chip.mode')"
              :value="mode"
              show-value
              :options="modeOptions"
              :current="model.chrome?.mode"
              :disabled="blocked"
              @pick="pickMode"
            />
            <ComposerChip
              v-if="approvalValue"
              :icon="ShieldCheck"
              :name="t('chip.approval')"
              :value="approvalValue"
              :options="approvalOptions"
              :current="model.chrome?.approval.toLowerCase()"
              :disabled="blocked || !isAdmin"
              :note="canOperate && !isAdmin ? t('chip.needsAdmin') : undefined"
              @pick="pickApproval"
            />
            <ComposerChip
              v-if="thinkingValue"
              :icon="Sparkles"
              :name="t('chip.thinking')"
              :value="thinkingValue"
              :options="thinkingOptions"
              :current="currentThinking"
              :disabled="blocked || !isAdmin"
              :note="canOperate && !isAdmin ? t('chip.needsAdmin') : undefined"
              @pick="pickThinking"
            />

            <input ref="fileInput" type="file" :accept="ATTACHMENT_ACCEPT" multiple class="hidden" @change="onPick" />
            <Button
              v-if="canAttach"
              variant="ghost"
              size="icon"
              class="h-10 w-9 sm:w-10 md:size-8"
              :title="t('composer.attach')"
              :aria-label="t('composer.attach')"
              @click="chooseFiles()"
            >
              <Paperclip class="size-4" />
            </Button>

            <Button
              v-if="canQuick"
              variant="ghost"
              size="icon"
              class="h-10 w-9 sm:w-10 md:size-8"
              :title="t('quick.title')"
              :aria-label="t('quick.title')"
              @click="quickOpen = true"
            >
              <Zap class="size-4" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              class="h-10 w-9 sm:w-10 md:size-8"
              :disabled="blocked"
              :title="t('composer.expand')"
              :aria-label="t('composer.expand')"
              @click="fullOpen = true"
            >
              <Maximize2 class="size-4" />
            </Button>

            <DraftEstimate v-if="canOperate && text.trim() && !placements.length && draftSize !== 'over' && server.can('POST /estimator/estimate')" :text="text" />
          </div>

          <Button v-if="busy" variant="outline" size="icon" class="size-10 rounded-full md:size-8" :disabled="blocked || acting('stop')" :title="t('composer.stop')" :aria-label="t('composer.stop')" @click="stop">
            <Spinner v-if="acting('stop')" class="size-3.5 motion-reduce:animate-none" />
            <Square v-else class="size-3.5" />
          </Button>
          <Button
            size="icon"
            class="size-10 rounded-full md:size-8"
            :disabled="blocked || uploading || failed || (isEmpty && !(busy && model.queue.length)) || draftSize === 'over'"
            :aria-busy="sending || uploading || undefined"
            :title="uploading ? t('composer.attach.wait') : undefined"
            :aria-label="isEmpty ? t('composer.queue.release') : t('composer.send')"
            @click="submit"
          >
            <Spinner v-if="sending" class="size-4 motion-reduce:animate-none" />
            <ArrowUp v-else class="size-4" />
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>
