<script setup lang="ts">
import { Switch } from '@/components/ui/switch'
import { t } from '@/i18n'
import { productMarks } from '@/theme/themes/product-marks'
import SettingRow from './SettingRow.vue'
import SettingsGroup from './SettingsGroup.vue'

defineProps<{ theme: keyof typeof productMarks }>()

const labels = {
  'frontier-intelligence': ['settings.palette.frontierIntelligence', 'settings.frontier.mark', 'settings.frontier.mark.help'],
  'open-intelligence': ['settings.palette.openIntelligence', 'settings.openIntelligence.mark', 'settings.openIntelligence.mark.help'],
  'twin-stars': ['settings.palette.twinStars', 'settings.twinStars.mark', 'settings.twinStars.mark.help'],
} as const
</script>

<template>
  <SettingsGroup :title="t(labels[theme][0])" scope="browser">
    <SettingRow :label="t(labels[theme][1])" :help="t(labels[theme][2])" label-for="set-product-mark">
      <div class="flex items-center sm:justify-end">
        <Switch id="set-product-mark" :model-value="productMarks[theme].current.value" @update:model-value="productMarks[theme].set($event === true)" />
      </div>
    </SettingRow>
  </SettingsGroup>
</template>
