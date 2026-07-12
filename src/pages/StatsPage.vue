<template>
  <q-page padding>
    <div class="row items-center q-gutter-sm q-mb-md">
      <div class="text-h6">Statistics</div>
      <q-space />
      <q-select v-model="range" :options="ranges" option-label="label" dense outlined style="width: 160px" />
    </div>

    <div class="row q-col-gutter-md">
      <div class="col-12 col-md-6">
        <q-card flat bordered>
          <q-card-section>
            <div class="text-subtitle2">Training volume per week (kg lifted)</div>
            <v-chart :option="volumeOption" autoresize style="height: 260px" />
          </q-card-section>
        </q-card>
      </div>

      <div class="col-12 col-md-6">
        <q-card flat bordered>
          <q-card-section>
            <div class="row items-center">
              <div class="text-subtitle2">Move progression (max weight per session)</div>
              <q-space />
              <q-select v-model="selectedMove" :options="moveOptions" dense outlined style="width: 180px" />
            </div>
            <v-chart :option="progressionOption" autoresize style="height: 240px" />
          </q-card-section>
        </q-card>
      </div>

      <div class="col-12 col-md-6">
        <q-card flat bordered>
          <q-card-section>
            <div class="text-subtitle2">Sessions per week</div>
            <v-chart :option="frequencyOption" autoresize style="height: 260px" />
          </q-card-section>
        </q-card>
      </div>

      <div class="col-12 col-md-3">
        <q-card flat bordered>
          <q-card-section>
            <div class="text-subtitle2">Set composition by group</div>
            <v-chart :option="compositionOption" autoresize style="height: 260px" />
          </q-card-section>
        </q-card>
      </div>

      <div class="col-12 col-md-3">
        <q-card flat bordered>
          <q-card-section>
            <div class="text-subtitle2">HIIT minutes per week</div>
            <v-chart :option="hiitOption" autoresize style="height: 260px" />
          </q-card-section>
        </q-card>
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import { useDatasetStore } from '../stores/dataset'
import {
  weeklyVolume,
  moveProgression,
  moveNamesInHistory,
  weeklyFrequency,
  groupComposition,
  hiitWorkRest,
} from '../charts'

use([CanvasRenderer, BarChart, LineChart, PieChart, GridComponent, TooltipComponent, LegendComponent])

const dataset = useDatasetStore()

// Validated categorical slots (dataviz palette, light mode).
const BLUE = '#2a78d6'
const AQUA = '#1baf7a'
const YELLOW = '#eda100'

const ranges = [
  { label: 'Last 30 days', days: 30 },
  { label: 'Last 90 days', days: 90 },
  { label: 'Last year', days: 365 },
  { label: 'All time', days: null },
]
const range = ref(ranges[1])
const sinceMs = computed(() => (range.value.days ? Date.now() - range.value.days * 86400000 : null))

const moveOptions = computed(() => moveNamesInHistory(dataset.data.workouts))
const selectedMove = ref(null)
watch(moveOptions, (opts) => {
  if (!selectedMove.value && opts.length) selectedMove.value = opts[0]
}, { immediate: true })

const axisStyle = {
  axisLine: { lineStyle: { color: '#9aa0a6' } },
  axisLabel: { color: '#5f6368' },
  splitLine: { lineStyle: { color: '#eceff1' } },
}

const volumeOption = computed(() => {
  const { labels, values } = weeklyVolume(dataset.data.workouts, sinceMs.value, Date.now())
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 60, right: 16, top: 16, bottom: 28 },
    xAxis: { type: 'category', data: labels, ...axisStyle },
    yAxis: { type: 'value', ...axisStyle },
    series: [{ type: 'line', data: values, color: BLUE, lineStyle: { width: 2 }, symbolSize: 8, areaStyle: { opacity: 0.08 } }],
  }
})

const progressionOption = computed(() => {
  const points = selectedMove.value ? moveProgression(dataset.data.workouts, selectedMove.value, sinceMs.value) : []
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 48, right: 16, top: 16, bottom: 28 },
    xAxis: { type: 'time', ...axisStyle },
    yAxis: { type: 'value', name: 'kg', ...axisStyle },
    series: [{ type: 'line', data: points, color: BLUE, lineStyle: { width: 2 }, symbolSize: 8 }],
  }
})

const frequencyOption = computed(() => {
  const { labels, strength, hiit } = weeklyFrequency(dataset.data.workouts, dataset.data.hiit_workouts, sinceMs.value, Date.now())
  return {
    tooltip: { trigger: 'axis' },
    legend: { bottom: 0 },
    grid: { left: 36, right: 16, top: 16, bottom: 52 },
    xAxis: { type: 'category', data: labels, ...axisStyle },
    yAxis: { type: 'value', minInterval: 1, ...axisStyle },
    series: [
      { name: 'Strength', type: 'bar', stack: 'total', data: strength, color: BLUE, itemStyle: { borderColor: '#fff', borderWidth: 1 } },
      { name: 'HIIT', type: 'bar', stack: 'total', data: hiit, color: AQUA, itemStyle: { borderColor: '#fff', borderWidth: 1 } },
    ],
  }
})

const compositionOption = computed(() => {
  const counts = groupComposition(dataset.data.workouts, dataset.data.moves, sinceMs.value)
  return {
    tooltip: { trigger: 'item' },
    series: [
      {
        type: 'pie',
        radius: ['45%', '70%'],
        // Contrast-relief rule: direct labels on every slice.
        label: { show: true, formatter: '{b}: {c}', color: '#3c4043' },
        itemStyle: { borderColor: '#fff', borderWidth: 2 },
        data: [
          { name: 'Legs', value: counts.LEGS, itemStyle: { color: BLUE } },
          { name: 'Push', value: counts.PUSH, itemStyle: { color: AQUA } },
          { name: 'Pull', value: counts.PULL, itemStyle: { color: YELLOW } },
        ],
      },
    ],
  }
})

const hiitOption = computed(() => {
  const { labels, work, rest } = hiitWorkRest(dataset.data.hiit_workouts, sinceMs.value, Date.now())
  return {
    tooltip: { trigger: 'axis' },
    legend: { bottom: 0 },
    grid: { left: 36, right: 16, top: 16, bottom: 52 },
    xAxis: { type: 'category', data: labels, ...axisStyle },
    yAxis: { type: 'value', name: 'min', ...axisStyle },
    series: [
      { name: 'Work', type: 'bar', stack: 'hiit', data: work, color: BLUE, itemStyle: { borderColor: '#fff', borderWidth: 1 } },
      { name: 'Rest', type: 'bar', stack: 'hiit', data: rest, color: YELLOW, itemStyle: { borderColor: '#fff', borderWidth: 1 } },
    ],
  }
})
</script>
