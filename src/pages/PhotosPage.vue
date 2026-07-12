<template>
  <q-page padding>
    <div class="row items-center q-gutter-sm q-mb-md">
      <div class="text-h6">Progress photos</div>
      <q-space />
      <q-input v-model="photoDate" dense outlined type="date" style="width: 160px" />
      <q-btn color="primary" icon="upload" label="Upload photo" @click="fileInput!.click()" />
      <input
        ref="fileInput" type="file" accept="image/*" style="display: none"
        @change="onFilePicked"
      />
    </div>

    <q-banner v-if="photos.error" dense class="bg-red-1 text-red-9 q-mb-md">{{ photos.error }}</q-banner>
    <q-inner-loading :showing="photos.loading" />

    <div v-if="!photos.loading && !photos.items.length" class="text-grey q-mt-lg">
      No progression photos yet. Upload one to start your timeline.
    </div>

    <div v-for="group in groups" :key="group.label" class="q-mb-md">
      <div class="text-subtitle2 q-mb-sm">{{ group.label }}</div>
      <div class="row q-gutter-sm">
        <PhotoThumb
          v-for="p in group.items" :key="p.id" :photo="p"
          @open="openPhoto(p)"
        />
      </div>
    </div>

    <q-dialog v-model="viewer.open">
      <q-card style="max-width: 90vw">
        <q-card-section class="q-pa-none">
          <img v-if="viewer.url" :src="viewer.url" style="max-width: 100%; max-height: 80vh; display: block" />
        </q-card-section>
        <q-card-actions align="between">
          <div class="text-caption q-pl-sm">{{ viewer.photo ? formatDate(viewer.photo.taken_at) : '' }}</div>
          <div>
            <q-btn flat color="negative" icon="delete" label="Delete" @click="confirmDelete" />
            <q-btn flat label="Close" v-close-popup />
          </div>
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, onMounted, ref } from 'vue'
import type { PropType } from 'vue'
import { useQuasar } from 'quasar'
import { usePhotosStore } from '../stores/photos'
import type { RemotePhoto } from '../types'

const photos = usePhotosStore()
const $q = useQuasar()
const fileInput = ref<HTMLInputElement | null>(null)
const photoDate = ref(new Date().toISOString().slice(0, 10))
const viewer = ref<{ open: boolean; photo: RemotePhoto | null; url: string }>({ open: false, photo: null, url: '' })

onMounted(() => photos.load())

const groups = computed(() => {
  const byMonth = new Map<string, RemotePhoto[]>()
  for (const p of photos.items) {
    const label = new Date(p.taken_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long' })
    if (!byMonth.has(label)) byMonth.set(label, [])
    byMonth.get(label)!.push(p)
  }
  return [...byMonth.entries()].map(([label, items]) => ({ label, items }))
})

async function onFilePicked(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const takenAt = photoDate.value ? Date.parse(photoDate.value + 'T12:00:00') : Date.now()
  await photos.upload(file, takenAt)
}

async function openPhoto(p: RemotePhoto) {
  viewer.value = { open: true, photo: p, url: '' }
  viewer.value.url = await photos.ensureUrl(p.id)
}

function confirmDelete() {
  const p = viewer.value.photo
  if (!p) return
  $q.dialog({
    title: 'Delete photo?',
    message: `Remove the photo from ${formatDate(p.taken_at)} everywhere?`,
    cancel: true,
  }).onOk(async () => {
    await photos.remove(p.id)
    viewer.value.open = false
  })
}

function formatDate(ms: number) {
  return new Date(ms).toLocaleDateString()
}

// Small thumb component: lazily fetches its blob URL with the Bearer token.
const PhotoThumb = defineComponent({
  props: { photo: { type: Object as PropType<RemotePhoto>, required: true } },
  emits: ['open'],
  setup(props, { emit }) {
    const url = ref(photos.urls[props.photo.id] || '')
    onMounted(async () => {
      try {
        url.value = await photos.ensureUrl(props.photo.id)
      } catch {
        url.value = ''
      }
    })
    return () =>
      h(
        'div',
        {
          style:
            'width: 140px; height: 140px; cursor: pointer; overflow: hidden; border-radius: 6px; background: #eceff1',
          onClick: () => emit('open'),
        },
        url.value
          ? [h('img', { src: url.value, style: 'width: 100%; height: 100%; object-fit: cover; display: block' })]
          : [],
      )
  },
})
</script>
