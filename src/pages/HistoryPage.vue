<template>
  <q-page padding>
    <div class="history-title">
      <h1>Training history</h1>
      <q-btn flat color="primary" icon-right="arrow_forward" to="/stats" label="Statistics" />
    </div>
    <section class="summary" aria-label="Filtered training totals">
      <div class="period">{{ monthFilter || 'All time' }} · {{ typeFilter === 'All' ? 'All activities' : typeFilter }}</div>
      <div class="metrics">
        <div><strong>{{ filtered.length }}</strong>Sessions</div>
        <div><strong>{{ formatDuration(totalTime) }}</strong>Training time</div>
        <div><strong>{{ activeDays }}</strong>Active days</div>
      </div>
    </section>
    <div class="filters">
      <q-input v-model="search" outlined dense clearable placeholder="Search moves, templates or routes"
        aria-label="Search training history" debounce="150">
        <template #prepend><q-icon name="search" /></template>
      </q-input>
      <q-select v-model="typeFilter" :options="['All', 'Strength', 'HIIT', 'Run']" label="Activity" dense outlined />
      <q-select v-model="monthFilter" :options="monthOptions" dense outlined clearable label="Month" />
    </div>

    <div v-if="!filtered.length" class="empty">
      <q-icon :name="all.length ? 'search_off' : 'fitness_center'" size="36px" />
      <h2>{{ all.length ? 'No matching sessions' : 'Your history starts here' }}</h2>
      <q-btn v-if="all.length" flat label="Clear filters" color="primary" @click="clearFilters" />
      <template v-else>
        <p>Complete a workout on Android and sync to see it here.</p>
        <q-btn to="/templates" label="Plan a workout" color="primary" />
      </template>
    </div>
    <q-list v-else bordered separator class="session-list">
      <q-expansion-item v-for="item in filtered.slice(0, limit)" :key="item.kind + item.started_at">
        <template #header>
          <q-item-section avatar :class="item.kind">
            <q-icon :name="item.kind === 'hiit' ? 'timer' : item.kind === 'run' ? 'directions_run' : 'fitness_center'" />
          </q-item-section>
          <q-item-section>
            <q-item-label>{{ headerFor(item) }}</q-item-label>
            <q-item-label caption>{{ formatDate(item.started_at) }} · {{ formatDuration(item.kind === 'run' ? item.duration_s : item.duration_seconds) }}</q-item-label>
          </q-item-section>
        </template>

        <q-card v-if="item.kind === 'strength'">
          <q-card-section>
            <q-list v-if="$q.screen.lt.sm" separator>
              <q-item v-for="(e, i) in item.entries" :key="i">
                <q-item-section>
                  <q-item-label>{{ e.move_name }} · Set {{ e.set_no }}</q-item-label>
                  <q-item-label caption>
                    <template v-if="e.is_skipped">Skipped</template>
                    <template v-else>
                      {{ e.duration_seconds ? e.duration_seconds + ' s' : e.reps + ' reps · ' + e.weight + ' kg' }}
                      <span v-if="e.side && e.side !== 'BOTH'"> · {{ e.side }}</span>
                    </template>
                  </q-item-label>
                </q-item-section>
                <q-item-section side>
                  <q-btn round flat icon="edit" aria-label="Edit set" @click="editEntry(item, i)" />
                </q-item-section>
              </q-item>
            </q-list>
            <q-markup-table v-else dense flat>
              <thead>
                <tr><th class="text-left">Move</th><th>Set</th><th>Reps</th><th>Weight</th><th>Side</th><th>Duration</th><th></th></tr>
              </thead>
              <tbody>
                <tr v-for="(e, i) in item.entries" :key="i" :class="{ 'text-grey': e.is_skipped }">
                  <td class="text-left">{{ e.move_name }}</td>
                  <td class="text-center">{{ e.set_no }}</td>
                  <td v-if="e.is_skipped" class="text-center" colspan="3">Skipped</td>
                  <template v-else>
                    <td class="text-center">{{ e.reps }}</td>
                    <td class="text-center">{{ e.weight }}</td>
                    <td class="text-center">{{ e.side }}</td>
                  </template>
                  <td class="text-center">{{ e.duration_seconds || '—' }}</td>
                  <td><q-btn flat dense icon="edit" aria-label="Edit set" size="sm" @click="editEntry(item, i)" /></td>
                </tr>
              </tbody>
            </q-markup-table>
            <div v-if="item.avg_heart_rate_bpm != null || item.max_heart_rate_bpm != null" class="text-caption q-mt-sm">
              <span v-if="item.avg_heart_rate_bpm != null">Avg HR: {{ item.avg_heart_rate_bpm }} bpm</span>
              <span v-if="item.avg_heart_rate_bpm != null && item.max_heart_rate_bpm != null"> · </span>
              <span v-if="item.max_heart_rate_bpm != null">Max HR: {{ item.max_heart_rate_bpm }} bpm</span>
            </div>
          </q-card-section>
        </q-card>

        <q-card v-else-if="item.kind === 'run'">
          <q-card-section>
            <div v-if="item.activity_type === 'treadmill'" class="text-caption q-mb-sm">
              {{ item.distance_m > 0 ? (item.distance_m / 1000).toFixed(2) + ' km' : '—' }} ·
              {{ formatDuration(item.duration_s) }}
              <span v-if="item.distance_m > 0"> · pace {{ formatPace(item.avg_pace_s_per_km) }}</span>
            </div>
            <div v-else class="text-caption q-mb-sm">
              {{ (item.distance_m / 1000).toFixed(2) }} km · {{ formatDuration(item.duration_s) }} ·
              pace {{ formatPace(item.avg_pace_s_per_km) }} · max {{ (item.max_speed_mps * 3.6).toFixed(1) }} km/h
              <span v-if="item.route_tag"> · {{ item.route_tag }}</span>
              <q-btn flat dense size="sm" icon="edit" aria-label="Edit route tag" class="q-ml-sm" @click="editRunTag(item)" />
            </div>
            <div v-if="item.avg_heart_rate_bpm != null || item.max_heart_rate_bpm != null" class="text-caption q-mb-sm">
              <q-btn
                flat
                dense
                size="sm"
                :label="runHeartRateVisible[item.started_at] ? 'Hide heart rate' : 'Show heart rate'"
                @click="runHeartRateVisible[item.started_at] = !runHeartRateVisible[item.started_at]"
              />
              <div v-if="runHeartRateVisible[item.started_at]" class="q-mt-xs">
                <div v-if="item.avg_heart_rate_bpm != null">Avg HR: {{ item.avg_heart_rate_bpm }} bpm</div>
                <div v-if="item.max_heart_rate_bpm != null">Max HR: {{ item.max_heart_rate_bpm }} bpm</div>
              </div>
            </div>
            <q-markup-table v-if="(item.splits || []).length" dense flat class="q-mb-sm" style="max-width: 260px">
              <thead>
                <tr><th class="text-left">km</th><th class="text-left">Time</th></tr>
              </thead>
              <tbody>
                <tr v-for="s in item.splits || []" :key="s.km">
                  <td>{{ s.km }}</td>
                  <td>{{ formatSplit(s.seconds) }}</td>
                </tr>
              </tbody>
            </q-markup-table>
            <RunMap v-if="(item.points || []).length >= 2" :points="item.points || []" />
          </q-card-section>
        </q-card>

        <q-card v-else>
          <q-card-section class="text-caption">
            {{ item.template_name }} — {{ item.round_count }} rounds,
            work {{ formatDuration(item.total_activity_seconds) }},
            rest {{ formatDuration(item.total_rest_seconds) }}
            <template v-if="item.avg_heart_rate_bpm != null || item.max_heart_rate_bpm != null">
              <br />
              <span v-if="item.avg_heart_rate_bpm != null">Avg HR: {{ item.avg_heart_rate_bpm }} bpm</span>
              <span v-if="item.avg_heart_rate_bpm != null && item.max_heart_rate_bpm != null"> · </span>
              <span v-if="item.max_heart_rate_bpm != null">Max HR: {{ item.max_heart_rate_bpm }} bpm</span>
            </template>
          </q-card-section>
        </q-card>
        <div class="text-right q-px-md q-pb-sm">
          <q-btn flat icon="delete_outline" label="Delete workout" color="negative" @click="confirmDelete(item)" />
        </div>
      </q-expansion-item>
    </q-list>
    <div v-if="filtered.length > limit" class="text-center q-my-md">
      <q-btn flat color="primary" label="Show more sessions" icon-right="expand_more" @click="limit += 30" />
    </div>

    <q-dialog v-model="runTagEditor.open">
      <q-card style="width: 320px">
        <q-card-section class="text-h6">Edit route tag</q-card-section>
        <q-card-section>
          <q-input v-model="runTagEditor.tag" label="Route tag (same tag = same route)" outlined dense />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Cancel" v-close-popup />
          <q-btn color="primary" label="Save" @click="saveRunTag" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-dialog v-model="entryEditor.open">
      <q-card style="width: 320px">
        <q-card-section class="text-h6">Edit set</q-card-section>
        <q-card-section class="q-gutter-sm">
          <q-input v-model.number="entryEditor.reps" type="number" label="Reps" outlined dense />
          <q-input v-model.number="entryEditor.weight" type="number" step="0.5" label="Weight (kg)" outlined dense />
          <q-input v-model.number="entryEditor.duration" type="number" label="Duration (s)" outlined dense />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Cancel" v-close-popup />
          <q-btn color="primary" label="Save" @click="saveEntry" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useDatasetStore } from '../stores/dataset'
import RunMap from '../components/RunMap.vue'
import type { HiitWorkout, RunWorkout, Workout } from '../types'

type HistoryItem =
  | (Workout & { kind: 'strength' })
  | (HiitWorkout & { kind: 'hiit' })
  | (RunWorkout & { kind: 'run' })

const dataset = useDatasetStore()
const $q = useQuasar()
const search = ref<string | null>('')
const limit = ref(30)
const typeFilter = ref('All')
const monthFilter = ref<string | null>(null)

const all = computed<HistoryItem[]>(() => {
  const strength = dataset.data.workouts.map((w) => ({ ...w, kind: 'strength' as const }))
  const hiit = dataset.data.hiit_workouts.map((w) => ({ ...w, kind: 'hiit' as const }))
  const runs = dataset.data.run_workouts.map((w) => ({ ...w, kind: 'run' as const }))
  return [...strength, ...hiit, ...runs].sort((a, b) => b.started_at - a.started_at)
})

const monthOptions = computed(() => {
  const seen = new Set<string>()
  for (const w of all.value) seen.add(monthLabel(w.started_at))
  return [...seen]
})

watch([search, typeFilter, monthFilter], () => { limit.value = 30 })

function clearFilters() {
  search.value = ''
  monthFilter.value = null
  typeFilter.value = 'All'
}

const query = computed(() => search.value?.trim().toLowerCase())
const filtered = computed(() =>
  all.value.filter((w) => {
    if (typeFilter.value === 'Strength' && w.kind !== 'strength') return false
    if (typeFilter.value === 'HIIT' && w.kind !== 'hiit') return false
    if (typeFilter.value === 'Run' && w.kind !== 'run') return false
    if (monthFilter.value && monthLabel(w.started_at) !== monthFilter.value) return false
    const term = query.value
    if (!term || headerFor(w).toLowerCase().includes(term)) return true
    if (w.kind === 'strength') return w.entries.some(e => e.move_name.toLowerCase().includes(term))
    if (w.kind === 'hiit') return w.phases?.some(p => p.move_name?.toLowerCase().includes(term))
    return false
  }),
)

const totalTime = computed(() => filtered.value.reduce((sum, item) =>
  sum + (item.kind === 'run' ? item.duration_s : item.duration_seconds), 0))
const activeDays = computed(() => new Set(filtered.value.map(item =>
  new Date(item.started_at).toDateString())).size)

function monthLabel(ms: number) {
  return new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'long' })
}
function formatDate(ms: number) {
  return new Date(ms).toLocaleString(undefined, {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}
function formatDuration(s: number) {
  if (!s) return '0 min'
  const m = Math.round(s / 60)
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`
}
function headerFor(item: HistoryItem) {
  if (item.kind === 'run') {
    const label =
      item.activity_type === 'walking' ? 'Walk' : item.activity_type === 'treadmill' ? 'Treadmill' : 'Run'
    if (item.activity_type === 'treadmill') {
      return item.distance_m > 0 ? `${label} — ${(item.distance_m / 1000).toFixed(2)} km` : label
    }
    const tag = item.route_tag ? ` · ${item.route_tag}` : ''
    return `${label} — ${(item.distance_m / 1000).toFixed(2)} km${tag}`
  }
  if (item.kind === 'hiit') return `HIIT — ${item.template_name}`
  const completed = item.entries.filter(e => !e.is_skipped)
  const moves = new Set(completed.map(e => e.move_name))
  return `Strength · ${moves.size} ${moves.size === 1 ? "move" : "moves"}, ${completed.length} ${completed.length === 1 ? "set" : "sets"}`
}

function confirmDelete(item: HistoryItem) {
  $q.dialog({
    title: 'Delete workout',
    message: 'Delete this workout everywhere (all devices, after their next sync)?',
    cancel: true,
    ok: { label: 'Delete workout', color: 'negative' },
  }).onOk(() => {
    if (item.kind === 'hiit') dataset.deleteHiitWorkout(item.started_at)
    else if (item.kind === 'run') dataset.deleteRunWorkout(item.started_at)
    else dataset.deleteWorkout(item.started_at)
  })
}

const runTagEditor = ref({ open: false, startedAt: 0, tag: '' })
const runHeartRateVisible = ref<Record<number, boolean>>({})

function editRunTag(item: RunWorkout) {
  runTagEditor.value = { open: true, startedAt: item.started_at, tag: item.route_tag || '' }
}

function saveRunTag() {
  dataset.updateRunWorkout(runTagEditor.value.startedAt, { route_tag: runTagEditor.value.tag.trim() })
}

function formatPace(secPerKm: number | null) {
  if (!secPerKm || !Number.isFinite(secPerKm)) return '–:––'
  const total = Math.round(secPerKm)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')} /km`
}

function formatSplit(seconds: number) {
  const s = Math.round(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const entryEditor = ref({ open: false, startedAt: 0, index: -1, reps: 0, weight: 0, duration: 0 })

function editEntry(item: Workout, index: number) {
  const e = item.entries[index]
  entryEditor.value = {
    open: true,
    startedAt: item.started_at,
    index,
    reps: e.reps,
    weight: e.weight,
    duration: e.duration_seconds || 0,
  }
}

function saveEntry() {
  const w = dataset.data.workouts.find((x) => x.started_at === entryEditor.value.startedAt)
  if (!w) return
  const entries = w.entries.map((e, i) =>
    i === entryEditor.value.index
      ? { ...e, reps: entryEditor.value.reps, weight: entryEditor.value.weight, duration_seconds: entryEditor.value.duration }
      : e,
  )
  dataset.updateWorkout(w.started_at, { entries })
}
</script>

<style scoped>
.history-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-bottom: 22px; }
.summary {
  background: linear-gradient(90deg, #211d54 0%, #3b3089 48%, transparent 76%),
    url(/ascent.webp) right 34% / 52% auto no-repeat, #362771;
  color: white;
  padding: clamp(24px, 3vw, 42px);
  border-radius: 22px;
}
.period { color: #e4dfff; font-size: 15px; font-weight: 720; }
.metrics { display: flex; gap: clamp(22px, 4vw, 76px); margin-top: 20px; font-size: 13px; color: #e4dfff; }
.metrics strong { display: block; font-size: clamp(24px, 2.55vw, 42px); letter-spacing: -.05em; color: white; font-weight: 800; }
.filters { margin: 28px 0 16px; display: grid; grid-template-columns: minmax(0, 1fr) 154px 196px; gap: 12px; }
.session-list :deep(.q-item) { min-height: 84px; padding-inline: 24px; }
.session-list :deep(.q-item__section--avatar .q-icon) { background: #edeaff; color: #5842da; border-radius: 14px; width: 44px; height: 44px; }
.session-list :deep(.run .q-icon) { background: #def6ed; color: #12715c; }
.session-list :deep(.hiit .q-icon) { background: #ffecdf; color: #bd4d14; }
.session-list :deep(.q-expansion-item--expanded) { background: #fdfdff; }
.session-list :deep(.q-item__label:not(.q-item__label--caption)) { font-size: 16px; font-weight: 770; overflow-wrap: anywhere; }
.session-list :deep(.q-item__label--caption) { margin-top: 7px; }
.session-list :deep(.q-expansion-item + .q-expansion-item) { border-color: var(--line); }
.session-list :deep(.q-card) { box-shadow: none; }
@media (max-width: 720px) {
  .filters { grid-template-columns: 2fr 3fr; gap: 8px; margin-top: 16px; }
  .filters > :first-child { grid-column: 1/-1; }
  .session-list :deep(.q-item) { padding-inline: 12px; }
  .session-list :deep(.q-item__section--side) { min-width: 0; padding-right: 10px; }
  .session-list :deep(.q-item__label--caption) { line-height: 1.5 !important; }
  .metrics { flex-wrap: wrap; gap: 16px; font-size: 12px; margin-top: 36px; }
  .metrics strong { font-size: 20px; }
  .summary { padding: 18px; background-image: linear-gradient(0deg,#211d54 0%, #211d54dd 38%, transparent 82%),
    linear-gradient(90deg,#211d54 29%, transparent 75%), url(/ascent.webp); background-size: cover,cover,72% auto; background-position: center,center,right 32%; }
  .history-title { margin-bottom: 14px; }
  .history-title .q-btn { padding: 4px; }
}
</style>
