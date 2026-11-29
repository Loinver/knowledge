<script setup lang="ts">
/**
 * 认证页的标题区。
 *
 * 四个认证页（登录 / 注册 / 忘记 / 重置）共用同一版式：
 * 身份标题 + 一行任务说明，让右侧表单区有稳定的视觉起点。
 */
defineProps<{ title: string; subtitle?: string }>()
</script>

<template>
  <header class="auth-heading">
    <h1>{{ title }}</h1>
    <p v-if="subtitle">{{ subtitle }}</p>
  </header>
</template>

<style scoped>
.auth-heading {
  margin-bottom: 24px;
  padding-bottom: 0;
}
.auth-heading h1 {
  margin: 0;
  color: var(--foreground-primary);
  font-size: 26px;
  font-weight: 650;
  line-height: 1.35;
  letter-spacing: -0.025em;
}
.auth-heading p {
  margin: 10px 0 0;
  color: var(--foreground-muted);
  font-size: 14px;
  line-height: 1.7;
}
</style>
