<script setup lang="ts">
import { Switch } from '@/components/ui/switch'
import { t } from '@/i18n'
import { useBoundlessDark } from '@/theme/themes/boundlessDark'
import SettingRow from './SettingRow.vue'
import SettingsGroup from './SettingsGroup.vue'

const boundlessDark = useBoundlessDark()
</script>

<template>
  <SettingsGroup :title="t('settings.palette.boundlessDark')" scope="browser">
    <SettingRow :label="t('settings.boundlessDark.slogan')" :help="t('settings.boundlessDark.slogan.help')" label-for="set-boundless-dark-slogan">
      <div class="flex items-center sm:justify-end">
        <Switch id="set-boundless-dark-slogan" :model-value="boundlessDark.slogan.current.value" @update:model-value="(value) => boundlessDark.slogan.set(value === true)" />
      </div>
    </SettingRow>
    <SettingRow :label="t('settings.boundlessDark.mark')" :help="t('settings.boundlessDark.mark.help')" label-for="set-boundless-dark-mark">
      <div class="flex items-center sm:justify-end">
        <Switch id="set-boundless-dark-mark" :model-value="boundlessDark.mark.current.value" @update:model-value="(value) => boundlessDark.mark.set(value === true)" />
      </div>
    </SettingRow>
  </SettingsGroup>
</template>
