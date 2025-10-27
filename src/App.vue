<template>
  <div class="app-root">
    <router-view />
  </div>
</template>

<script setup lang="ts">
import { useUserStore } from '@/store/userStore'

const userStore = useUserStore()
userStore.hydrate()
</script>

<style scoped>
.app-root {
  min-height: 100vh;
  background-color: var(--ai-app-bg);
  color: var(--ai-text-primary);
}
</style>
