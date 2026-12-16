<template>
  <q-layout view="hHh Lpr lFf">
    <q-header class="app-header">
      <q-toolbar>
        <q-btn flat round icon="menu" aria-label="Toggle navigation" :aria-expanded="drawer" @click="drawer = !drawer" />
        <router-link to="/history"><Brand /></router-link>
        <q-space />
        <q-btn v-if="dataset.loaded" flat class="sync-action"
          :class="{ pending: dataset.dirty, failed: dataset.error }" :disable="dataset.syncing"
          :icon="dataset.syncing ? 'sync' : dataset.error ? 'cloud_off' : dataset.dirty ? 'cloud_upload' : 'cloud_done'"
          :label="dataset.syncing ? 'Syncing…' : dataset.error ? 'Retry' : dataset.dirty ? 'Pending' : 'Synced'"
          title="Sync now" @click="dataset.syncNow()" />
        <q-btn flat class="account" :aria-label="'Account for ' + auth.username">
          <span class="avatar">{{ auth.username.slice(0,1).toUpperCase() }}</span>
          <span class="ellipsis gt-xs">{{ auth.username }}</span>
          <q-icon name="expand_more" class="gt-xs" />
          <q-menu>
            <q-list style="min-width: 175px">
              <q-item-label header>{{ auth.username }}</q-item-label>
              <q-item clickable v-close-popup @click="logout">
                <q-item-section avatar><q-icon name="logout" /></q-item-section>
                <q-item-section>Log out</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
      </q-toolbar>
    </q-header>

    <q-drawer v-model="drawer" show-if-above bordered :width="238">
      <nav aria-label="Main navigation">
        <template v-for="group in groups" :key="group.name">
          <div class="group-title">{{ group.name }}</div>
          <q-item v-for="item in group.items" :key="item.to" :to="item.to" clickable active-class="selected">
            <q-item-section avatar><q-icon :name="item.icon" /></q-item-section>
            <q-item-section>{{ item.label }}</q-item-section>
          </q-item>
        </template>
      </nav>
    </q-drawer>

    <q-page-container>
      <q-banner v-if="dataset.error" class="q-ma-md bg-red-1 text-negative" role="alert" inline-actions>
        {{ dataset.error }}
        <template #action>
          <q-btn flat label="Try again" @click="dataset.loaded ? dataset.syncNow() : dataset.load()" />
        </template>
      </q-banner>
      <router-view v-if="dataset.loaded || $route.meta.admin" />
      <div v-else-if="dataset.syncing" class="q-pa-xl text-center" role="status">
        <q-spinner color="primary" size="32px" /> Loading training data…
      </div>
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import Brand from '../components/Brand.vue'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { useAuthStore } from '../stores/auth'
import { useDatasetStore } from '../stores/dataset'

const auth = useAuthStore()
const dataset = useDatasetStore()
const router = useRouter()
const $q = useQuasar()
const drawer = ref(false)

const groups = computed(() => {
  const links = [
    { name: 'Training', items: [
      { to: '/history', label: 'History', icon: 'history' },
      { to: '/moves', label: 'Moves', icon: 'fitness_center' },
      { to: '/templates', label: 'Templates', icon: 'view_agenda' },
    ] },
    { name: 'Progress', items: [
      { to: '/stats', label: 'Statistics', icon: 'bar_chart' },
      { to: '/measurements', label: 'Measurements', icon: 'monitor_heart' },
      { to: '/photos', label: 'Photos', icon: 'photo_camera' },
    ] },
  ]
  if (auth.isAdmin) links.push({ name: 'Manage', items: [
    { to: '/admin', label: 'Admin', icon: 'admin_panel_settings' },
  ] })
  return links
})

onMounted(() => dataset.load())

function logout() {
  $q.dialog({
    title: 'Log out?',
    message: dataset.dirty
      ? 'You have unsynced changes — they will be lost if you log out now. Sync first (the cloud chip in the header) or log out anyway.'
      : 'End this session?',
    cancel: true,
    ok: { label: 'Log out', color: dataset.dirty ? 'negative' : 'primary' },
  }).onOk(async () => {
    await auth.logout()
    router.push('/login')
  })
}
</script>

<style scoped>
.app-header { background: white; color: var(--ink); border-bottom: 1px solid var(--line); }
.q-toolbar { min-height: 76px; gap: 14px; padding: 0 28px 0 16px; }
.q-toolbar a { color: inherit; text-decoration: none; }
.avatar { background: #eae6ff; color: #4936b5; width: 34px; line-height: 34px; border-radius: 50%; }
.account .ellipsis { max-width: 160px; margin: 0 8px; }
.sync-action { color: #12715c; background: #e3f7ef; font-size: 13px; }
.sync-action.pending { color: #8e5008; background: #fff3da; }
.sync-action.failed { color: var(--q-negative); background: #ffeef3; }
nav { padding: 0 16px 24px; }
.group-title { margin: 32px 16px 12px; color: var(--muted); font-size: 11px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
nav .q-item { border-radius: 12px; margin: 4px 0; color: #555973; font-weight: 700; }
nav .q-item__section--avatar { min-width: 38px; color: inherit; }
nav .q-icon { font-size: 21px; }
nav .selected { color: var(--q-primary); background: #efedff; }
@media (max-width: 650px) {
  .q-toolbar { gap: 4px; padding: 0 8px; min-height: 64px; }
  .brand { font-size: 15px; gap: 6px; line-height: 1.15; }
  .brand :deep(img) { display: none; }
  .account { padding: 0 4px; }
  .sync-action { padding: 0 8px; font-size: 12px; }
  .sync-action :deep(.q-icon) { margin-right: 4px; }
}
</style>
