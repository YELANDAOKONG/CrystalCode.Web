<script setup lang="ts">
import { X } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { SheetClose } from '@/components/ui/sheet'
import { t } from '@/i18n'
</script>

<template>
  <SheetClose as-child>
    <Button variant="ghost" size="icon" class="size-9 shrink-0" :title="t('common.close')" :aria-label="t('common.close')">
      <X class="size-4" />
    </Button>
  </SheetClose>
</template>
