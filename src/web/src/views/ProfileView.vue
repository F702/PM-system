<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ApiError, get, patch, session, type CurrentUser } from '../api'

const router = useRouter()
const profile = ref<CurrentUser | null>(session.user.value)
const nickname = ref(session.user.value?.nickname || session.user.value?.username || '')
const avatar = ref(session.user.value?.avatar || '')
const loading = ref(false)
const saving = ref(false)
const loggingOut = ref(false)
const error = ref('')
const success = ref('')
const fileInput = ref<HTMLInputElement | null>(null)

const displayName = computed(() => nickname.value.trim() || profile.value?.username || '')
const initials = computed(() => [...displayName.value].slice(0, 2).join('').toUpperCase() || '?')
const roleLabel = computed(() => profile.value?.role === 'DEMO' ? '演示账户' : '正式账户')

function applyUser(user: CurrentUser) {
  profile.value = user
  session.user.value = user
  nickname.value = user.nickname || user.username
  avatar.value = user.avatar || ''
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const result = await get<{ user: CurrentUser }>('/auth/me')
    applyUser(result.user)
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '个人信息加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

async function save() {
  error.value = ''
  success.value = ''
  const trimmed = nickname.value.trim()
  if (!trimmed) { error.value = '昵称不能为空'; return }
  if ([...trimmed].length > 32) { error.value = '昵称不能超过 32 个字符'; return }
  saving.value = true
  const body: { nickname: string; avatar?: string | null } = { nickname: trimmed }
  if (avatar.value !== (profile.value?.avatar || '')) body.avatar = avatar.value || null
  try {
    const result = await patch<{ user: CurrentUser }>('/auth/profile', body)
    applyUser(result.user)
    success.value = '个人信息已保存'
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '保存失败，请稍后重试'
  } finally {
    saving.value = false
  }
}

function chooseAvatar() {
  fileInput.value?.click()
}

function clearAvatar() {
  avatar.value = ''
  success.value = ''
  error.value = ''
}

function squareAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    const objectUrl = URL.createObjectURL(file)
    const cleanup = () => URL.revokeObjectURL(objectUrl)
    image.onload = () => {
      try {
        const side = Math.min(image.naturalWidth, image.naturalHeight)
        if (!side) throw new Error('图片尺寸无效')
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const context = canvas.getContext('2d')
        if (!context) throw new Error('无法处理图片')
        context.fillStyle = '#f3f1eb'
        context.fillRect(0, 0, size, size)
        context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, size, size)
        const result = canvas.toDataURL('image/webp', 0.82)
        if (!result.startsWith('data:image/webp;base64,')) throw new Error('图片格式不支持')
        resolve(result)
      } catch (e) {
        reject(e)
      } finally {
        cleanup()
      }
    }
    image.onerror = () => {
      cleanup()
      reject(new Error('图片读取失败'))
    }
    image.src = objectUrl
  })
}

async function updateAvatar(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    error.value = '请选择 PNG、JPG 或 WebP 图片'
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    error.value = '图片不能超过 5 MB'
    return
  }
  error.value = ''
  success.value = ''
  try {
    avatar.value = await squareAvatar(file)
  } catch {
    error.value = '图片读取失败，请换一张图片'
  }
}

async function logout() {
  if (loggingOut.value) return
  loggingOut.value = true
  try {
    await session.logout()
  } catch {
    // session.logout 已在 finally 中清除本地会话
  } finally {
    loggingOut.value = false
    router.replace('/login')
  }
}

onMounted(load)
</script>
<template>
  <div class="profile-page">
    <div class="heading">
      <div>
        <h1 class="title">个人信息</h1>
        <p class="subtitle">管理你的头像和昵称。</p>
      </div>
    </div>
    <p v-if="loading" class="subtitle profile-loading">正在加载个人信息…</p>
    <template v-else>
      <section class="profile-card">
        <div class="profile-avatar-column">
          <div class="profile-avatar">
            <img v-if="avatar" :src="avatar" alt="当前头像" />
            <span v-else>{{ initials }}</span>
          </div>
          <div class="profile-avatar-actions">
            <button type="button" class="button secondary mini" :disabled="saving" @click="chooseAvatar">更换头像</button>
            <input ref="fileInput" class="sr-only" type="file" accept="image/png,image/jpeg,image/webp" @change="updateAvatar" />
            <button v-if="avatar" type="button" class="button secondary mini" :disabled="saving" @click="clearAvatar">恢复默认头像</button>
          </div>
          <p class="profile-hint">支持 PNG、JPG、WebP，建议使用正方形图片。</p>
        </div>
        <div class="profile-fields">
          <div class="profile-identity">
            <strong>{{ displayName || '未设置昵称' }}</strong>
            <span>@{{ profile?.username }}</span>
          </div>
          <div class="field-group">
            <label for="profile-nickname">昵称</label>
            <input id="profile-nickname" v-model="nickname" class="input" maxlength="32" autocomplete="nickname" :disabled="saving" />
          </div>
          <p class="profile-account">账户类型：{{ roleLabel }}</p>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <p v-if="success" class="success profile-success" role="status">{{ success }}</p>
          <div class="profile-actions">
            <button type="button" class="button primary" :disabled="saving || !nickname.trim()" @click="save">{{ saving ? '保存中…' : '保存修改' }}</button>
          </div>
        </div>
      </section>
      <section class="profile-logout-zone">
        <div>
          <h2 class="section-title">退出登录</h2>
          <p class="subtitle">退出后需要重新输入密码，已记住的用户名会保留。</p>
        </div>
        <button type="button" class="button danger" :disabled="loggingOut" @click="logout">{{ loggingOut ? '退出中…' : '退出登录' }}</button>
      </section>
    </template>
  </div>
</template>
