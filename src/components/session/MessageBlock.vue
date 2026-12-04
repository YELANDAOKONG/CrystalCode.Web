<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import { Check, ChevronDown, ChevronUp, Copy } from '@lucide/vue'
import MarkdownView from '@/components/render/MarkdownView.vue'
import { Button } from '@/components/ui/button'
import { useDisplayStyle } from '@/composables/display-style'
import { t } from '@/i18n'
import ImageStrip from './ImageStrip.vue'

// One finished message. The reader's own text sits in a bubble on the right, the
// model's reply is plain text. The copy action floats into the gap below it, so
// it takes no room of its own.
const props = defineProps<{ role: string; text: string; images: number[] }>()

// The reader's images follow the order of their markers in the text. Images
// without a marker keep the server's order after them.
const ordered = computed(() => {
  if (props.role !== 'user') return props.images
  const marked = [...props.text.matchAll(/\[Image #(\d+)\]/g)].map((match) => Number(match[1]))
  const first = [...new Set(marked)].filter((number) => props.images.includes(number))
  return [...first, ...props.images.filter((number) => !first.includes(number))]
})

const { messagePreview } = useDisplayStyle()
const textId = useId()
const bubble = ref<HTMLElement | null>(null)
const body = ref<HTMLParagraphElement | null>(null)
const expanded = ref(false)
const overflows = ref(false)
const previewHeight = computed(() =>
  expanded.value || messagePreview.value === 'off' ? undefined : `${messagePreview.value}lh`,
)

function measure(): void {
  const paragraph = body.value
  if (!paragraph || messagePreview.value === 'off') {
    overflows.value = false
    return
  }

  const lineHeight = Number.parseFloat(getComputedStyle(paragraph).lineHeight)
  overflows.value = paragraph.getBoundingClientRect().height > lineHeight * Number(messagePreview.value) + 0.5
}

// The toggle can change the bubble width. Measure outside the observer's
// delivery cycle so inserting the toggle cannot trigger a resize loop.
let measurementFrame = 0
useResizeObserver(body, () => {
  cancelAnimationFrame(measurementFrame)
  measurementFrame = requestAnimationFrame(measure)
})
onBeforeUnmount(() => cancelAnimationFrame(measurementFrame))
watch(messagePreview, measure, { flush: 'post' })
watch(() => props.text, () => {
  expanded.value = false
})

async function toggleExpanded(): Promise<void> {
  expanded.value = !expanded.value
  if (expanded.value) return

  await nextTick()
  const element = bubble.value
  if (!element) return

  const transcript = element.closest('[data-transcript-scroll]')
  // If the preview fills the viewport, nearest can leave its first line above
  // the scrollport. Align to the start when the whole bubble cannot fit.
  const block = transcript && element.offsetHeight > transcript.clientHeight ? 'start' : 'nearest'
  element.scrollIntoView({ block, inline: 'nearest', behavior: 'instant' })
}

const copied = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(timer))

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.text)
    copied.value = true
    clearTimeout(timer)
    timer = setTimeout(() => (copied.value = false), 1500)
  } catch {
    // Clipboard access can be denied on an insecure page. The text stays selectable.
  }
}
</script>

<template>
  <section class="group/message relative min-w-0" :class="role === 'user' ? 'max-w-[85%] self-end' : 'mr-4'">
    <div v-if="role === 'user'" ref="bubble" class="bg-secondary rounded-2xl px-4 py-2.5">
      <div :id="textId" class="overflow-clip leading-normal" :style="{ maxBlockSize: previewHeight }">
        <p ref="body" class="wrap-anywhere whitespace-pre-wrap">{{ text }}</p>
      </div>
      <Button
        v-if="overflows"
        type="button"
        variant="ghost"
        size="sm"
        class="mt-1 -ml-2 text-secondary-foreground"
        :aria-expanded="expanded"
        :aria-controls="textId"
        @click="toggleExpanded"
      >
        <component :is="expanded ? ChevronUp : ChevronDown" aria-hidden="true" />
        {{ t(expanded ? 'message.collapse' : 'message.expand') }}
      </Button>
    </div>
    <MarkdownView v-else :source="text" />
    <ImageStrip v-if="images.length" :numbers="ordered" :thumb="role === 'user'" class="mt-2" :class="role === 'user' && 'justify-end'" />
    <div
      v-if="text"
      class="absolute top-full flex h-5 opacity-0 transition-opacity group-hover/message:opacity-100 group-focus-within/message:opacity-100 [@media(hover:none)]:static [@media(hover:none)]:mt-1 [@media(hover:none)]:h-auto [@media(hover:none)]:opacity-100"
      :class="role === 'user' ? 'right-0 justify-end' : 'left-0 -ml-2'"
    >
      <Button variant="ghost" size="sm" class="text-muted-foreground h-5 px-2 text-xs [@media(hover:none)]:h-7" @click="copy">
        <Check v-if="copied" class="size-3.5" />
        <Copy v-else class="size-3.5" />
        {{ copied ? t('common.copied') : t('common.copy') }}
      </Button>
    </div>
  </section>
</template>
