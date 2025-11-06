<template>
  <section class="history-list">
    <header class="history-list__header">
      <el-input
        v-model="keyword"
        size="small"
        placeholder="搜索会话"
        clearable
        @input="emitSearch"
        @clear="emitSearch"
      >
        <template #prefix>
          <el-icon><Search /></el-icon>
        </template>
      </el-input>
    </header>
    <div ref="scrollContainer" class="history-list__content" @scroll="handleScroll">
      <el-skeleton v-if="loading" animated :rows="6" />
      <template v-else>
        <div v-if="!groups.length" class="history-list__empty">
          <el-empty description="还没有历史会话" :image-size="120">
            <template #default>
              <p class="history-list__empty-text">从左侧功能开始新的智能对话</p>
              <el-button type="primary" size="small" @click="emit('create')">新建会话</el-button>
            </template>
          </el-empty>
        </div>
        <div v-else class="history-list__groups">
          <section v-for="group in groups" :key="group.label" class="history-list__group">
            <h3 class="history-list__group-title">{{ group.label }}</h3>
            <ul class="history-list__items">
              <li
                v-for="item in group.items"
                :key="item.session_id"
                class="history-list__item"
                :class="{ 'is-active': item.session_id === activeSessionId }"
              >
                <div class="history-list__item-body" @click="emit('select', item.session_id)">
                  <div class="history-list__item-main">
                    <span class="history-list__item-title">{{ item.title || defaultTitle(item.tab) }}</span>
                  </div>
                  <div class="history-list__item-meta">
                    <span class="history-list__item-tab">{{ tabLabel(item.tab) }}</span>
                    <span class="history-list__item-time">{{ formatRelativeTime(item.last_active) }}</span>
                  </div>
                </div>
                <div class="history-list__item-actions">
                  <el-tooltip content="重命名" placement="top">
                    <el-button
                      text
                      circle
                      size="small"
                      @click.stop="emit('rename', item.session_id)"
                    >
                      <el-icon><Edit /></el-icon>
                    </el-button>
                  </el-tooltip>
                  <el-tooltip content="删除" placement="top">
                    <el-button
                      text
                      circle
                      size="small"
                      type="danger"
                      @click.stop="emit('delete', item.session_id)"
                    >
                      <el-icon><Delete /></el-icon>
                    </el-button>
                  </el-tooltip>
                </div>
              </li>
            </ul>
          </section>
        </div>
        <div v-if="loadingMore" class="history-list__loading">正在加载更多…</div>
        <div v-else-if="hasMore" class="history-list__load-tip">向下滚动以加载更多</div>
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import { Delete, Edit, Search } from '@element-plus/icons-vue'
import { computed, ref, watch } from 'vue'

import type { SessionItem, TabKey } from '@/types'
import { formatRelativeTime, getDateGroupLabel } from '@/utils/date'

const DEFAULT_SESSION_TITLE = '新建会话'

type SessionGroup = {
  label: string
  items: SessionItem[]
}

const TAB_LABELS: Record<TabKey, string> = {
  qa: '通用问答',
  write: '智能写作',
  kb: '知识库问答',
  data: '私域数据库',
  meeting: '会议纪要',
  vision: '影像识别',
}

const props = defineProps<{
  sessions: SessionItem[]
  loading?: boolean
  loadingMore?: boolean
  hasMore?: boolean
  activeSessionId?: string | null
}>()

const emit = defineEmits<{
  (event: 'select', sessionId: string): void
  (event: 'create'): void
  (event: 'search', keyword: string): void
  (event: 'rename', sessionId: string): void
  (event: 'delete', sessionId: string): void
  (event: 'load-more'): void
}>()

const keyword = ref('')
const scrollContainer = ref<HTMLElement | null>(null)

const filteredSessions = computed(() => {
  if (!keyword.value) return props.sessions
  const q = keyword.value.toLowerCase()
  return props.sessions.filter((item) => {
    const title = item.title?.toLowerCase() ?? ''
    return title.includes(q)
  })
})

const groups = computed<SessionGroup[]>(() => {
  const record = new Map<string, SessionItem[]>()
  filteredSessions.value.forEach((item) => {
    const label = getDateGroupLabel(item.last_active)
    const list = record.get(label) ?? []
    list.push(item)
    record.set(label, list)
  })
  return Array.from(record.entries()).map(([label, items]) => ({
    label,
    items: items.sort((a, b) => new Date(b.last_active).getTime() - new Date(a.last_active).getTime()),
  }))
})

const emitSearch = () => {
  emit('search', keyword.value)
}

const SCROLL_TRIGGER_OFFSET = 48

const handleScroll = (event: Event) => {
  const target = (event.target as HTMLElement) || scrollContainer.value
  if (!target) return
  if (props.loading || props.loadingMore || !props.hasMore) return
  if (target.scrollHeight - target.scrollTop - target.clientHeight <= SCROLL_TRIGGER_OFFSET) {
    emit('load-more')
  }
}

watch(
  () => props.sessions,
  () => {
    if (!props.sessions.length) {
      keyword.value = ''
    }
  },
)

const tabLabel = (tab: TabKey) => TAB_LABELS[tab]

const defaultTitle = (tab: TabKey) => (tab === 'qa' ? DEFAULT_SESSION_TITLE : `${TAB_LABELS[tab]}会话`)

const hasMore = computed(() => Boolean(props.hasMore))
</script>

<style scoped>
.history-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  background: var(--ai-surface);
  height: 100%;
}

.history-list__header {
  position: sticky;
  top: 0;
  z-index: 1;
}

.history-list__content {
  flex: 1;
  overflow: auto;
  padding-right: 4px;
}

.history-list__loading,
.history-list__load-tip {
  padding: 12px 8px 0;
  font-size: 12px;
  color: var(--ai-text-tertiary);
  text-align: center;
}

.history-list__groups {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.history-list__group-title {
  margin: 0 0 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ai-text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.history-list__items {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.history-list__item {
  border-radius: 10px;
  padding: 10px 12px;
  background-color: var(--ai-surface-muted);
  transition: background-color 0.2s ease, box-shadow 0.2s ease;
  display: flex;
  align-items: center;
  gap: 12px;
}

.history-list__item:hover {
  background-color: var(--ai-surface-hover);
}

.history-list__item.is-active {
  background-color: var(--ai-surface-active);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
}

.history-list__item-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
  cursor: pointer;
}

.history-list__item-main {
  display: flex;
  align-items: center;
  gap: 8px;
}

.history-list__item-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--ai-text-primary);
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.history-list__item-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--ai-text-secondary);
}

.history-list__item-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.history-list__empty {
  padding: 24px 0;
}

.history-list__empty-text {
  margin: 8px 0;
  color: var(--ai-text-secondary);
  font-size: 14px;
}
</style>
