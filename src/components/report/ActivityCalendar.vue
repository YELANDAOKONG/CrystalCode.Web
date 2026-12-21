<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { t } from '@/i18n'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const props = defineProps<{ counts: Map<string, number>; metric: string; days: number; title?: string }>()
const selected = ref('')
const dayMs = 86400000
const years = computed(() => [...new Set([...props.counts.keys()].map(day => day.slice(0, 4)))].sort().reverse())
const year = ref(years.value[0])
const calendar = computed(() => {
  const today = Math.floor(Date.now() / dayMs) * dayMs
  const end = props.days ? today : Date.parse(`${year.value}-12-31`)
  const start = props.days ? end - props.days * dayMs : Date.parse(`${year.value}-01-01`)
  const weekly = end - start > 45 * dayMs
  const peak = [...props.counts.values()].reduce((a, b) => Math.max(a, b), 1)
  const cells = []
  for (let time = start; time <= end; time += dayMs) {
    const day = new Date(time).toISOString().slice(0, 10)
    const count = props.counts.get(day)
    const ratio = count === undefined ? 0 : count / peak
    cells.push({ day, count, ratio })
  }
  const offset = (new Date(start).getUTCDay() + 6) % 7
  return { cells, weekly, offset, columns: weekly ? Math.ceil((cells.length + offset) / 7) : cells.length }
})
watch(calendar, ({ cells }) => {
  selected.value = cells.filter(cell => cell.count !== undefined).at(-1)?.day ?? ''
}, { immediate: true })
const label = (day: string) => `${day} · ${props.metric}: ${props.counts.get(day)?.toLocaleString() ?? t('stats.unknown')}`
</script>

<template>
  <figure class="grid min-w-0 gap-2 rounded-lg border p-3">
    <figcaption class="flex flex-wrap items-center justify-between gap-2 text-xs">
      <div class="flex items-center gap-2">
        <span class="text-muted-foreground">{{ title ?? t('analytics.heat') }} · UTC<template v-if="!days && years.length === 1"> · {{ year }}</template></span>
        <Select v-if="!days && years.length > 1" v-model="year">
          <SelectTrigger size="sm" :aria-label="t('analytics.range')"><SelectValue /></SelectTrigger>
          <SelectContent><SelectGroup>
            <SelectItem v-for="y in years" :key="y" :value="y">{{ y }}</SelectItem>
          </SelectGroup></SelectContent>
        </Select>
      </div>
      <output v-if="selected" class="font-mono">{{ label(selected) }}</output>
    </figcaption>
    <div class="min-w-0 p-1">
      <div class="grid grid-flow-col gap-0.5 sm:gap-1" :class="calendar.weekly ? 'grid-rows-7' : 'h-28 items-end'"
        :style="{ gridTemplateColumns: `repeat(${calendar.columns}, minmax(0, 1fr))` }">
        <template v-if="calendar.weekly"><span v-for="n in calendar.offset" :key="n" /></template>
        <button v-for="cell in calendar.cells" :key="cell.day" type="button" :aria-label="label(cell.day)"
          :aria-pressed="selected === cell.day"
          class="bg-muted flex items-end rounded-xs focus-visible:ring-2 aria-pressed:ring-1 aria-pressed:ring-foreground"
          :class="calendar.weekly ? 'h-3' : 'h-full'" @focus="selected = cell.day" @mouseenter="selected = cell.day" @click="selected = cell.day">
          <span v-if="cell.count !== undefined" class="bg-primary w-full rounded-xs" :style="{ height: calendar.weekly ? '100%' : `${Math.max(3, cell.ratio * 100)}%`, opacity: calendar.weekly ? 0.25 + 0.75 * Math.sqrt(cell.ratio) : 0.85 }" />
        </button>
      </div>
    </div>
    <div class="text-muted-foreground flex justify-between font-mono text-xs"><span>{{ calendar.cells[0]?.day }}</span><span>{{ calendar.cells.at(-1)?.day }}</span></div>
    <slot :day="selected" />
  </figure>
</template>
