<template>
  <div class="full-page">
    <div class="full-layout">
      <aside v-if="!isMobile" class="full-sidebar">
        <div class="full-sidebar__nav">
          <SidebarNav :active-tab="currentTab" @select="handleTabChange" />
        </div>
        <div class="full-sidebar__history">
          <HistoryList
            :sessions="sessions"
            :loading="sessionStore.loading"
            :active-session-id="sessionId"
            @select="handleSessionSelect"
            @create="handleNewSession"
            @search="handleSearch"
          />
        </div>
      </aside>
      <main class="full-main">
        <ChatArea
          :tab="currentTab"
          :session-id="sessionId"
          :is-mobile="isMobile"
          @start-new="handleNewSession"
          @use-example="handleExample"
          @toggle-sidebar="openDrawer"
        />
        <InputBar
          v-model="draft"
          :disabled="inputDisabled"
          :placeholder="inputPlaceholder"
          :submit-label="submitLabel"
          @submit="handleSubmit"
          @pick-attachment="notifyAttachment"
          @toggle-language="notifyLanguage"
          @start-voice="notifyVoice"
          @clear="handleClear"
        />
      </main>
    </div>
    <el-drawer
      v-model="drawerVisible"
      direction="ltr"
      size="260px"
      custom-class="full-sidebar-drawer"
      :with-header="false"
    >
      <div class="full-drawer__body">
        <SidebarNav :active-tab="currentTab" @select="handleTabChange" />
        <HistoryList
          :sessions="sessions"
          :loading="sessionStore.loading"
          :active-session-id="sessionId"
          @select="handleSessionSelect"
          @create="handleNewSession"
          @search="handleSearch"
        />
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import ChatArea from '@/components/ChatArea.vue'
import HistoryList from '@/components/HistoryList.vue'
import InputBar from '@/components/InputBar.vue'
import SidebarNav from '@/components/SidebarNav.vue'
import type { TabKey } from '@/types'
import { useSessionStore } from '@/store/sessionStore'
import { useUIStore } from '@/store/uiStore'

const router = useRouter()
const route = useRoute()
const sessionStore = useSessionStore()
const uiStore = useUIStore()

const TABS: TabKey[] = ['qa', 'write', 'kb', 'data', 'meeting', 'vision']
const DEFAULT_TAB: TabKey = 'qa'

const ensureValidTab = () => {
  const raw = route.query.tab
  if (typeof raw !== 'string' || !TABS.includes(raw as TabKey)) {
    router.replace({
      path: route.path,
      query: { ...route.query, tab: DEFAULT_TAB },
    })
  }
}

ensureValidTab()

watch(
  () => route.query.tab,
  () => ensureValidTab(),
)

const currentTab = computed<TabKey>(() => {
  const raw = route.query.tab
  if (typeof raw === 'string' && TABS.includes(raw as TabKey)) {
    return raw as TabKey
  }
  return DEFAULT_TAB
})

const sessionId = computed(() => {
  const raw = route.params.id
  return typeof raw === 'string' ? raw : null
})

watch(
  currentTab,
  (tab) => {
    if (sessionStore.currentTab !== tab) {
      sessionStore.setCurrentTab(tab)
    }
  },
  { immediate: true },
)

watch(
  sessionId,
  (id) => {
    sessionStore.setCurrentSession(id)
  },
  { immediate: true },
)

const sessions = computed(() => sessionStore.sessions)

const draft = ref('')

const inputDisabled = computed(() => currentTab.value !== 'qa')
const inputPlaceholder = computed(() =>
  currentTab.value === 'qa'
    ? '请输入您的问题，Enter 发送 / Shift+Enter 换行'
    : '该功能暂未开放，敬请期待',
)
const submitLabel = computed(() => (currentTab.value === 'qa' ? '发送' : '待上线'))

const viewportWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1440)

const updateWidth = () => {
  viewportWidth.value = typeof window !== 'undefined' ? window.innerWidth : viewportWidth.value
}

onMounted(() => {
  updateWidth()
  window.addEventListener('resize', updateWidth)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateWidth)
})

const isMobile = computed(() => viewportWidth.value < 1024)

const drawerVisible = computed({
  get: () => uiStore.drawerVisible,
  set: (val: boolean) => uiStore.setDrawerVisible(val),
})

watch(isMobile, (value) => {
  if (!value) {
    drawerVisible.value = false
  }
})

const handleTabChange = (tab: TabKey) => {
  const targetPath = sessionId.value ? `/session/${sessionId.value}` : '/full'
  router.push({ path: targetPath, query: { tab } })
  drawerVisible.value = false
}

const handleSessionSelect = (targetSessionId: string) => {
  router.push({ path: `/session/${targetSessionId}`, query: { tab: currentTab.value } })
  drawerVisible.value = false
}

const handleNewSession = () => {
  draft.value = ''
  sessionStore.setCurrentSession(null)
  router.push({ path: '/full', query: { tab: DEFAULT_TAB } })
}

const handleExample = (question: string) => {
  draft.value = question
}

const handleSubmit = (value: string) => {
  if (!value) return
  ElMessage({
    message: `已提交示例问题：${value}`,
    type: 'success',
  })
  draft.value = ''
}

const notifyAttachment = () => {
  ElMessage.info('附件上传功能即将上线')
}

const notifyLanguage = () => {
  ElMessage.info('语言切换功能即将上线')
}

const notifyVoice = () => {
  ElMessage.info('语音输入功能即将上线')
}

const handleClear = () => {
  draft.value = ''
}

const openDrawer = () => {
  drawerVisible.value = true
}

const handleSearch = (keyword: string) => {
  console.debug('[history-search]', keyword)
}
</script>

<style scoped>
.full-page {
  min-height: 100vh;
  padding: 24px;
  background: var(--ai-app-bg);
  box-sizing: border-box;
}

.full-layout {
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 24px;
  align-items: stretch;
}

.full-sidebar {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: calc(100vh - 48px);
}

.full-sidebar__nav {
  flex-shrink: 0;
}

.full-sidebar__history {
  flex: 1;
  min-height: 0;
}

.full-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0;
}

.full-sidebar-drawer {
  background: var(--ai-app-bg);
  padding: 16px 12px 24px;
}

.full-drawer__body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  height: 100%;
}

@media (max-width: 1439px) {
  .full-page {
    padding: 16px;
  }

  .full-layout {
    gap: 16px;
  }
}

@media (max-width: 1023px) {
  .full-page {
    padding: 0;
  }

  .full-layout {
    grid-template-columns: 1fr;
  }
}
</style>
