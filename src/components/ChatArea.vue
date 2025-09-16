<template>
  <section class="chat-area">
    <header class="chat-area__header">
      <div class="chat-area__title-group">
        <el-button
          v-if="isMobile"
          class="chat-area__menu"
          circle
          text
          @click="emit('toggle-sidebar')"
        >
          <el-icon><Menu /></el-icon>
        </el-button>
        <div class="chat-area__title-text">
          <h1 class="chat-area__title">{{ headerTitle }}</h1>
          <p class="chat-area__subtitle">{{ headerDescription }}</p>
        </div>
      </div>
      <div class="chat-area__actions">
        <el-button type="primary" plain size="small" @click="emit('start-new')">新建会话</el-button>
      </div>
    </header>
    <div class="chat-area__body">
      <template v-if="tab === 'qa'">
        <div v-if="sessionId" class="chat-area__history-placeholder">
          <el-empty description="继续对话，或在输入框提出新问题" :image-size="120" />
        </div>
        <div v-else class="chat-area__examples">
          <h3 class="chat-area__examples-title">示例问题</h3>
          <p class="chat-area__examples-subtitle">点击即可快速填充到输入框</p>
          <div class="chat-area__examples-list">
            <button
              v-for="question in qaExamples"
              :key="question"
              type="button"
              class="chat-area__example"
              @click="emit('use-example', question)"
            >
              <el-icon class="chat-area__example-icon"><Promotion /></el-icon>
              <span>{{ question }}</span>
            </button>
          </div>
        </div>
      </template>
      <template v-else>
        <div class="chat-area__coming-soon">
          <el-empty :description="comingSoonDescription" :image-size="140">
            <template #default>
              <p class="chat-area__coming-text">功能正在建设中，敬请期待。</p>
            </template>
          </el-empty>
        </div>
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import { Menu, Promotion } from '@element-plus/icons-vue'
import { computed } from 'vue'

import type { TabKey } from '@/types'

const props = defineProps<{
  tab: TabKey
  sessionId?: string | null
  isMobile?: boolean
}>()

const emit = defineEmits<{
  (event: 'start-new'): void
  (event: 'use-example', question: string): void
  (event: 'toggle-sidebar'): void
}>()

const qaExamples = [
  '帮我总结本周项目亮点，给领导做周报开场',
  '根据制度《差旅管理办法》，出差审批需要哪些材料？',
  '请生成一封回访客户的邮件模板，语气专业友好',
]

const headerTitle = computed(() => {
  switch (props.tab) {
    case 'qa':
      return '通用问答'
    case 'write':
      return '智能写作'
    case 'kb':
      return '知识库问答'
    case 'data':
      return '私域数据库'
    case 'meeting':
      return '会议纪要'
    case 'vision':
      return '影像识别'
    default:
      return 'AI 助手'
  }
})

const headerDescription = computed(() => {
  switch (props.tab) {
    case 'qa':
      return '结合企业知识库与大模型，为你解答业务问题'
    case 'write':
      return '多场景写作模板即将上线，敬请期待'
    case 'kb':
      return '选择特定知识库进行精准问答'
    case 'data':
      return '与企业数据对话，洞察业务指标'
    case 'meeting':
      return '上传会议录音，自动生成纪要与行动项'
    case 'vision':
      return '上传图片或视频，获取智能分析结果'
    default:
      return ''
  }
})

const comingSoonDescription = computed(() => {
  switch (props.tab) {
    case 'write':
      return '智能写作功能即将开放'
    case 'kb':
      return '知识库问答正在准备中'
    case 'data':
      return '私域数据库即将上线'
    case 'meeting':
      return '会议纪要功能即将上线'
    case 'vision':
      return '影像识别功能即将上线'
    default:
      return '功能建设中'
  }
})
</script>

<style scoped>
.chat-area {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--ai-surface);
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
}

.chat-area__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
}

.chat-area__title-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.chat-area__menu {
  border-radius: 12px;
  border: 1px solid var(--ai-border-subtle);
  width: 40px;
  height: 40px;
}

.chat-area__title-text {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.chat-area__title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--ai-text-primary);
}

.chat-area__subtitle {
  margin: 0;
  font-size: 14px;
  color: var(--ai-text-secondary);
}

.chat-area__actions {
  display: flex;
  gap: 12px;
}

.chat-area__body {
  flex: 1;
  overflow: auto;
}

.chat-area__examples {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 520px;
}

.chat-area__examples-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--ai-text-primary);
}

.chat-area__examples-subtitle {
  margin: -10px 0 0;
  font-size: 13px;
  color: var(--ai-text-secondary);
}

.chat-area__examples-list {
  display: grid;
  gap: 12px;
}

.chat-area__example {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px solid var(--ai-border-muted);
  background: var(--ai-surface-muted);
  color: var(--ai-text-primary);
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.chat-area__example:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
}

.chat-area__example-icon {
  color: var(--ai-brand-primary);
}

.chat-area__coming-soon {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
}

.chat-area__coming-text {
  margin-top: 12px;
  font-size: 14px;
  color: var(--ai-text-secondary);
}

.chat-area__history-placeholder {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
}

@media (max-width: 1023px) {
  .chat-area {
    padding: 20px;
    border-radius: 0;
    box-shadow: none;
  }

  .chat-area__header {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .chat-area__actions {
    width: 100%;
    justify-content: flex-start;
  }
}
</style>
