<script setup lang="ts">
import { Switch } from '@/components/ui/switch'
import { t } from '@/i18n'
import { useDeepSea } from '@/theme/themes/deepSea'
import SettingRow from './SettingRow.vue'
import SettingsGroup from './SettingsGroup.vue'

const deepSea = useDeepSea()
</script>

<template>
  <SettingsGroup :title="t('settings.palette.deepSeaThought')" scope="browser">
    <SettingRow :label="t('settings.deepSea.slogan')" :help="t('settings.deepSea.slogan.help')" label-for="set-deep-sea-slogan">
      <div class="flex items-center sm:justify-end">
        <Switch id="set-deep-sea-slogan" :model-value="deepSea.slogan.current.value" @update:model-value="(value) => deepSea.slogan.set(value === true)" />
      </div>
    </SettingRow>
    <SettingRow :label="t('settings.deepSea.mark')" :help="t('settings.deepSea.mark.help')" label-for="set-deep-sea-mark">
      <div class="flex items-center sm:justify-end">
        <Switch id="set-deep-sea-mark" :model-value="deepSea.mark.current.value" @update:model-value="(value) => deepSea.mark.set(value === true)" />
      </div>
    </SettingRow>
  </SettingsGroup>
</template>
