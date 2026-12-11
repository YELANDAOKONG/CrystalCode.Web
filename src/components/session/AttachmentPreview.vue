<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, Download, ExternalLink, RotateCw, X } from '@lucide/vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import { useAttachmentMedia } from '@/composables/attachment-media'
import { t } from '@/i18n'
import { downloadName, resourceIcon, type PreviewAttachment } from '@/session/media'

const props = defineProps<{ items: PreviewAttachment[] }>()
const openId = defineModel<string | null>({ required: true })
const index = computed(() => props.items.findIndex((item) => item.id === openId.value))
const current = computed(() => props.items[index.value])
const { media, retry } = useAttachmentMedia(() => current.value)
const title = computed(() => media.value.status === 'ready' ? media.value.fileName : current.value?.name ?? '')
const largePreview = computed(() => current.value?.kind === 'video'
  || current.value?.kind === 'document' && media.value.status === 'ready' && media.value.blob.type.startsWith('text/plain'))
const failedToPlay = ref(false)
const text = ref('')
const textTruncated = ref(false)
const textPreviewBytes = 128 * 1024
let trigger: HTMLElement | null = null

watch(openId, (id, previous) => {
  if (id !== null && previous === null) trigger = document.activeElement as HTMLElement | null
}, { flush: 'sync' })

watch(current, (item) => {
  if (!item) openId.value = null
})

watch(media, async (loaded, _, cleanup) => {
  failedToPlay.value = false
  text.value = ''
  textTruncated.value = false
  if (loaded.status !== 'ready' || !loaded.blob.type.startsWith('text/plain')) return
  let cancelled = false
  cleanup(() => { cancelled = true })
  const contents = await loaded.blob.slice(0, textPreviewBytes).text()
  if (cancelled) return
  text.value = contents
  textTruncated.value = loaded.blob.size > textPreviewBytes
})

function step(direction: number): void {
  if (index.value < 0 || props.items.length < 2) return
  openId.value = props.items[(index.value + direction + props.items.length) % props.items.length]?.id ?? null
}

function onKey(event: KeyboardEvent): void {
  if (props.items.length < 2 || (event.target as Element | null)?.closest('audio, video, pre')) return
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  step(event.key === 'ArrowLeft' ? -1 : 1)
}

function restoreFocus(event: Event): void {
  if (!trigger?.isConnected) return
  event.preventDefault()
  trigger.focus()
  trigger = null
}
</script>

<template>
  <Dialog :open="!!current" @update:open="(visible) => { if (!visible) openId = null }">
    <DialogContent
      v-if="current"
      :show-close-button="false"
      class="flex max-h-[min(90dvh,60rem)] w-[calc(100%_-_1rem)] flex-col gap-0 overflow-hidden p-0 motion-reduce:animate-none sm:w-[calc(100%_-_3rem)]"
      :class="current.kind === 'image' ? 'sm:max-w-7xl' : largePreview ? 'sm:max-w-4xl' : 'sm:max-w-xl'"
      @keydown="onKey"
      @close-auto-focus="restoreFocus"
    >
      <header class="flex items-center gap-3 border-b px-4 py-3 sm:px-5">
        <div class="bg-muted text-muted-foreground grid size-9 shrink-0 place-items-center rounded-md">
          <component :is="resourceIcon[current.kind]" class="size-4" aria-hidden="true" />
        </div>
        <div class="min-w-0 flex-1">
          <DialogTitle class="truncate text-sm" :title="title">{{ title }}</DialogTitle>
          <DialogDescription class="text-xs">
            {{ t(`attachment.kind.${current.kind}`) }}
            <template v-if="items.length > 1">
              · {{ t('attachment.position', { index: index + 1, total: items.length }) }}
            </template>
          </DialogDescription>
        </div>
        <DialogClose as-child>
          <Button variant="ghost" size="icon" class="shrink-0" :aria-label="t('common.close')">
            <X />
          </Button>
        </DialogClose>
      </header>

      <div class="bg-muted/45 flex min-h-36 flex-1 items-center justify-center overflow-auto p-3 sm:p-5">
        <div v-if="media.status === 'loading'" role="status" class="text-muted-foreground flex items-center gap-2 text-sm">
          <Spinner class="size-4 motion-reduce:animate-none" />
          {{ t('attachment.loading') }}
        </div>
        <div v-else-if="media.status === 'failed'" class="flex flex-col items-center gap-3">
          <p role="status" class="text-muted-foreground text-sm">{{ t('attachment.unavailable') }}</p>
          <Button variant="outline" size="sm" @click="retry">
            <RotateCw data-icon="inline-start" />{{ t('attachment.retryPreview') }}
          </Button>
        </div>
        <Button v-else-if="media.status === 'remote'" as-child variant="outline">
          <a :href="media.uri" target="_blank" rel="noopener noreferrer nofollow">
            <ExternalLink data-icon="inline-start" />{{ t('attachment.remote') }}
          </a>
        </Button>
        <template v-else-if="media.status === 'ready'">
          <Alert v-if="failedToPlay" role="status" class="max-w-lg">
            <AlertDescription>{{ t('attachment.canDownload') }}</AlertDescription>
          </Alert>
          <img
            v-else-if="current.kind === 'image'" :src="media.url" :alt="current.name"
            class="max-h-[66dvh] max-w-full rounded-md object-contain" @error="failedToPlay = true"
          />
          <audio
            v-else-if="current.kind === 'audio'" :key="media.url" :src="media.url" controls preload="metadata"
            :aria-label="current.name" class="w-full max-w-lg" @error="failedToPlay = true"
          />
          <video
            v-else-if="current.kind === 'video'" :key="media.url" :src="media.url" controls playsinline preload="metadata"
            :aria-label="current.name" class="bg-background max-h-[66dvh] w-full rounded-md" @error="failedToPlay = true"
          />
          <div v-else-if="media.blob.type.startsWith('text/plain')" class="min-w-0 w-full">
            <pre tabindex="0" class="bg-background max-h-[58dvh] overflow-auto rounded-md border p-3 text-sm wrap-anywhere whitespace-pre-wrap">{{ text }}</pre>
            <p v-if="textTruncated" class="text-muted-foreground mt-2 text-xs">{{ t('attachment.textTruncated') }}</p>
          </div>
          <div v-else-if="media.blob.type === 'application/pdf'" class="flex flex-col items-center gap-3 text-center">
            <p class="text-muted-foreground text-sm">{{ t('attachment.pdf') }}</p>
            <Button as-child variant="outline">
              <a :href="media.url" target="_blank" rel="noopener noreferrer">
                <ExternalLink data-icon="inline-start" />{{ t('attachment.openPdf') }}
              </a>
            </Button>
          </div>
          <p v-else class="text-muted-foreground text-sm">{{ t('attachment.canDownload') }}</p>
        </template>
      </div>

      <footer v-if="items.length > 1 || media.status === 'ready'" class="flex items-center justify-between gap-3 border-t px-4 py-2">
        <div v-if="items.length > 1" class="flex gap-1">
          <Button variant="ghost" size="icon" :aria-label="t('attachment.previous')" @click="step(-1)">
            <ChevronLeft />
          </Button>
          <Button variant="ghost" size="icon" :aria-label="t('attachment.next')" @click="step(1)">
            <ChevronRight />
          </Button>
        </div>
        <Button v-if="media.status === 'ready'" as-child variant="ghost" size="sm" class="ml-auto">
          <a :href="media.url" :download="downloadName(media.fileName, media.blob.type)">
            <Download data-icon="inline-start" />{{ t('attachment.download') }}
          </a>
        </Button>
      </footer>
    </DialogContent>
  </Dialog>
</template>
