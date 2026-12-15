<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError, post, session, type CurrentUser } from '../api'

const REMEMBERED_USERNAME_KEY = 'pm.remembered-username'
const router = useRouter()
const route = useRoute()

function rememberedUsername() {
  try { return localStorage.getItem(REMEMBERED_USERNAME_KEY) || '' } catch { return '' }
}
function saveRememberedUsername(value: string, remember: boolean) {
  try {
    if (remember) localStorage.setItem(REMEMBERED_USERNAME_KEY, value)
    else localStorage.removeItem(REMEMBERED_USERNAME_KEY)
  } catch {
    // Browsers that block storage can still use the persistent session cookie.
  }
}

const username = ref(rememberedUsername())
const password = ref('')
const remember = ref(Boolean(username.value))
const error = ref('')
const loading = ref(false)

async function login() {
  error.value = ''
  loading.value = true
  try {
    const result = await post<{ user: CurrentUser }>('/auth/login', {
      username: username.value,
      password: password.value,
      remember: remember.value
    })
    session.user.value = result.user
    session.restored = true
    saveRememberedUsername(result.user.username, remember.value)
    router.replace(typeof route.query.redirect === 'string' ? route.query.redirect : '/')
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '登录失败，请稍后重试'
  } finally {
    loading.value = false
  }
}
</script>
<template>
  <div class="login">
    <section class="login-hero">
      <div class="login-brand">PM.</div>
      <div class="login-copy">
        <h1>公司项目<br />一眼看清。</h1>
        <div class="login-accent" />
        <div class="login-facts"><span>项目</span><span>风险</span><span>经营</span></div>
      </div>
    </section>
    <section class="login-form-area">
      <form class="login-form" @submit.prevent="login">
        <h1>欢迎回来</h1>
        <p class="subtitle">登录项目经营系统</p>
        <div class="login-accent" />
        <div class="field-group">
          <label for="login-username">用户名</label>
          <input id="login-username" v-model.trim="username" class="input" autocomplete="username" required />
        </div>
        <div class="field-group">
          <label for="login-password">密码</label>
          <input id="login-password" v-model="password" type="password" class="input" autocomplete="current-password" required />
        </div>
        <label class="remember-row">
          <input v-model="remember" type="checkbox" />
          <span>记住状态</span>
          <span class="remember-hint">7 天内免登录</span>
        </label>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="button primary" :disabled="loading">{{ loading ? '登录中…' : '登录 →' }}</button>
        <RouterLink to="/register" class="login-link">没有账户？创建正式账户</RouterLink>
      </form>
    </section>
  </div>
</template>
