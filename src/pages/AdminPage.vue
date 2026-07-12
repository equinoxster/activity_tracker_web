<template>
  <q-page padding>
    <div class="row items-center q-mb-md">
      <div class="text-h6">Admin — Users</div>
      <q-space />
      <q-btn color="primary" icon="person_add" label="New user" @click="createOpen = true" />
    </div>

    <q-table :rows="users" :columns="columns" row-key="id" dense flat bordered :loading="loading">
      <template #body-cell-role="props">
        <q-td :props="props">
          <q-badge :color="props.row.role === 'admin' ? 'purple' : 'blue-grey'">{{ props.row.role }}</q-badge>
        </q-td>
      </template>
      <template #body-cell-disabled="props">
        <q-td :props="props">
          <q-badge :color="props.row.disabled ? 'red' : 'green'">
            {{ props.row.disabled ? 'disabled' : 'active' }}
          </q-badge>
        </q-td>
      </template>
      <template #body-cell-actions="props">
        <q-td :props="props" auto-width>
          <q-btn flat dense icon="visibility" title="View data" :to="`/admin/users/${props.row.id}`" />
          <q-btn flat dense icon="key" title="Reset password" @click="openReset(props.row)" />
          <q-btn
            flat dense
            :icon="props.row.role === 'admin' ? 'arrow_downward' : 'arrow_upward'"
            :title="props.row.role === 'admin' ? 'Demote to user' : 'Promote to admin'"
            @click="toggleRole(props.row)"
          />
          <q-btn
            flat dense
            :icon="props.row.disabled ? 'lock_open' : 'lock'"
            :title="props.row.disabled ? 'Enable' : 'Disable'"
            @click="toggleDisabled(props.row)"
          />
          <q-btn flat dense icon="delete_forever" color="negative" @click="openDelete(props.row)" />
        </q-td>
      </template>
    </q-table>

    <q-banner v-if="error" dense class="bg-red-1 text-red-9 q-mt-md">{{ error }}</q-banner>

    <q-dialog v-model="createOpen">
      <q-card style="width: 360px">
        <q-card-section class="text-h6">New user</q-card-section>
        <q-card-section class="q-gutter-sm">
          <q-input v-model="createForm.username" label="Username" outlined dense />
          <q-input v-model="createForm.password" label="Password" type="password" outlined dense />
          <q-select v-model="createForm.role" :options="['user', 'admin']" label="Role" outlined dense />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Cancel" v-close-popup />
          <q-btn color="primary" label="Create" :disable="!createForm.username || !createForm.password" @click="createUser" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-dialog v-model="resetOpen">
      <q-card style="width: 360px">
        <q-card-section class="text-h6">Reset password — {{ target?.username }}</q-card-section>
        <q-card-section>
          <q-input v-model="newPassword" label="New password" type="password" outlined dense />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Cancel" v-close-popup />
          <q-btn color="primary" label="Reset" :disable="!newPassword" @click="resetPassword" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-dialog v-model="deleteOpen">
      <q-card style="width: 400px">
        <q-card-section class="text-h6 text-negative">Delete {{ target?.username }}?</q-card-section>
        <q-card-section>
          <p>This permanently deletes the user and <b>all of their workout data</b> on the server.</p>
          <q-input v-model="deleteConfirm" :label="`Type ${target?.username} to confirm`" outlined dense />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Cancel" v-close-popup />
          <q-btn color="negative" label="Delete forever" :disable="deleteConfirm !== target?.username" @click="deleteUser" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../api'

const users = ref([])
const loading = ref(false)
const error = ref('')

const columns = [
  { name: 'id', label: 'ID', field: 'id', align: 'left', sortable: true },
  { name: 'username', label: 'Username', field: 'username', align: 'left', sortable: true },
  { name: 'role', label: 'Role', field: 'role', align: 'left' },
  { name: 'disabled', label: 'Status', field: 'disabled', align: 'left' },
  { name: 'created_at', label: 'Created', field: (r) => new Date(r.created_at).toLocaleDateString(), align: 'left' },
  { name: 'actions', label: '', field: 'id' },
]

async function refresh() {
  loading.value = true
  error.value = ''
  try {
    users.value = (await api.get('/api/admin/users')).data
  } catch (e) {
    error.value = friendly(e)
  } finally {
    loading.value = false
  }
}
onMounted(refresh)

function friendly(e) {
  return e.response?.data?.error || e.message
}

const createOpen = ref(false)
const createForm = ref({ username: '', password: '', role: 'user' })
async function createUser() {
  try {
    await api.post('/api/admin/users', createForm.value)
    createForm.value = { username: '', password: '', role: 'user' }
    await refresh()
  } catch (e) {
    error.value = friendly(e)
  }
}

const resetOpen = ref(false)
const deleteOpen = ref(false)
const target = ref(null)
const newPassword = ref('')
const deleteConfirm = ref('')

function openReset(user) {
  target.value = user
  newPassword.value = ''
  resetOpen.value = true
}
async function resetPassword() {
  try {
    await api.patch(`/api/admin/users/${target.value.id}`, { password: newPassword.value })
  } catch (e) {
    error.value = friendly(e)
  }
}

async function toggleRole(user) {
  try {
    await api.patch(`/api/admin/users/${user.id}`, { role: user.role === 'admin' ? 'user' : 'admin' })
    await refresh()
  } catch (e) {
    error.value = friendly(e)
  }
}

async function toggleDisabled(user) {
  try {
    await api.patch(`/api/admin/users/${user.id}`, { disabled: !user.disabled })
    await refresh()
  } catch (e) {
    error.value = friendly(e)
  }
}

function openDelete(user) {
  target.value = user
  deleteConfirm.value = ''
  deleteOpen.value = true
}
async function deleteUser() {
  try {
    await api.delete(`/api/admin/users/${target.value.id}`)
    await refresh()
  } catch (e) {
    error.value = friendly(e)
  }
}
</script>
