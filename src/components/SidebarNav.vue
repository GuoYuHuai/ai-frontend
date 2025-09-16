<template>
  <nav class="sidebar-nav">
    <div class="sidebar-nav__section">
      <h2 class="sidebar-nav__title">功能</h2>
      <ul class="sidebar-nav__list" role="menu">
        <li v-for="item in items" :key="item.key" role="none">
          <el-tooltip :content="item.description" placement="right" :disabled="!item.description">
            <button
              type="button"
              class="sidebar-nav__item"
              :class="{ 'is-active': item.key === activeTab }"
              role="menuitemradio"
              :aria-checked="item.key === activeTab"
              @click="handleSelect(item.key)"
            >
              <span class="sidebar-nav__indicator" aria-hidden="true"></span>
              <span class="sidebar-nav__label">{{ item.label }}</span>
              <el-badge
                v-if="item.badge"
                class="sidebar-nav__badge"
                :value="item.badge"
                type="danger"
              />
            </button>
          </el-tooltip>
        </li>
      </ul>
    </div>
  </nav>
</template>

<script setup lang="ts">
import type { TabKey } from '@/types'

type NavItem = {
  key: TabKey
  label: string
  description?: string
  badge?: string
}

const items: NavItem[] = [
  { key: 'qa', label: '通用问答', description: '企业内部知识库 + 大模型问答' },
  { key: 'write', label: '智能写作', description: '营销文案、邮件、制度模板快速生成' },
  { key: 'kb', label: '知识库问答', description: '选择专属知识库进行精准检索' },
  { key: 'data', label: '私域数据库', description: '结构化数据洞察与分析' },
  { key: 'meeting', label: '会议纪要', description: '音视频转写、纪要提炼与分发' },
  { key: 'vision', label: '影像识别', description: '图片/视频内容识别与解读' },
]

const props = defineProps<{
  activeTab: TabKey
}>()

const emit = defineEmits<{
  (event: 'select', key: TabKey): void
}>()

const handleSelect = (key: TabKey) => {
  if (key === props.activeTab) return
  emit('select', key)
}
</script>

<style scoped>
.sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 12px 12px 16px;
  background-color: var(--ai-surface-muted);
  border-radius: 12px;
}

.sidebar-nav__section + .sidebar-nav__section {
  border-top: 1px solid var(--ai-border-subtle);
  padding-top: 12px;
}

.sidebar-nav__title {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--ai-text-secondary);
}

.sidebar-nav__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sidebar-nav__item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--ai-text-primary);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s ease;
  text-align: left;
}

.sidebar-nav__item:hover {
  background-color: var(--ai-surface-hover);
}

.sidebar-nav__item.is-active {
  background-color: var(--ai-surface-active);
  color: var(--ai-brand-primary);
}

.sidebar-nav__indicator {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: currentColor;
  opacity: 0.4;
}

.sidebar-nav__item.is-active .sidebar-nav__indicator {
  opacity: 1;
}

.sidebar-nav__label {
  flex: 1;
  white-space: nowrap;
}

.sidebar-nav__badge :deep(.el-badge__content) {
  transform: translateY(-1px);
}
</style>
