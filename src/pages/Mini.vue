<template>
  <div class="mini-page">
    <el-empty description="精简模式暂不提供完整功能，请使用完整版界面">
      <template #default>
        <p class="mini-tip">所有智能对话、历史记录与文件能力请前往完整界面体验。</p>
        <el-button type="primary" @click="goFull">进入完整界面</el-button>
      </template>
    </el-empty>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()

const goFull = () => {
  router.push({ path: '/full', query: { tab: 'qa' } })
}
</script>

<style scoped>
.mini-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--ai-app-bg);
}

.mini-tip {
  margin-bottom: 16px;
  color: var(--ai-text-secondary);
}
</style>
