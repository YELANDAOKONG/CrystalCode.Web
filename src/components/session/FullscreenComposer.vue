<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowUp, Minimize2, Paperclip } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { t } from '@/i18n'
import { formatBytes, MAX_BODY_BYTES, type DraftSize } from '@/session/draft-size'

const open = defineModel<boolean>('open', { required: true })
const text = defineModel<string>('text', { required: true })

const props = defineProps<{
  busy: boolean
  blocked: boolean
  canSend: boolean
  empty: boolean
  canAttach: boolean
  draftSize: DraftSize
  draftBytes: string
}>()
const emit = defineEmits<{
  send: []; cancel: []; discard: []; beforeinput: [event: InputEvent]; paste: [event: ClipboardEvent]
  choose: [offset: number]; files: [files: File[], offset: number]
}>()

const area = ref<InstanceType<typeof Textarea> | null>(null)
const composing = ref(false)

const isApple = /Mac|iPhone|iPad/.test(navigator.platform)
const shortcut = isApple ? '⌘ Enter' : 'Ctrl Enter'

const limit = formatBytes(MAX_BODY_BYTES)


// Opening moves focus to the end of the draft, where the writer left off.
watch(open, async (isOpen) => {
  if (!isOpen) return
  await nextTick()
  const element = (area.value?.$el as HTMLTextAreaElement | undefined) ?? null
  element?.focus()
  element?.setSelectionRange(text.value.length, text.value.length)
})

function onKeydown(event: KeyboardEvent): void {
  if (composing.value || event.isComposing) return
  const area = event.target as HTMLTextAreaElement
  // A selection still copies. An empty selection follows the composer's Ctrl+C.
  if (event.ctrlKey && !event.metaKey && !event.altKey && event.code === 'KeyC' && area.selectionStart === area.selectionEnd) {
    event.preventDefault()
    emit('cancel')
    return
  }

  // Enter writes a new line here, so the send shortcut needs a modifier.
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault()
    send()
  }
}

function send(): void {
  if (!props.canSend || props.blocked) return
  emit('send')
  open.value = false
}

const cursor = () => (area.value?.$el as HTMLTextAreaElement | undefined)?.selectionStart ?? text.value.length

function allowDrop(event: DragEvent): void {
  if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
}

function drop(event: DragEvent): void {
  const files = [...(event.dataTransfer?.files ?? [])]
  if (!files.length) return
  event.preventDefault()
  if (props.canAttach) emit('files', files, cursor())
}

const chars = computed(() => new Intl.NumberFormat().format([...text.value].length))
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      :show-close-button="false"
      class="inset-0 top-0 left-0 flex h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 sm:max-w-none"
    >
      <header class="flex items-center gap-2 border-b px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div class="min-w-0 flex-1">
          <DialogTitle class="text-sm font-medium">{{ t('full.title') }}</DialogTitle>
          <DialogDescription class="text-muted-foreground text-xs">{{ t('full.description', { shortcut }) }}</DialogDescription>
        </div>
        <Button variant="ghost" class="h-10 px-3 sm:h-9" @click="open = false">
          <Minimize2 class="size-4" />
          {{ t('full.done') }}
        </Button>
      </header>

      <div class="flex min-h-0 flex-1 flex-col overflow-hidden" @dragover="allowDrop" @drop="drop">
        <div class="mx-auto w-full max-w-3xl"><slot /></div>
        <div class="min-h-0 flex-1 p-3 md:p-6">
          <Textarea
            ref="area"
            v-model="text"
            :disabled="blocked"
            :placeholder="t('full.placeholder')"
            :aria-label="t('full.title')"
            class="mx-auto block h-full w-full max-w-3xl resize-none border-0 bg-transparent px-0 dark:bg-transparent text-base leading-relaxed shadow-none focus-visible:ring-0 md:text-base"
            @keydown="onKeydown"
            @beforeinput="emit('beforeinput', $event as InputEvent)"
            @paste="emit('paste', $event)"
            @compositionstart="composing = true"
            @compositionend="composing = false"
          />
        </div>
      </div>

      <footer class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <p class="text-muted-foreground text-xs tabular-nums">{{ t('full.count', { chars, size: draftBytes }) }}</p>
        <p v-if="draftSize === 'over'" role="alert" class="text-destructive min-w-0 flex-1 text-xs">{{ t('full.tooLarge', { limit }) }}</p>
        <p v-else-if="draftSize === 'near'" role="status" class="min-w-0 flex-1 text-xs text-warn">
          {{ t('full.nearLimit', { limit }) }}
        </p>
        <span v-else class="flex-1" />
        <Button v-if="canAttach" variant="ghost" size="icon" :aria-label="t('composer.attach')" @click="emit('choose', cursor())">
          <Paperclip />
        </Button>
        <Button variant="ghost" class="h-10 sm:h-9" :disabled="empty || blocked" @click="emit('discard')">{{ t('full.discard') }}</Button>
        <Button class="h-10 sm:h-9" :disabled="!canSend || blocked" @click="send">
          <ArrowUp class="size-4" />
          {{ busy ? t('composer.queue.add') : t('full.send') }}
        </Button>
      </footer>
    </DialogContent>
  </Dialog>
</template>
