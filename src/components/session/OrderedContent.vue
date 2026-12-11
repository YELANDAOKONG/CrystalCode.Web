<script setup lang="ts">
import { computed, ref } from 'vue'
import { Badge } from '@/components/ui/badge'
import MarkdownView from '@/components/render/MarkdownView.vue'
import { t } from '@/i18n'
import type { ContentPart } from '@/protocol/types'
import type { PreviewAttachment } from '@/session/media'
import AttachmentPreview from './AttachmentPreview.vue'
import AttachmentTile from './AttachmentTile.vue'

const props = defineProps<{ content: ContentPart[]; presentation?: 'text' | 'markdown' | 'code'; compact?: boolean }>()
const open = ref<string | null>(null)
type Run = { text: string } | { attachments: PreviewAttachment[] }

const runs = computed(() => {
  const result: Run[] = []
  for (const [index, part] of props.content.entries()) {
    const previous = result.at(-1)
    if (part.type === 'text') {
      if (previous && 'text' in previous) previous.text += part.text
      else if (part.text) result.push({ text: part.text })
      continue
    }

    const item = {
      id: `${part.kind}-${part.number}-${index}`, kind: part.kind, reference: part,
      name: t('attachment.number', { kind: t(`attachment.kind.${part.kind}`), number: part.number }),
    }
    if (previous && 'attachments' in previous) previous.attachments.push(item)
    else result.push({ attachments: [item] })
  }
  return result
})
const gallery = computed(() => runs.value.flatMap((run) => 'attachments' in run ? run.attachments : []))
</script>

<template>
  <div class="flex min-w-0 flex-col gap-2">
    <template v-for="(run, index) in runs" :key="index">
      <div v-if="'attachments' in run" class="flex flex-wrap gap-2">
        <template v-for="item in run.attachments" :key="item.id">
          <Badge v-if="compact" variant="secondary">{{ item.name }}</Badge>
          <AttachmentTile v-else :item="item" @open="open = item.id" />
        </template>
      </div>
      <MarkdownView v-else-if="props.presentation === 'markdown'" :source="run.text" />
      <pre v-else-if="props.presentation === 'code'" class="bg-muted max-h-80 overflow-auto rounded-md p-2 font-mono text-xs wrap-anywhere whitespace-pre-wrap">{{ run.text }}</pre>
      <p v-else class="wrap-anywhere whitespace-pre-wrap">{{ run.text }}</p>
    </template>
    <AttachmentPreview v-if="!compact && gallery.length" v-model="open" :items="gallery" />
  </div>
</template>
