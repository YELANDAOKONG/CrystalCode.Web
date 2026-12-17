<script setup lang="ts">
import { ref, watch } from 'vue'
import { mirrorPreview } from '@/components/ambient/mirror-preview'
import { useAppearance } from '@/theme/appearance'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { t } from '@/i18n'
import { useSkyMirror } from '@/theme/themes/sky-mirror'
import RangeSetting from './RangeSetting.vue'
import SettingRow from './SettingRow.vue'
import SettingsGroup from './SettingsGroup.vue'

const { artwork, artworkFirst, islands, sliders, seed, shuffle, setShuffle, setSeed, reroll } = useSkyMirror()
function preview(element: unknown) {
  mirrorPreview.value = element instanceof HTMLCanvasElement ? element : undefined
}
const { scene } = useAppearance()
const draft = ref(String(seed.value))
watch(seed, (value) => { draft.value = String(value) })

function commit() {
  if (/^[1-9]\d{5}$/.test(draft.value)) setSeed(Number(draft.value))
  draft.value = String(seed.value)
}
</script>

<template>
  <SettingsGroup :title="t('settings.palette.skyMirror')" scope="browser">
    <SettingRow :label="t('settings.artwork')" :help="t('settings.sky.artwork.help')" label-for="sky-art">
      <div class="flex sm:justify-end"><Switch id="sky-art" v-model="artwork" /></div>
    </SettingRow>
    <SettingRow :label="t('settings.artworkFirst')" :help="t('settings.artworkFirst.help')" label-for="sky-first">
      <div class="flex sm:justify-end"><Switch id="sky-first" v-model="artworkFirst" :disabled="!artwork" /></div>
    </SettingRow>
    <template v-if="artwork">
      <SettingRow :label="t('settings.sky.shuffle')" :help="t('settings.sky.shuffle.help')" label-for="sky-shuffle">
        <div class="flex sm:justify-end"><Switch id="sky-shuffle" :model-value="shuffle" @update:model-value="setShuffle" /></div>
      </SettingRow>
      <div class="bg-background sticky top-0 z-10 flex items-center gap-4 py-3">
        <canvas v-if="scene === 'mirror'" :ref="preview" aria-hidden="true"
          class="max-h-[min(10rem,23dvh)] max-w-[40%] rounded-md" />
        <div class="min-w-0 flex-1">
          <label for="sky-seed" class="text-sm font-medium">{{ t('settings.sky.seed') }}</label>
          <p class="text-muted-foreground mt-0.5 text-xs leading-snug">{{ t('settings.sky.seed.help') }}</p>
          <div class="mt-2 flex max-w-56 items-center gap-2">
            <Input id="sky-seed" v-model="draft" class="min-w-0 font-mono" inputmode="numeric" maxlength="6" :readonly="shuffle" @blur="commit" @keydown.enter.prevent="commit" />
            <Button type="button" variant="outline" @click="reroll">{{ t('settings.sky.reroll') }}</Button>
          </div>
        </div>
      </div>
      <RangeSetting v-for="(slider, name) in sliders" :key="name" :label="t(`settings.sky.${name}`)"
        :help="name === 'variation' ? t('settings.sky.variation.help') : undefined"
        :min="slider.min" :max="slider.max" :default-value="slider.initial" unit="%"
        :model-value="slider.current.value" @update:model-value="slider.set" />
      <SettingRow :label="t('settings.sky.islands')" label-for="sky-islands">
        <div class="flex sm:justify-end"><Switch id="sky-islands" v-model="islands" /></div>
      </SettingRow>
    </template>
  </SettingsGroup>
</template>
