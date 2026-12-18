<template>
  <div class="login-container">
    <div class="login-scene" aria-hidden="true">
      <span v-for="dotIndex in 8" :key="dotIndex" class="scene-dot"></span>
      <svg class="scene-silhouette" viewBox="0 0 1440 380" preserveAspectRatio="xMidYMax slice" focusable="false">
        <path
          class="scene-ridge scene-ridge--far"
          d="M0 268 C90 238 150 214 228 232 C300 248 356 206 430 190 C510 172 566 214 640 226 C716 238 770 196 846 180 C924 164 978 206 1052 224 C1128 242 1190 206 1264 192 C1336 178 1392 214 1440 230 L1440 380 L0 380 Z"
        />
        <path
          class="scene-ridge scene-ridge--mid"
          d="M0 312 C84 290 142 276 216 292 C296 310 352 276 432 264 C514 252 566 288 646 300 C722 312 784 278 862 266 C944 254 996 288 1076 300 C1154 312 1218 286 1296 276 C1360 268 1408 290 1440 302 L1440 380 L0 380 Z"
        />
        <g class="scene-city">
          <rect x="64" y="304" width="26" height="76" rx="3" />
          <rect x="96" y="276" width="34" height="104" rx="3" />
          <rect x="136" y="316" width="22" height="64" rx="3" />
          <rect x="164" y="290" width="30" height="90" rx="3" />
          <rect x="202" y="258" width="38" height="122" rx="3" />
          <rect x="246" y="304" width="24" height="76" rx="3" />
          <rect x="276" y="286" width="30" height="94" rx="3" />
          <rect x="1100" y="298" width="26" height="82" rx="3" />
          <rect x="1132" y="268" width="34" height="112" rx="3" />
          <rect x="1172" y="310" width="22" height="70" rx="3" />
          <rect x="1200" y="282" width="30" height="98" rx="3" />
          <rect x="1236" y="254" width="38" height="126" rx="3" />
          <rect x="1280" y="300" width="26" height="80" rx="3" />
          <rect x="1312" y="274" width="32" height="106" rx="3" />
        </g>
        <path class="scene-arc scene-arc--one" d="M-40 214 C220 92 470 96 716 196 C880 262 1040 262 1200 200" />
        <path class="scene-arc scene-arc--two" d="M420 70 C660 150 900 168 1160 118 C1300 92 1400 60 1500 34" />
        <circle class="scene-node scene-node--one" cx="716" cy="196" r="4.5" />
        <circle class="scene-node scene-node--two" cx="420" cy="70" r="4" />
        <circle class="scene-node scene-node--three" cx="1160" cy="118" r="4" />
      </svg>
    </div>

    <header class="login-header">
      <div class="login-brand-mark">
        <span class="brand-mark-logo">
          <img src="/favicon.svg" alt="" draggable="false" />
        </span>
        <span class="brand-mark-name">{{ appTitle }}</span>
      </div>
      <div class="login-header-right">
        <div class="login-tags" aria-hidden="true">
          <span v-for="(tag, tagIndex) in headerTags" :key="tag" class="login-tag">
            <i v-if="tagIndex > 0" class="login-tag-divider"></i>
            <span>{{ tag }}</span>
          </span>
        </div>
        <button
          type="button"
          class="theme-switch"
          :title="settingStore.isDark ? `切换到浅色模式` : `切换到深色模式`"
          :aria-label="settingStore.isDark ? `切换到浅色模式` : `切换到深色模式`"
          @click="handleThemeToggle"
        >
          <SvgIcon :name="settingStore.isDark ? `Sunny` : `Moon`" />
        </button>
      </div>
    </header>

    <main class="login-main">
      <section class="login-hero">
        <div class="hero-heading">
          <h1 class="hero-title">{{ appTitle }}</h1>
          <span class="hero-accent" aria-hidden="true"></span>
          <p class="hero-subtitle">NestJS + Vue 3 全栈后台管理模板</p>
        </div>
        <div class="feature-cards">
          <div v-for="(card, cardIndex) in featureCards" :key="card.title" class="feature-card" :style="{ animationDelay: `${0.18 + cardIndex * 0.08}s` }">
            <span class="feature-icon">
              <SvgIcon :name="card.icon" />
            </span>
            <div class="feature-body">
              <span class="feature-title">{{ card.title }}</span>
              <span class="feature-desc">{{ card.description }}</span>
            </div>
          </div>
        </div>
      </section>

      <section class="login-card">
        <div class="form-head">
          <h2 class="form-title">用户登录</h2>
        </div>

        <el-form ref="loginFormRef" class="login-form" :model="loginForm" :rules="loginRules">
          <el-form-item prop="username">
            <el-input v-model.trim="loginForm.username" placeholder="账号" clearable aria-label="账号" @keyup.enter="handleLogin">
              <template #prefix>
                <SvgIcon name="User"></SvgIcon>
              </template>
            </el-input>
          </el-form-item>

          <el-form-item prop="password">
            <el-input v-model.trim="loginForm.password" type="password" show-password placeholder="密码" clearable aria-label="密码" @keyup.enter="handleLogin">
              <template #prefix>
                <SvgIcon name="Lock"></SvgIcon>
              </template>
            </el-input>
          </el-form-item>

          <el-form-item v-if="captchaEnabled" prop="captcha">
            <div class="captcha-row">
              <el-input v-model.trim="loginForm.captcha" class="captcha-input" placeholder="验证码" clearable aria-label="验证码" @keyup.enter="handleLogin">
                <template #prefix>
                  <SvgIcon name="Key"></SvgIcon>
                </template>
              </el-input>
              <button
                type="button"
                class="captcha-box"
                :class="{ 'is-loading': captchaRefreshing }"
                title="点击刷新验证码"
                aria-label="点击刷新验证码"
                @click="handleRefreshCaptcha"
              >
                <img :src="captchaURL" alt="验证码" class="captcha-image" draggable="false" />
              </button>
            </div>
          </el-form-item>

          <div class="login-options">
            <el-checkbox v-model="rememberMe" class="remember-checkbox">记住密码</el-checkbox>
          </div>

          <el-form-item class="login-submit-item">
            <el-button class="login-submit" type="primary" size="large" :loading="loading" @click="handleLogin">
              <span>{{ loading ? `登录中` : `登录` }}</span>
            </el-button>
          </el-form-item>
        </el-form>
      </section>
    </main>

    <footer class="login-footer">
      <span>Copyright © 2026-2026 vite-vue3-template All Rights Reserved.</span>
    </footer>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'Login' })
import type { Auth } from '@/types'
import type { FormRules } from 'element-plus'
import { AuthRequest } from '@/api/auth.request'
import { RouterConstant } from '@/router/router.constant'
import defaultCaptcha from '@/assets/images/default-captcha.png'
import { getTimeGreeting, TipModal, getLoginParams, removeLoginParams, setLoginParams, isString } from '@/utils'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const settingStore = useSettingStore()
const { toggle: toggleTheme } = useTheme()

/** 系统标题 */
const appTitle = import.meta.env.VITE_APP_TITLE

/** 顶部装饰短词（纯展示，非导航） */
const headerTags = ['前后端分离', '权限认证', '实时监控', '开箱即用']

/** 左侧模板特性卡片 */
const featureCards = [
  { icon: 'Home', title: '仪表盘', description: '数据概览统计' },
  { icon: 'Setting', title: '系统管理', description: '用户与角色菜单' },
  { icon: 'Monitor', title: '系统监控', description: '在线用户与日志' },
  { icon: 'Role', title: '权限体系', description: '按钮级权限控制' },
]

/** 是否记住密码 */
const rememberMe = ref<boolean>(true)

/** 验证码开关（由后端参数 sys.account.captchaEnabled 控制） */
const captchaEnabled = ref<boolean>(true)

/** 验证码图片地址 */
const captchaURL = ref<string>(defaultCaptcha)

/** 验证码刷新中 */
const captchaRefreshing = ref<boolean>(false)

/** 登录加载状态 */
const loading = ref<boolean>(false)

/** 获取登录表单实例 */
const loginFormRef = useTemplateRef('loginFormRef')

/** 登录表单数据 */
const loginForm = ref({ username: 'admin', password: '123456' } as Auth.LoginParams)

/** 登录表单校验规则 */
const loginRules: FormRules<Auth.LoginParams> = {
  username: [{ required: true, message: '请输入账号', trigger: ['blur'] }],
  password: [{ required: true, message: '请输入密码', trigger: ['blur'] }],
  captcha: [{ required: true, message: '请输入验证码', trigger: ['blur'] }],
}

/** 请求验证码数据 */
async function getCaptcha() {
  const data = await AuthRequest.getCaptcha()
  captchaEnabled.value = data.enabled
  captchaURL.value = data.captcha
  loginForm.value.uuid = data.uuid
}

/** 点击验证码刷新，请求期间展示加载态并避免重复触发 */
async function handleRefreshCaptcha() {
  if (captchaRefreshing.value) return
  captchaRefreshing.value = true
  try {
    await getCaptcha()
  } catch (error) {
    console.log(error)
  } finally {
    captchaRefreshing.value = false
  }
}

/** 切换亮/暗主题（从点击位置圆形扩散） */
function handleThemeToggle(event: MouseEvent) {
  toggleTheme(event)
}

// 点击登录：先写入 token，再优先跳转 route.query.redirect，无则回首页；使用 replace 模式
async function handleLogin() {
  if (loading.value) return
  try {
    loading.value = true
    await loginFormRef.value?.validate()
    await userStore.login(loginForm.value)
    const { username, password } = loginForm.value
    rememberMe.value ? setLoginParams({ username, password, rememberMe: rememberMe.value }) : removeLoginParams()
    const redirect = route.query.redirect
    await router.replace(isString(redirect) ? redirect : RouterConstant.HOME_PAGE_URL)
    TipModal.notifySuccess(`${getTimeGreeting()}，欢迎回来`, { title: '登录成功' })
  } catch (error: unknown) {
    loginForm.value.captcha = ''
    loginForm.value.uuid = ''
    getCaptcha()
  } finally {
    loading.value = false
  }
}

// 初始执行
getCaptcha()
const cacheParams = getLoginParams()
if (cacheParams.rememberMe) rememberMe.value = true
if (cacheParams.username) loginForm.value.username = cacheParams.username
if (cacheParams.password) loginForm.value.password = cacheParams.password
</script>

<style lang="scss" scoped>
@mixin mobile-layout {
  .login-header {
    padding: 16px 18px;
  }

  .login-tags {
    display: none;
  }

  .login-main {
    align-items: center;
    justify-content: center;
    padding: 12px 16px 24px;
  }

  .login-hero {
    display: none;
  }

  .login-card {
    width: min(400px, 100%);
    padding: 30px 24px 28px;
    border-radius: 20px;
  }

  .login-footer {
    padding-bottom: 14px;
  }
}

.login-container {
  --login-field-height: 46px;
  --login-field-radius: 12px;
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  overflow: hidden;
  background:
    radial-gradient(ellipse 70% 55% at 22% 6%, color-mix(in srgb, var(--el-color-primary-light-5) 55%, transparent), transparent 70%),
    radial-gradient(ellipse 50% 45% at 86% 18%, color-mix(in srgb, var(--el-color-primary-light-7) 60%, transparent), transparent 70%),
    linear-gradient(180deg, color-mix(in srgb, var(--el-color-primary) 16%, var(--el-bg-color)) 0%, color-mix(in srgb, var(--el-color-primary) 8%, var(--el-bg-color)) 38%, var(--el-bg-color-page) 100%);

  html.dark & {
    background:
      radial-gradient(ellipse 70% 55% at 22% 6%, color-mix(in srgb, var(--el-color-primary) 34%, transparent), transparent 68%),
      radial-gradient(ellipse 50% 45% at 86% 16%, color-mix(in srgb, var(--el-color-primary-light-3) 24%, transparent), transparent 68%),
      linear-gradient(180deg, color-mix(in srgb, var(--el-color-primary) 18%, var(--el-bg-color)) 0%, color-mix(in srgb, var(--el-color-primary) 8%, var(--el-bg-color)) 42%, var(--el-bg-color) 100%);
  }

  .login-scene {
    position: absolute;
    inset: 0;
    z-index: 0;
    overflow: hidden;
    pointer-events: none;

    &::before {
      content: '';
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(color-mix(in srgb, var(--el-color-primary) 8%, transparent) 1px, transparent 1px),
        linear-gradient(90deg, color-mix(in srgb, var(--el-color-primary) 8%, transparent) 1px, transparent 1px);
      background-size: 48px 48px;
      -webkit-mask-image: linear-gradient(180deg, var(--el-color-black) 0%, transparent 82%);
      mask-image: linear-gradient(180deg, var(--el-color-black) 0%, transparent 82%);
    }

    .scene-dot {
      position: absolute;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background-color: color-mix(in srgb, var(--el-color-primary) 55%, transparent);
      box-shadow: 0 0 12px 2px color-mix(in srgb, var(--el-color-primary) 35%, transparent);
      animation: dot-float 9s ease-in-out infinite;

      &:nth-child(1) {
        top: 16%;
        left: 8%;
        animation-delay: -1s;
      }

      &:nth-child(2) {
        top: 26%;
        left: 32%;
        width: 4px;
        height: 4px;
        animation-delay: -3s;
        animation-duration: 11s;
      }

      &:nth-child(3) {
        top: 12%;
        left: 48%;
        animation-delay: -5s;
      }

      &:nth-child(4) {
        top: 32%;
        left: 58%;
        width: 5px;
        height: 5px;
        animation-delay: -2s;
        animation-duration: 12s;
      }

      &:nth-child(5) {
        top: 18%;
        left: 72%;
        width: 4px;
        height: 4px;
        animation-delay: -6s;
      }

      &:nth-child(6) {
        top: 42%;
        left: 16%;
        width: 5px;
        height: 5px;
        animation-delay: -4s;
        animation-duration: 13s;
      }

      &:nth-child(7) {
        top: 8%;
        left: 86%;
        animation-delay: -7s;
      }

      &:nth-child(8) {
        top: 38%;
        left: 92%;
        width: 4px;
        height: 4px;
        animation-delay: -2.5s;
        animation-duration: 10s;
      }
    }

    .scene-silhouette {
      position: absolute;
      bottom: 0;
      left: 0;
      width: 100%;
      height: clamp(240px, 38vh, 420px);

      .scene-ridge--far {
        fill: color-mix(in srgb, var(--el-color-primary) 10%, var(--el-bg-color-page));
        opacity: 0.85;
      }

      .scene-ridge--mid {
        fill: color-mix(in srgb, var(--el-color-primary) 16%, var(--el-bg-color-page));
        opacity: 0.9;
      }

      .scene-city {
        fill: color-mix(in srgb, var(--el-color-primary) 26%, var(--el-bg-color-page));
        opacity: 0.55;
      }

      .scene-arc {
        fill: none;
        stroke: color-mix(in srgb, var(--el-color-primary) 40%, transparent);
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-dasharray: 8 10;
        animation: arc-dash 12s linear infinite;

        &--two {
          opacity: 0.7;
          animation-duration: 16s;
          animation-direction: reverse;
        }
      }

      .scene-node {
        fill: var(--el-color-primary);
        opacity: 0.55;
        transform-box: fill-box;
        transform-origin: center;
        animation: node-pulse 3.2s ease-in-out infinite;

        &--two {
          animation-delay: -1s;
        }

        &--three {
          animation-delay: -2s;
        }
      }
    }

    html.dark & {
      &::before {
        background-image:
          linear-gradient(color-mix(in srgb, var(--el-color-primary) 12%, transparent) 1px, transparent 1px),
          linear-gradient(90deg, color-mix(in srgb, var(--el-color-primary) 12%, transparent) 1px, transparent 1px);
      }

      .scene-silhouette {
        .scene-ridge--far {
          fill: color-mix(in srgb, var(--el-color-primary) 12%, var(--el-bg-color));
        }

        .scene-ridge--mid {
          fill: color-mix(in srgb, var(--el-color-primary) 18%, var(--el-bg-color));
        }

        .scene-city {
          fill: color-mix(in srgb, var(--el-color-primary) 24%, var(--el-bg-color));
        }

        .scene-arc {
          stroke: color-mix(in srgb, var(--el-color-primary-light-3) 45%, transparent);
        }
      }
    }
  }

  .login-header {
    position: relative;
    z-index: 3;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    width: 100%;
    padding: 22px 44px;
  }

  .login-brand-mark {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .brand-mark-logo {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 38px;
    height: 38px;
    border: 1px solid color-mix(in srgb, var(--el-color-primary) 16%, transparent);
    border-radius: 12px;
    background-color: color-mix(in srgb, var(--el-bg-color) 82%, transparent);
    box-shadow: 0 8px 20px color-mix(in srgb, var(--el-color-primary) 14%, transparent);
    backdrop-filter: blur(10px);

    img {
      width: 24px;
      height: 24px;
    }
  }

  .brand-mark-name {
    overflow: hidden;
    color: var(--el-text-color-primary);
    font-size: 17px;
    font-weight: 700;
    letter-spacing: 0.5px;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .login-header-right {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 14px;
  }

  .login-tags {
    display: flex;
    align-items: center;
    gap: 14px;
    color: var(--el-text-color-secondary);
    font-size: 13px;
    letter-spacing: 0.5px;
  }

  .login-tag {
    display: inline-flex;
    align-items: center;
    gap: 14px;
    white-space: nowrap;
  }

  .login-tag-divider {
    display: inline-block;
    width: 1px;
    height: 12px;
    background-color: color-mix(in srgb, var(--el-text-color-secondary) 40%, transparent);
  }

  .theme-switch {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: none;
    border-radius: 50%;
    color: var(--el-text-color-secondary);
    font-size: 17px;
    background-color: transparent;
    cursor: pointer;
    appearance: none;
    transition:
      color 0.2s ease,
      background-color 0.2s ease,
      transform 0.25s ease;

    &:hover {
      color: var(--el-color-primary);
      background-color: color-mix(in srgb, var(--el-color-primary) 8%, transparent);
      transform: translateY(-1px);
    }

    &:active {
      transform: scale(0.94);
    }

    &:focus-visible {
      outline: 2px solid var(--el-color-primary);
      outline-offset: 2px;
    }

    .svg-icon {
      transition: transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    &:hover .svg-icon {
      transform: rotate(24deg);
    }
  }

  .login-main {
    position: relative;
    z-index: 2;
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: space-between;
    gap: 48px;
    width: 100%;
    max-width: 1320px;
    margin: 0 auto;
    padding: 20px 56px 32px;
  }

  .login-hero {
    flex: 1;
    min-width: 0;
    max-width: 680px;
    animation: rise-in 0.7s cubic-bezier(0.22, 0.8, 0.3, 1) backwards;
  }

  .hero-heading {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
  }

  .hero-title {
    margin: 0;
    color: var(--el-text-color-primary);
    font-size: clamp(30px, 3.4vw, 46px);
    font-weight: 800;
    line-height: 1.18;
    letter-spacing: 1px;
    text-wrap: balance;
  }

  .hero-accent {
    display: block;
    width: 56px;
    height: 5px;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--el-color-primary), var(--el-color-primary-light-5));
    box-shadow: 0 4px 14px color-mix(in srgb, var(--el-color-primary) 30%, transparent);
  }

  .hero-subtitle {
    margin: 0;
    color: var(--el-text-color-regular);
    font-size: 15px;
    letter-spacing: 1px;
  }

  .feature-cards {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
    margin-top: 40px;
  }

  .feature-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 18px 12px 16px;
    text-align: center;
    border: 1px solid color-mix(in srgb, var(--el-color-primary) 12%, transparent);
    border-radius: 16px;
    background-color: color-mix(in srgb, var(--el-bg-color) 72%, transparent);
    box-shadow: 0 16px 36px color-mix(in srgb, var(--el-color-primary) 10%, transparent);
    backdrop-filter: blur(14px) saturate(130%);
    animation: rise-in 0.65s cubic-bezier(0.22, 0.8, 0.3, 1) backwards;
    transition:
      transform 0.25s ease,
      box-shadow 0.25s ease,
      border-color 0.25s ease;

    &:hover {
      border-color: color-mix(in srgb, var(--el-color-primary) 38%, transparent);
      box-shadow: 0 20px 42px color-mix(in srgb, var(--el-color-primary) 18%, transparent);
      transform: translateY(-4px);

      .feature-icon {
        background-color: color-mix(in srgb, var(--el-color-primary) 16%, transparent);
        transform: scale(1.05);
      }
    }
  }

  .feature-icon {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 12px;
    color: var(--el-color-primary);
    font-size: 19px;
    background-color: color-mix(in srgb, var(--el-color-primary) 10%, transparent);
    transition:
      transform 0.25s ease,
      background-color 0.25s ease;
  }

  .feature-body {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    min-width: 0;
  }

  .feature-title {
    color: var(--el-text-color-primary);
    font-size: 13.5px;
    font-weight: 600;
    white-space: nowrap;
  }

  .feature-desc {
    max-width: 100%;
    overflow: hidden;
    color: var(--el-text-color-secondary);
    font-size: 11.5px;
    line-height: 1.4;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .login-card {
    position: relative;
    flex-shrink: 0;
    width: 410px;
    padding: 34px 34px 32px;
    border: 1px solid color-mix(in srgb, var(--el-color-white) 55%, transparent);
    border-radius: 22px;
    background-color: color-mix(in srgb, var(--el-bg-color) 76%, transparent);
    box-shadow:
      0 28px 64px color-mix(in srgb, var(--el-color-primary) 18%, transparent),
      0 4px 14px color-mix(in srgb, var(--el-color-black) 5%, transparent),
      inset 0 1px 0 color-mix(in srgb, var(--el-color-white) 55%, transparent);
    backdrop-filter: blur(20px) saturate(140%);
    animation: card-in 0.62s cubic-bezier(0.22, 0.8, 0.3, 1) 0.1s backwards;

    html.dark & {
      border-color: color-mix(in srgb, var(--el-border-color) 60%, transparent);
      background-color: color-mix(in srgb, var(--el-bg-color) 78%, transparent);
      box-shadow:
        0 28px 64px color-mix(in srgb, var(--el-color-black) 45%, transparent),
        inset 0 1px 0 color-mix(in srgb, var(--el-color-white) 8%, transparent);
    }
  }

  .form-head {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
    margin-bottom: 24px;
  }

  .form-title {
    position: relative;
    margin: 0;
    padding-bottom: 12px;
    color: var(--el-text-color-primary);
    font-size: 20px;
    font-weight: 700;
    letter-spacing: 1px;

    &::after {
      content: '';
      position: absolute;
      bottom: 0;
      left: 0;
      width: 30px;
      height: 4px;
      border-radius: 999px;
      background: linear-gradient(90deg, var(--el-color-primary), var(--el-color-primary-light-5));
    }
  }

  .login-form {
    :deep(.el-form-item) {
      margin-bottom: 20px;
    }

    :deep(.el-input__wrapper) {
      height: var(--login-field-height);
      padding: 0 14px;
      border-radius: var(--login-field-radius);
      background-color: var(--el-fill-color-light);
      box-shadow: 0 0 0 1px var(--el-border-color) inset;
      transition:
        box-shadow 0.22s ease,
        background-color 0.22s ease;
    }

    :deep(.el-input__wrapper:hover) {
      box-shadow: 0 0 0 1px var(--el-border-color-darker) inset;
    }

    :deep(.el-input__wrapper.is-focus) {
      background-color: var(--el-bg-color);
      box-shadow:
        0 0 0 1px var(--el-color-primary) inset,
        0 0 0 4px color-mix(in srgb, var(--el-color-primary) 14%, transparent);
    }

    :deep(.el-input__inner) {
      height: var(--login-field-height);
      color: var(--el-text-color-primary);
      font-size: 14px;
    }

    :deep(.el-input__prefix) {
      margin-right: 6px;
      color: var(--el-text-color-placeholder);
      font-size: 17px;
      transition: color 0.22s ease;
    }

    :deep(.el-input__wrapper.is-focus .el-input__prefix) {
      color: var(--el-color-primary);
    }

    :deep(.el-checkbox__label) {
      color: var(--el-text-color-regular);
      font-size: 13px;
    }

    .captcha-row {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
    }

    .captcha-input {
      flex: 1;
      min-width: 0;
    }

    .captcha-box {
      position: relative;
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      height: var(--login-field-height);
      min-width: 112px;
      padding: 0;
      overflow: hidden;
      border: 1px solid var(--el-border-color);
      border-radius: var(--login-field-radius);
      background-color: var(--el-fill-color-light);
      cursor: pointer;
      appearance: none;
      transition:
        border-color 0.2s ease,
        box-shadow 0.2s ease,
        transform 0.15s ease;

      &:hover {
        border-color: var(--el-color-primary);
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--el-color-primary) 12%, transparent);
      }

      &:active {
        transform: scale(0.97);
      }

      &:focus-visible {
        outline: 2px solid var(--el-color-primary);
        outline-offset: 2px;
      }

      &.is-loading {
        pointer-events: none;

        .captcha-image {
          opacity: 0.25;
          filter: blur(1px);
        }

        &::after {
          content: '';
          position: absolute;
          width: 18px;
          height: 18px;
          border: 2px solid color-mix(in srgb, var(--el-color-primary) 25%, transparent);
          border-top-color: var(--el-color-primary);
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }
      }
    }

    .captcha-image {
      display: block;
      width: auto;
      height: 100%;
      transition:
        opacity 0.2s ease,
        filter 0.2s ease;
    }

    .login-options {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 22px;
    }

    .login-submit-item {
      margin-bottom: 0;
    }

    .login-submit.el-button {
      width: 100%;
      height: var(--login-field-height);
      border: none;
      border-radius: var(--login-field-radius);
      color: var(--el-color-white);
      font-size: 15px;
      font-weight: 600;
      letter-spacing: 2px;
      background: linear-gradient(135deg, var(--el-color-primary-light-3), var(--el-color-primary));
      box-shadow: 0 12px 26px color-mix(in srgb, var(--el-color-primary) 32%, transparent);
      transition:
        transform 0.2s ease,
        box-shadow 0.2s ease,
        filter 0.2s ease;

      &:hover,
      &:focus-visible {
        color: var(--el-color-white);
        background: linear-gradient(135deg, var(--el-color-primary-light-3), var(--el-color-primary));
        box-shadow: 0 16px 32px color-mix(in srgb, var(--el-color-primary) 38%, transparent);
        filter: brightness(1.05);
        transform: translateY(-1px);
      }

      &:active {
        transform: translateY(0) scale(0.99);
      }

      &.is-loading {
        filter: none;
        transform: none;
      }
    }
  }

  .login-footer {
    position: relative;
    z-index: 2;
    padding: 0 16px 18px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.6;
    letter-spacing: 0.5px;
    text-align: center;
  }

  @media (max-width: 1180px) {
    .login-main {
      gap: 32px;
      padding: 16px 36px 28px;
    }

    .feature-cards {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 960px) {
    @include mobile-layout;
  }

  html[data-device='mobile'] & {
    @include mobile-layout;
  }
}

@keyframes rise-in {
  from {
    opacity: 0;
    transform: translateY(18px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(22px) scale(0.98);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes arc-dash {
  to {
    stroke-dashoffset: -360;
  }
}

@keyframes node-pulse {
  0%,
  100% {
    opacity: 0.35;
    transform: scale(1);
  }

  50% {
    opacity: 0.85;
    transform: scale(1.25);
  }
}

@keyframes dot-float {
  0%,
  100% {
    opacity: 0.45;
    transform: translate3d(0, 0, 0);
  }

  50% {
    opacity: 0.9;
    transform: translate3d(8px, -16px, 0);
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .login-container,
  .login-container :deep(*) {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
