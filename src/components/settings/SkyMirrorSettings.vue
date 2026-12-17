<script setup lang="ts">
import { ref, watch } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { mirrorPreview } from '@/components/ambient/mirror-preview'
import { useAppearance } from '@/theme/appearance'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { t } from '@/i18n'
import { useSkyMirror } from '@/theme/themes/sky-mirror'
import SkySpinner from '@/components/ambient/SkySpinner.vue'
import ChoiceSelect from './ChoiceSelect.vue'
import RangeSetting from './RangeSetting.vue'
import SettingRow from './SettingRow.vue'
import SettingsGroup from './SettingsGroup.vue'

const {
  spatial, perspective, clock, minutes, period, cloudLight, lighting,
  artwork, artworkFirst, islands, evolve, randomWind, rain, intensity, sliders, seed, shuffle, setShuffle, setSeed, reroll,
  font, spinner, spinnerStyle, particles, shower, shape, placement, driftSettings, showerSettings,
} = useSkyMirror()

const timeParts = [
  { key: 'hour', id: 'sky-time', count: 24 },
  { key: 'minuteOfHour', id: 'sky-minute', count: 60 },
] as const

function setTimePart(part: 'hour' | 'minuteOfHour', value: number) {
  const current = minutes.current.value
  minutes.set(part === 'hour' ? value * 60 + current % 60 : Math.floor(current / 60) * 60 + value)
}

function preview(element: unknown) {
  mirrorPreview.value = element instanceof HTMLCanvasElement ? element : undefined
}
const { scene } = useAppearance()
const draft = ref(String(seed.value))
watch(seed, (value) => { draft.value = String(value) })

function commit() {
  if (/^\d{1,12}$/.test(draft.value)) setSeed(Number(draft.value))
  draft.value = String(seed.value)
}
</script>

<template>
  <SettingsGroup :title="t('settings.palette.skyMirror')" scope="browser">
    <SettingRow :label="t('settings.sakura.font')" :help="t('settings.sakura.font.help')" label-for="sky-font">
      <div class="flex sm:justify-end"><Switch id="sky-font" v-model="font" /></div>
    </SettingRow>
    <SettingRow :label="t('settings.sky.spinner')" :help="t('settings.sky.spinner.help')" label-for="sky-spinner">
      <div class="flex items-center gap-3 sm:justify-end">
        <SkySpinner v-if="spinner" :variant="spinnerStyle.current.value" class="size-5" />
        <Switch id="sky-spinner" v-model="spinner" />
      </div>
    </SettingRow>
    <SettingRow v-if="spinner" :label="t('settings.pride.spinnerStyle')" label-for="sky-spinner-style">
      <ChoiceSelect id="sky-spinner-style" :model-value="spinnerStyle.current.value" @change="spinnerStyle.set"
        :options="spinnerStyle.options.map(value => ({ value, label: t(`settings.sky.spinner.${value}`), help: '' }))" />
    </SettingRow>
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
          <div class="mt-2 flex max-w-72 flex-wrap items-center gap-2">
            <Input id="sky-seed" v-model="draft" class="min-w-0 flex-1 basis-36 font-mono" inputmode="numeric" maxlength="12" :readonly="shuffle" @blur="commit" @keydown.enter.prevent="commit" />
            <Button type="button" variant="outline" @click="reroll">{{ t('settings.sky.reroll') }}</Button>
          </div>
        </div>
      </div>
      <SettingRow :label="t('settings.sky.spatial')" :help="t('settings.sky.spatial.help')" label-for="sky-spatial">
        <div class="flex sm:justify-end"><Switch id="sky-spatial" v-model="spatial" /></div>
      </SettingRow>
      <div v-if="spatial" class="ml-3 divide-y border-l pl-3">
        <RangeSetting v-for="(slider, name) in perspective" :key="name" :label="t(`settings.sky.${name}`)"
          :min="slider.min" :max="slider.max" :default-value="slider.initial"
          :unit="name === 'eyeHeight' ? ' m' : name === 'fieldOfView' ? '°' : '%'"
          :model-value="slider.current.value" @update:model-value="slider.set" />
      </div>
      <RangeSetting v-for="(slider, name) in sliders" :key="name" :label="t(`settings.sky.${name}`)"
        :help="name === 'variation' ? t('settings.sky.variation.help') : undefined"
        :min="slider.min" :max="slider.max" :default-value="slider.initial" unit="%"
        :model-value="slider.current.value" @update:model-value="slider.set" />
      <SettingRow :label="t('settings.sky.randomWind')" :help="t('settings.sky.randomWind.help')" label-for="sky-random-wind">
        <div class="flex sm:justify-end"><Switch id="sky-random-wind" v-model="randomWind" /></div>
      </SettingRow>
      <SettingRow :label="t('settings.sky.evolve')" :help="t('settings.sky.evolve.help')" label-for="sky-evolve">
        <div class="flex sm:justify-end"><Switch id="sky-evolve" v-model="evolve" /></div>
      </SettingRow>
      <SettingRow :label="t('settings.sky.rain')" :help="t('settings.sky.rain.help')" label-for="sky-rain">
        <div class="flex sm:justify-end"><Switch id="sky-rain" v-model="rain" /></div>
      </SettingRow>
      <RangeSetting v-if="rain" :label="t('settings.sky.intensity')" :model-value="intensity.current.value"
        :min="intensity.min" :max="intensity.max" :default-value="intensity.initial" unit="%" @update:model-value="intensity.set" />
      <SettingRow :label="t('settings.sky.islands')" label-for="sky-islands">
        <div class="flex sm:justify-end"><Switch id="sky-islands" v-model="islands" /></div>
      </SettingRow>
      <SettingRow :label="t('settings.sky.clock')" :help="t('settings.sky.clock.help')" label-for="sky-clock">
        <ChoiceSelect id="sky-clock" :model-value="clock.current.value" @change="clock.set"
          :options="clock.options.map(value => ({ value, label: t(`settings.sky.clock.${value}`), help: '' }))" />
      </SettingRow>
      <SettingRow v-if="clock.current.value === 'fixed' || clock.current.value === 'cycle'"
        :label="t('settings.sky.time')" label-for="sky-time">
        <div class="flex items-center gap-2 tabular-nums">
          <template v-for="part in timeParts" :key="part.key">
            <span v-if="part.key === 'minuteOfHour'" aria-hidden="true">:</span>
            <Select :model-value="String(part.key === 'hour' ? Math.floor(minutes.current.value / 60) : minutes.current.value % 60)"
              @update:model-value="value => setTimePart(part.key, Number(value))">
              <SelectTrigger :id="part.id" class="flex-1"
                :aria-label="t(`settings.sky.${part.key}`)">
                <SelectValue />
              </SelectTrigger>
              <SelectContent class="max-h-[min(16rem,var(--reka-select-content-available-height))] min-w-24 tabular-nums">
                <SelectItem v-for="n in part.count" :key="n" :value="String(n - 1)">
                  {{ String(n - 1).padStart(2, '0') }}
                </SelectItem>
              </SelectContent>
            </Select>
          </template>
        </div>
      </SettingRow>
      <RangeSetting v-if="clock.current.value === 'cycle'" :label="t('settings.sky.period')"
        :min="period.min" :max="period.max" :default-value="period.initial" :unit="t('settings.sky.minute')"
        :model-value="period.current.value" @update:model-value="period.set" />
      <SettingRow v-if="evolve || clock.current.value === 'cycle'" :label="t('settings.sky.cloudLight')"
        :help="t(`settings.sky.cloudLight.${cloudLight.current.value}.help`)" label-for="sky-cloud-light">
        <ChoiceSelect id="sky-cloud-light" :model-value="cloudLight.current.value" @change="cloudLight.set"
          :options="cloudLight.options.map(value => ({ value, label: t(`settings.sky.cloudLight.${value}`), help: '' }))" />
      </SettingRow>
      <Collapsible class="pt-3">
        <CollapsibleTrigger class="group bg-primary/5 hover:bg-primary/10 focus-visible:ring-ring/50 flex w-full cursor-pointer items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium outline-none focus-visible:ring-3">
          {{ t('settings.sky.lighting') }}
          <ChevronDown aria-hidden="true" class="text-muted-foreground size-4 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
        </CollapsibleTrigger>
        <CollapsibleContent class="ml-3 divide-y border-l pl-3">
          <RangeSetting v-for="(slider, name) in lighting" :key="name" :label="t(`settings.sky.${name}`)"
            :min="slider.min" :max="slider.max" :default-value="slider.initial" unit="%"
            :model-value="slider.current.value" @update:model-value="slider.set" />
        </CollapsibleContent>
      </Collapsible>
    </template>
  </SettingsGroup>
  <SettingsGroup class="mt-7" :title="t('settings.sky.effects')" scope="browser">
    <SettingRow :label="t('settings.sky.particles')" label-for="sky-particles">
      <div class="flex sm:justify-end"><Switch id="sky-particles" v-model="particles" /></div>
    </SettingRow>
    <SettingRow :label="t('settings.pride.shower')" label-for="sky-shower">
      <div class="flex sm:justify-end"><Switch id="sky-shower" v-model="shower" /></div>
    </SettingRow>
    <SettingRow v-if="particles || shower" :label="t('settings.pride.shape')" label-for="sky-shape">
      <ChoiceSelect id="sky-shape" :model-value="shape.current.value" @change="shape.set"
        :options="shape.options.map(value => ({ value, label: t(`settings.sky.shape.${value}`), help: '' }))" />
    </SettingRow>
    <template v-if="particles">
      <SettingRow :label="t('settings.pride.placement')" label-for="sky-placement">
        <ChoiceSelect id="sky-placement" :model-value="placement.current.value" @change="placement.set"
          :options="placement.options.map(value => ({ value, label: t(`settings.sakura.placement.${value}`), help: t(`settings.sakura.placement.${value}.help`) }))" />
      </SettingRow>
      <RangeSetting v-for="(slider, name) in driftSettings" :key="name" :label="t(`settings.pride.${name}`)"
        :min="slider.min" :max="slider.max" :default-value="slider.initial" :unit="name === 'count' ? '' : '%'"
        :model-value="slider.current.value" @update:model-value="slider.set" />
    </template>
    <template v-if="shower">
      <RangeSetting v-for="(slider, name) in showerSettings" :key="name" :label="t(`settings.pride.${name}`)"
        :min="slider.min" :max="slider.max" :default-value="slider.initial" :unit="name === 'showerCount' ? '' : '%'"
        :model-value="slider.current.value" @update:model-value="slider.set" />
    </template>
  </SettingsGroup>
</template>
