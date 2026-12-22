<script setup lang="ts">
import { computed, ref } from 'vue'
import { Badge } from '@/components/ui/badge'
import MarkdownView from '@/components/render/MarkdownView.vue'
import { t } from '@/i18n'
import type { ContentPart } from '@/protocol/types'
import AttachmentPreview from './AttachmentPreview.vue'
import AttachmentTile from './AttachmentTile.vue'

const props = defineProps<{ content: ContentPart[]; presentation?: 'text' | 'markdown' | 'code'; compact?: boolean }>()
const open = ref<string | null>(null)
const textRuns = computed(() => props.content
  .filter((part): part is Extract<ContentPart, { type: 'text' }> => part.type === 'text' && !!part.text)
  .map((part) => ({ text: part.text })))

const attachments = computed(() => props.content.flatMap((part, index) => {
  if (part.type === 'text') return []
  return [{
    id: `${part.kind}-${part.number}-${index}`,
    kind: part.kind,
    reference: part,
    name: t('attachment.number', { kind: t(`attachment.kind.${part.kind}`), number: part.number }),
  }]
}))
const gallery = attachments
</script>

<template>
  <div class="flex min-w-0 flex-col gap-2">
    <template v-for="(run, index) in textRuns" :key="index">
      <MarkdownView v-if="props.presentation === 'markdown'" :source="run.text" />
      <pre v-else-if="props.presentation === 'code'" class="bg-muted max-h-80 overflow-auto rounded-md p-2 font-mono text-xs wrap-anywhere whitespace-pre-wrap">{{ run.text }}</pre>
      <p v-else class="wrap-anywhere whitespace-pre-wrap">{{ run.text }}</p>
    </template>
    <div v-if="attachments.length" class="flex flex-wrap gap-2">
      <template v-for="item in attachments" :key="item.id">
        <Badge v-if="compact" variant="secondary">{{ item.name }}</Badge>
        <AttachmentTile v-else :item="item" @open="open = item.id" />
      </template>
    </div>
    <AttachmentPreview v-if="!compact && gallery.length" v-model="open" :items="gallery" />
  </div>
</template>
