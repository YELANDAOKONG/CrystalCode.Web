<script setup lang="ts">
import { ref, watch } from 'vue'
import { useIntersectionObserver } from '@vueuse/core'
import { Play } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { useAttachmentMedia } from '@/composables/attachment-media'
import { t } from '@/i18n'
import { resourceIcon, type PreviewAttachment } from '@/session/media'

const props = defineProps<{ item: PreviewAttachment; thumbnail?: string; draft?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ open: [] }>()
const target = ref<HTMLElement | null>(null)
const seen = ref(false)
const broken = ref(false)
useIntersectionObserver(target, (entries) => {
  if (entries.some((entry) => entry.isIntersecting)) seen.value = true
})
const { media } = useAttachmentMedia(() => seen.value && props.item.kind === 'image' && !props.thumbnail ? props.item : undefined)
watch([() => props.item.id, () => props.thumbnail, media], () => { broken.value = false })
</script>

<template>
  <div ref="target" class="min-w-0 max-w-full">
    <Button
      variant="outline"
      :disabled="disabled"
      class="bg-background h-auto max-w-full justify-start gap-2 overflow-hidden rounded-lg p-0 text-left"
      :title="item.name"
      :aria-label="t('attachment.open', { name: item.name })"
      @click="emit('open')"
    >
      <img
        v-if="item.kind === 'image' && !broken && (thumbnail || media.status === 'ready')"
        :src="thumbnail || (media.status === 'ready' ? media.url : undefined)"
        :alt="item.name"
        :class="draft ? 'size-14 object-cover' : 'h-[5.5rem] w-28 object-cover sm:h-24 sm:w-32'"
        draggable="false"
        @error="broken = true"
      />
      <div v-else class="flex min-h-14 min-w-0 items-center gap-2.5 px-2.5 py-1.5">
        <span class="bg-muted text-muted-foreground grid size-8 shrink-0 place-items-center rounded-md">
          <component :is="resourceIcon[item.kind]" aria-hidden="true" />
        </span>
        <span class="flex min-w-0 flex-col gap-0.5">
          <span class="max-w-36 truncate text-xs font-medium sm:max-w-48">{{ item.name }}</span>
          <span class="text-muted-foreground text-[0.6875rem]">{{ t(`attachment.kind.${item.kind}`) }}</span>
        </span>
        <Play v-if="item.kind === 'video' || item.kind === 'audio'" class="text-muted-foreground shrink-0" aria-hidden="true" />
      </div>
    </Button>
  </div>
</template>
