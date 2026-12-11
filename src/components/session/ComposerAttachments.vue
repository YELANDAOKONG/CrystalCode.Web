<script setup lang="ts">
import { computed, ref } from 'vue'
import { RotateCw, X } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { t } from '@/i18n'
import type { DraftAttachment } from '@/session/attachment'
import type { PreviewAttachment } from '@/session/media'
import AttachmentPreview from './AttachmentPreview.vue'
import AttachmentTile from './AttachmentTile.vue'

const props = defineProps<{ items: DraftAttachment[]; disabled: boolean }>()
const emit = defineEmits<{ remove: [id: number]; retry: [id: number] }>()
const open = ref<string | null>(null)

function preview(item: DraftAttachment): PreviewAttachment {
  return { id: String(item.id), kind: item.kind, name: item.name, file: item.file, reference: item.reference }
}
const gallery = computed(() => props.items.filter((item) => item.status === 'ready').map(preview))
</script>

<template>
  <ul v-if="items.length" class="flex max-h-32 flex-wrap gap-2 overflow-y-auto px-3 pt-2 pb-1 sm:max-h-44" :aria-label="t('composer.attach.list')">
    <li v-for="item in items" :key="item.id" class="bg-background flex min-w-0 max-w-full items-center rounded-lg border p-0.5">
      <AttachmentTile
        :item="preview(item)" :thumbnail="item.preview" :disabled="item.status !== 'ready'"
        draft @open="open = String(item.id)"
      />
      <div v-if="item.status === 'uploading'" class="px-1" role="status">
        <Spinner class="size-4 motion-reduce:animate-none" />
        <span class="sr-only">{{ t('composer.attach.uploading', { name: item.name }) }}</span>
      </div>
      <Badge
        v-else-if="item.status === 'failed'" variant="destructive" class="mx-1 shrink-0"
        :title="t('composer.attach.failed')" role="status"
      >{{ t('attachment.unavailableShort') }}</Badge>
      <Button
        v-if="item.status === 'failed' && item.file"
        type="button" variant="ghost" size="icon" class="text-destructive shrink-0"
        :disabled="disabled" :aria-label="t('composer.attach.retryNamed', { name: item.name })"
        @click="emit('retry', item.id)"
      >
        <RotateCw />
      </Button>
      <Button
        type="button" variant="ghost" size="icon" class="text-muted-foreground shrink-0"
        :disabled="disabled" :aria-label="t('composer.attach.removeNamed', { name: item.name })"
        @click="emit('remove', item.id)"
      >
        <X />
      </Button>
    </li>
  </ul>
  <AttachmentPreview v-model="open" :items="gallery" />
</template>
