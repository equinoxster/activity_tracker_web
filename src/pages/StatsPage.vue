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
            <div class="row items-center q-mb-sm">
              <div class="text-subtitle2">Body weight</div>
              <q-space />
              <q-btn-toggle
                v-model="unit" dense unelevated toggle-color="primary"
                :options="[{ label: 'kg', value: 'kg' }, { label: 'lb', value: 'lb' }]"
              />
            </div>
            <div class="row q-gutter-sm items-center q-mb-sm">
              <q-input v-model="weightInput" dense outlined :label="`Weight (${unit})`" style="width: 130px"
                @keyup.enter="addWeight" />
              <q-input v-model="weightDate" dense outlined type="date" style="width: 160px" />
              <q-btn color="primary" label="Save" @click="addWeight" />
            </div>
            <v-chart v-if="weightPairs.length >= 2" :option="bodyWeightOption" autoresize style="height: 220px" />
            <q-expansion-item v-if="weightHistory.length" dense :label="`History (${weightHistory.length})`">
              <q-list dense>
                <q-item v-for="entry in weightHistory" :key="entry.date">
                  <q-item-section>{{ entry.date }}</q-item-section>
                  <q-item-section>{{ formatWeight(entry.grams, useKg) }}</q-item-section>
                  <q-item-section side>
                    <q-btn flat dense round icon="delete" @click="removeWeight(entry)" />
                  </q-item-section>
                </q-item>
              </q-list>
            </q-expansion-item>
          </q-card-section>
        </q-card>
      </div>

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

      <div class="col-12 col-md-6">
        <q-card flat bordered>
          <q-card-section>
            <div class="text-subtitle2">Run distance per week (km)</div>
            <v-chart :option="runDistanceOption" autoresize style="height: 260px" />
          </q-card-section>
        </q-card>
      </div>

      <div class="col-12 col-md-6">
        <q-card flat bordered>
          <q-card-section>
            <div class="row items-center q-mb-sm">
              <div class="text-subtitle2">Route progression</div>
              <q-space />
              <q-select
                v-model="selectedRoute" :options="routeOptions" dense outlined clearable
                label="Route" style="width: 180px"
              />
            </div>
            <template v-if="attempts.length">
              <div class="text-caption q-mb-sm">
                {{ attempts.length }} attempts ·
                best {{ formatRunTime(bestAttempt.duration_s) }}
                ({{ new Date(bestAttempt.started_at).toLocaleDateString() }})
              </div>
              <v-chart v-if="attempts.length >= 2" :option="routeOption" autoresize style="height: 200px" />
              <q-markup-table dense flat>
                <thead>
                  <tr><th class="text-left">Date</th><th class="text-left">Time</th><th class="text-left">Pace</th></tr>
                </thead>
                <tbody>
                  <tr v-for="a in [...attempts].reverse()" :key="a.started_at"
                      :class="a.started_at === bestAttempt.started_at ? 'text-positive' : ''">
                    <td>{{ new Date(a.started_at).toLocaleDateString() }}</td>
                    <td>{{ formatRunTime(a.duration_s) }}</td>
                    <td>{{ formatRunPace(a.avg_pace_s_per_km) }}</td>
                  </tr>
                </tbody>
              </q-markup-table>
            </template>
            <div v-else class="text-caption text-grey">Tag runs with a route name to compare attempts.</div>
          </q-card-section>
        </q-card>
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import { useDatasetStore } from '../stores/dataset'
import { WEIGHT_UNIT_KEY } from '../api'
import { gramsToKg, gramsToLb, parseToGrams, formatWeight } from '../weight'
import {
  weeklyVolume,
  moveProgression,
  moveNamesInHistory,
  weeklyFrequency,
  groupComposition,
  hiitWorkRest,
  bodyWeightSeries,
  weeklyRunDistance,
  routeAttempts,
  routeTags,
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

// ── body weight ──
const $q = useQuasar()
const unit = ref(localStorage.getItem(WEIGHT_UNIT_KEY) === 'lb' ? 'lb' : 'kg')
watch(unit, (u) => localStorage.setItem(WEIGHT_UNIT_KEY, u))
const useKg = computed(() => unit.value === 'kg')

const weightInput = ref('')
const weightDate = ref(new Date().toISOString().slice(0, 10))

function addWeight() {
  const grams = parseToGrams(weightInput.value, useKg.value)
  if (!grams || !weightDate.value) return
  dataset.upsertBodyWeight(weightDate.value, grams)
  weightInput.value = ''
}

function removeWeight(entry) {
  $q.dialog({
    title: 'Delete entry?',
    message: `Remove the weight logged on ${entry.date}?`,
    cancel: true,
  }).onOk(() => dataset.deleteBodyWeight(entry.date))
}

const weightPairs = computed(() => bodyWeightSeries(dataset.data.body_weights, sinceMs.value))
const weightHistory = computed(() =>
  [...dataset.data.body_weights].sort((a, b) => (a.date < b.date ? 1 : -1)))

const bodyWeightOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  grid: { left: 60, right: 16, top: 16, bottom: 28 },
  xAxis: { type: 'time', ...axisStyle },
  yAxis: { type: 'value', scale: true, ...axisStyle },
  series: [{
    type: 'line',
    data: weightPairs.value.map(([t, g]) => [t, +(useKg.value ? gramsToKg(g) : gramsToLb(g)).toFixed(1)]),
    color: AQUA,
    lineStyle: { width: 2 },
    symbolSize: 8,
  }],
}))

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

const runDistanceOption = computed(() => {
  const { labels, values } = weeklyRunDistance(dataset.data.run_workouts, sinceMs.value, Date.now())
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 48, right: 16, top: 16, bottom: 28 },
    xAxis: { type: 'category', data: labels, ...axisStyle },
    yAxis: { type: 'value', ...axisStyle },
    series: [{ type: 'line', data: values, color: YELLOW, lineStyle: { width: 2 }, symbolSize: 8, areaStyle: { opacity: 0.08 } }],
  }
})

const routeOptions = computed(() => routeTags(dataset.data.run_workouts))
const selectedRoute = ref(null)
watch(routeOptions, (opts) => {
  if (!selectedRoute.value && opts.length) selectedRoute.value = opts[0]
}, { immediate: true })

const attempts = computed(() =>
  selectedRoute.value ? routeAttempts(dataset.data.run_workouts, selectedRoute.value) : [])
const bestAttempt = computed(() =>
  attempts.value.length ? attempts.value.reduce((a, b) => (b.duration_s < a.duration_s ? b : a)) : null)

const routeOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  grid: { left: 48, right: 16, top: 16, bottom: 28 },
  xAxis: { type: 'time', ...axisStyle },
  yAxis: { type: 'value', name: 'min', scale: true, ...axisStyle },
  series: [{
    type: 'line',
    data: attempts.value.map((a) => [a.started_at, +(a.duration_s / 60).toFixed(1)]),
    color: BLUE,
    lineStyle: { width: 2 },
    symbolSize: 8,
  }],
}))

function formatRunTime(seconds) {
  const s = Math.round(seconds)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
}

function formatRunPace(secPerKm) {
  if (!secPerKm || !Number.isFinite(secPerKm)) return '–:––'
  const total = Math.round(secPerKm)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')} /km`
}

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
