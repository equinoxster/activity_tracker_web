<template>
  <main class="signin">
    <div class="signin-panel">
      <Brand />
      <q-form class="signin-form" @submit.prevent="submit">
        <h1>Welcome back</h1>
        <p>Sign in to your training dashboard.</p>
        <label for="username">Username</label>
        <q-input for="username" v-model="username" autocomplete="username" outlined
          placeholder="Enter your username" required>
          <template #prepend><q-icon name="person_outline" /></template>
        </q-input>
        <label for="password">Password</label>
        <q-input for="password" v-model="password" autocomplete="current-password" outlined
          :type="reveal ? 'text' : 'password'" placeholder="Enter your password" required>
          <template #prepend><q-icon name="lock_outline" /></template>
          <template #append>
            <q-btn flat round dense :icon="reveal ? 'visibility_off' : 'visibility'"
              :aria-label="reveal ? 'Hide password' : 'Show password'" @click="reveal = !reveal" />
          </template>
        </q-input>
        <div v-if="error" role="alert" class="text-negative q-mt-md">{{ error }}</div>
        <q-btn class="full-width signin-submit" type="submit" color="primary" label="Sign in"
          icon-right="arrow_forward" :loading="busy" />
      </q-form>
      <div class="signin-note"><q-icon name="sync" size="20px" />Syncs with Training Calculator for Android</div>
    </div>
    <div class="ascent" aria-hidden="true"></div>
  </main>
</template>

<script setup lang="ts">
import Brand from '../components/Brand.vue'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import type { AxiosError } from 'axios'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const router = useRouter()
const username = ref('')
const password = ref('')
const error = ref('')
const reveal = ref(false)
const busy = ref(false)

async function submit() {
  if (busy.value) return
  if (!username.value.trim()) {
    error.value = 'Enter your username.'
    return
  }
  busy.value = true
  error.value = ''
  try {
    await auth.login(username.value.trim(), password.value)
    router.replace('/history')
  } catch (e) {
    const err = e as AxiosError
    error.value = err.response?.status === 401 ? 'Wrong username or password.' : 'Unable to sign in. Check your connection and try again.'
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.signin {
  min-height: 100svh;
  display: grid;
  grid-template-columns: 48% 52%;
  background: white;
  padding: 18px;
}
.ascent { border-radius: 26px; background: #433c92 url(/ascent.webp) center 46% / cover; }
.signin-panel {
  width: min(410px, 80%);
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: clamp(24px, 5vh, 68px) 0;
  gap: 48px;
}
.signin-form h1 { font-size: clamp(36px, 3.4vw, 52px); letter-spacing: -.055em; }
.signin-form p { color: var(--muted); font-size: 16px; margin: 12px 0 36px; }
.signin-form label[for]:not(.q-field) { display: block; font-weight: 750; margin: 22px 0 9px; }
.signin-form :deep(.q-field__control) { border-radius: 12px; }
.signin-form :deep(.q-field__prepend), .signin-form :deep(.q-field__append) { color: var(--muted); font-size: 21px; }
.signin-submit { height: 55px; margin-top: 30px; border-radius: 12px; font-size: 16px; }
.signin-note { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 13px; }
@media (max-width: 760px) {
  .signin { display: flex; flex-direction: column-reverse; justify-content: flex-end; padding: 0; }
  .ascent { height: clamp(116px, 24svh, 245px); border-radius: 0; background-position: center 33%; }
  .signin-panel { width: min(410px, 88%); gap: 28px; padding: 26px 0; flex: 1; }
  .signin-form p { margin: 8px 0 20px; }
  .signin-form label[for]:not(.q-field) { margin-top: 16px; }
  .signin-note { font-size: 12px; }
}
</style>
