<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { t } from '@/i18n'
import CatalogTasks from './CatalogTasks.vue'

const open = defineModel<boolean>('open', { required: true })
const wide = useMediaQuery('(min-width: 768px)')
</script>

<template>
  <component :is="wide ? Dialog : Sheet" v-model:open="open">
    <component
      :is="wide ? DialogContent : SheetContent"
      v-bind="wide ? {} : { side: 'bottom' }"
      :class="wide ? 'flex h-[min(88dvh,44rem)] flex-col gap-4 sm:max-w-4xl' : 'flex h-dvh max-h-dvh flex-col gap-0 rounded-none p-0'"
    >
      <component :is="wide ? DialogHeader : SheetHeader" :class="wide ? 'text-left' : 'border-b px-4 py-3 text-left'">
        <component :is="wide ? DialogTitle : SheetTitle">{{ t('tasks.title') }}</component>
        <component :is="wide ? DialogDescription : SheetDescription" :class="wide ? '' : 'sr-only'">
          {{ t('tasks.description') }}
        </component>
      </component>
      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] [scrollbar-gutter:stable]">
        <CatalogTasks :split="wide" />
      </div>
    </component>
  </component>
</template>
