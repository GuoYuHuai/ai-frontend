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
            :loading-more="historyLoadingMore"
            :has-more="historyHasMore"
            :active-session-id="sessionId"
            @select="handleSessionSelect"
            @create="handleNewSession"
            @search="handleSearch"
            @rename="handleRenameSession"
            @delete="handleDeleteSession"
            @load-more="loadMoreHistories"
          />
        </div>
      </aside>
      <main class="full-main">
        <section class="full-auth-banner">
          <el-alert
            v-if="authStatus === 'error'"
            type="error"
            show-icon
            :closable="false"
            title="登录失败，无法访问智能助手"
          >
            <template #default>
              <div class="full-auth-banner__content">
                <span>{{ autoLoginErrorMessage }}</span>
                <el-button size="small" type="primary" :loading="autoLoginPending" @click="handleRetryLogin">
                  重新登录
                </el-button>
              </div>
            </template>
          </el-alert>
          <el-alert
            v-else-if="authStatus === 'pending'"
            type="info"
            show-icon
            :closable="false"
            title="正在连接 OA 单点登录..."
          />
          <div v-else-if="hasValidToken" class="full-auth-status">
            <span class="full-auth-status__text">
              当前用户：<strong>{{ currentUserLabel }}</strong>
            </span>
          </div>
        </section>
        <ChatArea
          class="full-main__chat"
          :tab="currentTab"
          :session-id="activeHistoryId"
          :is-mobile="isMobile"
          :messages="chat.messages"
          :upload-tasks="uploadTasks"
          :attachments="completedAttachments"
          :history-files="historyFiles"
          :is-streaming="chat.streaming"
          :is-sending="chat.sending"
          :chat-enabled="chatEnabled"
          @start-new="handleNewSession"
          @use-example="handleExample"
          @toggle-sidebar="openDrawer"
          @remove-attachment="handleRemoveAttachment"
          @view-attachment="handleViewAttachmentDetail"
          @delete-attachment="handleDeleteAttachment"
        />
        <InputBar
          class="full-main__input"
          v-model="draft"
          v-model:thinking-enabled="thinkingEnabled"
          :disabled="inputDisabled"
          :placeholder="inputPlaceholder"
          :submit-label="submitLabel"
          :streaming="chat.streaming.value"
          :stopping="chat.isCancelling.value"
          :can-stop="chat.canStop.value"
          @submit="handleSubmit"
          @pick-attachment="handlePickAttachment"
          @toggle-language="notifyLanguage"
          @start-voice="notifyVoice"
          @clear="handleClear"
          @stop="handleStop"
        />
        <input ref="fileInputRef" class="full-file-input" type="file" multiple @change="handleFileChange" />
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
          :loading-more="historyLoadingMore"
          :has-more="historyHasMore"
          :active-session-id="sessionId"
          @select="handleSessionSelect"
          @create="handleNewSession"
          @search="handleSearch"
          @rename="handleRenameSession"
          @delete="handleDeleteSession"
          @load-more="loadMoreHistories"
        />
      </div>
    </el-drawer>
    <el-dialog
      v-model="fileDetailDialogVisible"
      :title="`附件详情：${fileDetailName || ''}`"
      width="480px"
    >
      <el-skeleton v-if="fileDetailLoading" :rows="4" animated />
      <template v-else>
        <el-alert
          v-if="fileDetailError"
          :closable="false"
          type="error"
          :title="fileDetailError"
          class="full-file-detail__alert"
          show-icon
        />
        <div v-if="fileDetailData" class="full-file-detail">
          <div class="full-file-detail__row">
            <span class="full-file-detail__label">文件名</span>
            <span class="full-file-detail__value">
              {{ fileDetailData.file_name || fileDetailName || '未知文件' }}
            </span>
          </div>
          <div class="full-file-detail__row">
            <span class="full-file-detail__label">文件大小</span>
            <span class="full-file-detail__value">
              {{ formatFileSize(fileDetailData.size ?? 0) }}
            </span>
          </div>
          <div v-if="fileDetailData.file_ext" class="full-file-detail__row">
            <span class="full-file-detail__label">扩展名</span>
            <span class="full-file-detail__value">{{ fileDetailData.file_ext }}</span>
          </div>
          <div v-if="fileDetailData.mime_type" class="full-file-detail__row">
            <span class="full-file-detail__label">MIME</span>
            <span class="full-file-detail__value">{{ fileDetailData.mime_type }}</span>
          </div>
          <div v-if="fileDetailData.hash" class="full-file-detail__row">
            <span class="full-file-detail__label">SHA256</span>
            <span class="full-file-detail__value full-file-detail__value--monospace">
              {{ fileDetailData.hash }}
            </span>
          </div>
          <div v-if="fileDetailData.created_at" class="full-file-detail__row">
            <span class="full-file-detail__label">上传时间</span>
            <span class="full-file-detail__value">
              {{ formatDateTime(fileDetailData.created_at) }}
            </span>
          </div>
        </div>
        <p v-else-if="!fileDetailError" class="full-file-detail__empty">暂无详情可显示</p>
      </template>
      <template #footer>
        <el-button @click="fileDetailDialogVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import ChatArea from '@/components/ChatArea.vue'
import HistoryList from '@/components/HistoryList.vue'
import InputBar from '@/components/InputBar.vue'
import SidebarNav from '@/components/SidebarNav.vue'
import { createHistory, deleteHistory, editHistory, fetchHistoryDetail, fetchHistoryList } from '@/apis/history'
import { deleteFiles, fetchFileDetail, type FileDetailResponse } from '@/apis/upload'
import { CHAT_FEATURE_ENABLED } from '@/config'
import { useAuth } from '@/composables/useAuth'
import { useTokenKeepAlive } from '@/composables/useTokenKeepAlive'
import type { Attachment, ChatMessage, HistoryDetail, HistorySummary, SessionItem, TabKey } from '@/types'
import { useChatSession } from '@/composables/useChatSession'
import { useUploader, UPLOAD_CANCELLED_MESSAGE } from '@/composables/useUploader'
import type { UploadTask } from '@/composables/useUploader'
import { useSessionStore } from '@/store/sessionStore'
import { useUIStore } from '@/store/uiStore'
import { formatDateTime } from '@/utils/date'
import { formatFileSize } from '@/utils/file'

const router = useRouter()
const route = useRoute()
const sessionStore = useSessionStore()
const uiStore = useUIStore()
const chat = useChatSession()
const { user, hasValidToken, autoLoading, autoError, autoLoginWithCookie } = useAuth()
useTokenKeepAlive({
  refreshSkewMs: 60_000,
  onError: () => {},
  silent: true,
})
const uploader = useUploader({
  chunkSize: 2 * 1024 * 1024,
  concurrency: 2,
  validation: { maxSize: 50 * 1024 * 1024 },
})
const chatEnabled = CHAT_FEATURE_ENABLED
const hasUserName = computed(() => {
  const name = user.value?.name
  return typeof name === 'string' && name.trim().length > 0
})
const autoLoginState = ref<'idle' | 'pending' | 'error' | 'success'>(
  hasValidToken.value && hasUserName.value ? 'success' : 'idle',
)
const autoLoginPending = computed(() => autoLoading.value || autoLoginState.value === 'pending')
const autoLoginErrorMessage = computed(
  () => autoError.value || '请确认已在 OA 系统登录后刷新页面。',
)
const authStatus = computed<'idle' | 'pending' | 'error' | 'success'>(() => {
  if (hasValidToken.value && hasUserName.value) return 'success'
  if (autoLoginState.value === 'error') return 'error'
  if (autoLoginPending.value) return 'pending'
  return 'idle'
})

const attemptAutoLogin = async (options: { force?: boolean; silent?: boolean } = {}) => {
  if (hasValidToken.value && hasUserName.value && !options.force) {
    autoLoginState.value = 'success'
    return true
  }
  if (autoLoginPending.value) {
    return hasUserName.value
  }
  autoLoginState.value = 'pending'
  try {
    await autoLoginWithCookie({ force: options.force })
    if (hasUserName.value) {
      autoLoginState.value = 'success'
      return true
    }
    autoLoginState.value = 'error'
    if (!options.silent) {
      ElMessage.error(autoLoginErrorMessage.value)
    }
    return false
  } catch (error) {
    autoLoginState.value = 'error'
    if (!options.silent) {
      const message = error instanceof Error ? error.message : autoLoginErrorMessage.value
      ElMessage.error(message)
    }
    return false
  }
}

const handleRetryLogin = (force = false) => {
  void attemptAutoLogin({ force, silent: false })
}
const historyFiles = ref<Attachment[]>([])
const fileDetailDialogVisible = ref(false)
const fileDetailLoading = ref(false)
const fileDetailError = ref<string | null>(null)
const fileDetailData = ref<FileDetailResponse | null>(null)
const fileDetailName = ref('')

const DEFAULT_SESSION_TITLE = '新建会话'
const SESSION_TITLE_MAX_LENGTH = 8
const SESSION_TITLE_ELLIPSIS = '...'
const HISTORY_PAGE_SIZE = 20
const nowIsoString = () => new Date().toISOString()

const coerceIsoString = (value?: unknown): string => {
  if (value instanceof Date) {
    return value.toISOString()
  }
  if (typeof value === 'number') {
    const numeric = value < 1e12 ? value * 1000 : value
    return new Date(numeric).toISOString()
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) {
      return nowIsoString()
    }
    const numeric = Number(trimmed)
    if (!Number.isNaN(numeric)) {
      const normalized = numeric < 1e12 ? numeric * 1000 : numeric
      return new Date(normalized).toISOString()
    }
    const parsed = Date.parse(trimmed)
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString()
    }
  }
  return nowIsoString()
}

const normalizeMessageText = (text: string): string => text.replace(/\s+/g, ' ').trim()

const extractUserMessageText = (message: ChatMessage | null | undefined): string => {
  if (!message) return ''
  const segments = Array.isArray(message.segments) ? message.segments : []
  const collected: string[] = []
  segments.forEach((segment) => {
    if (segment.type !== 'text' || typeof segment.content !== 'string') return
    const normalized = normalizeMessageText(segment.content)
    if (normalized) {
      collected.push(normalized)
    }
  })
  if (collected.length) {
    return normalizeMessageText(collected.join(' '))
  }
  if (typeof message.content === 'string') {
    return normalizeMessageText(message.content)
  }
  return ''
}

const resolveLatestUserTitleCandidate = (
  message: string,
  historyMessages: ChatMessage[],
): string | null => {
  const normalizedCurrent = normalizeMessageText(message)
  if (normalizedCurrent) {
    return normalizedCurrent
  }
  const reversed = [...historyMessages].reverse()
  for (const entry of reversed) {
    if (entry.role !== 'user') continue
    const text = extractUserMessageText(entry)
    if (text) {
      return text
    }
  }
  return null
}

const shouldUseDefaultTitle = (name: string | null | undefined): boolean => {
  if (!name) return true
  const trimmed = name.trim()
  if (!trimmed) return true
  return trimmed === DEFAULT_SESSION_TITLE
}

const extractErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message) {
    return error.message
  }
  if (typeof error === 'string' && error) {
    return error
  }
  if (
    typeof error === 'object' &&
    error &&
    'message' in error &&
    typeof (error as Record<string, unknown>).message === 'string'
  ) {
    return (error as Record<string, unknown>).message as string
  }
  return fallback
}

const isIgnorableFileDeleteMessage = (message: string): boolean => {
  if (!message) return false
  return /任务不存在|not\s*found/i.test(message)
}

const truncateSessionTitle = (value: string): string => {
  const trimmed = value.trim()
  if (!trimmed) return ''
  const characters = Array.from(trimmed)
  if (characters.length <= SESSION_TITLE_MAX_LENGTH) {
    return trimmed
  }
  return `${characters.slice(0, SESSION_TITLE_MAX_LENGTH).join('')}${SESSION_TITLE_ELLIPSIS}`
}

const determineTitleAfterMessage = async (
  historyId: string,
  message: string,
  messages: ChatMessage[],
  current?: SessionItem | null,
): Promise<{ title: string; updated: boolean }> => {
  const existingTitle = current?.title ?? DEFAULT_SESSION_TITLE
  const candidateRaw = resolveLatestUserTitleCandidate(message, messages)
  const candidate = candidateRaw ? truncateSessionTitle(candidateRaw) : ''
  if (!candidate || candidate === existingTitle) {
    return { title: existingTitle, updated: false }
  }
  try {
    await editHistory({ id: historyId, name: candidate })
    return { title: candidate, updated: true }
  } catch (error) {
    console.error('[history] failed to auto rename session', error)
    return { title: existingTitle, updated: false }
  }
}

interface HistoryLike {
  id: string
  name?: string
  created_at?: string
  updated_at?: string
}

const normalizeAttachmentRecord = (value: unknown): Attachment | null => {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const fileId =
    (typeof record.file_id === 'string' && record.file_id) ||
    (typeof record.id === 'string' && record.id) ||
    null
  const filename =
    (typeof record.filename === 'string' && record.filename) ||
    (typeof record.file_name === 'string' && record.file_name) ||
    null
  const sizeValue = record.size ?? record.file_size
  const size = typeof sizeValue === 'number' && Number.isFinite(sizeValue) ? sizeValue : 0
  const mime = typeof record.mime === 'string' ? record.mime : undefined
  if (!fileId || !filename) return null
  return {
    file_id: fileId,
    filename,
    size,
    mime,
  }
}

const HISTORY_FILE_STORAGE_KEY = 'ai.history.attachments.v1'

const loadPersistedAttachmentMap = (): Record<string, Attachment[]> => {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(HISTORY_FILE_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return {}
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>)
        .filter((entry): entry is [string, unknown[]] => Array.isArray(entry[1]))
        .map(([id, list]) => [
          id,
          (list as unknown[])
            .map((item) => normalizeAttachmentRecord(item))
            .filter((item): item is Attachment => Boolean(item)),
        ]),
    )
  } catch (error) {
    console.warn('[history] failed to restore attachment cache', error)
    return {}
  }
}

const persistedAttachmentMap = ref<Record<string, Attachment[]>>(loadPersistedAttachmentMap())

const persistAttachmentMap = () => {
  if (typeof window === 'undefined') return
  try {
    const serialized = JSON.stringify(persistedAttachmentMap.value)
    window.localStorage.setItem(HISTORY_FILE_STORAGE_KEY, serialized)
  } catch (error) {
    console.warn('[history] failed to persist attachment cache', error)
  }
}

const mergeAttachmentList = (base: Attachment[], extra: Attachment[]): Attachment[] => {
  const map = new Map<string, Attachment>()
  base.forEach((item) => {
    map.set(item.file_id, { ...item })
  })
  extra.forEach((item) => {
    map.set(item.file_id, { ...item })
  })
  return Array.from(map.values())
}

const getPersistedAttachments = (id: string | null | undefined): Attachment[] => {
  if (!id) return []
  return persistedAttachmentMap.value[id] ? [...persistedAttachmentMap.value[id]] : []
}

const persistHistoryAttachments = (id: string, attachments: Attachment[]) => {
  if (!id) return
  if (!attachments.length) {
    delete persistedAttachmentMap.value[id]
  } else {
    persistedAttachmentMap.value = {
      ...persistedAttachmentMap.value,
      [id]: attachments.map((item) => ({ ...item })),
    }
  }
  persistAttachmentMap()
}

const applyHistoryAttachments = (list: unknown, options: { mergePersisted?: boolean } = {}) => {
  const normalized = Array.isArray(list)
    ? list
        .map((item) => normalizeAttachmentRecord(item))
        .filter((item): item is Attachment => Boolean(item))
    : []
  const currentId = activeHistoryId.value
  const persisted = options.mergePersisted === false ? [] : getPersistedAttachments(currentId)
  const merged = mergeAttachmentList(normalized, persisted)
  historyFiles.value = merged
  if (currentId) {
    persistHistoryAttachments(currentId, merged)
  }
}

const THINKING_STORAGE_KEY = 'ai.chat.enableThinking'

const thinkingEnabled = ref(true)

if (typeof window !== 'undefined') {
  const storedThinking = window.localStorage.getItem(THINKING_STORAGE_KEY)
  if (storedThinking === '0') {
    thinkingEnabled.value = false
  } else if (storedThinking === '1') {
    thinkingEnabled.value = true
  }
}

watch(
  thinkingEnabled,
  (value) => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(THINKING_STORAGE_KEY, value ? '1' : '0')
    } catch (error) {
      console.warn('[chat] failed to persist thinking preference', error)
    }
  },
  { immediate: false },
)

const mapHistoryToSession = (item: HistoryLike, existing?: SessionItem | null): SessionItem => {
  const created = coerceIsoString(item.created_at)
  const updatedSource = item.updated_at ?? item.created_at ?? created
  const updated = coerceIsoString(updatedSource)
  const rawName = typeof item.name === 'string' ? item.name.trim() : ''
  const existingTitle = existing?.title?.trim() ?? ''
  let title: string

  if (!rawName) {
    title = existingTitle || DEFAULT_SESSION_TITLE
  } else if (shouldUseDefaultTitle(rawName) && existingTitle && !shouldUseDefaultTitle(existingTitle)) {
    title = existingTitle
  } else if (shouldUseDefaultTitle(rawName)) {
    title = DEFAULT_SESSION_TITLE
  } else {
    title = rawName
  }

  return {
    session_id: item.id,
    title,
    tab: existing?.tab ?? 'qa',
    created: existing?.created ?? created,
    last_active: updated,
    favorite: existing?.favorite,
  }
}

const historiesInitialized = ref(false)
const historyDetailLoading = ref(false)
const latestHistoryDetailId = ref<string | null>(null)
// 标记“刚刚在当前页面新建”的会话，用于避免立即再次拉取详情导致首条消息被覆盖
const justCreatedHistoryId = ref<string | null>(null)


const TABS: TabKey[] = ['qa', 'write', 'kb', 'data', 'meeting', 'vision']
const DEFAULT_TAB: TabKey = 'qa'

const historyPage = ref(0)
const historyHasMore = ref(true)
const historyLoadingMore = ref(false)

interface LoadHistoryOptions {
  page?: number
  append?: boolean
  reset?: boolean
}

const loadHistoryList = async (options: LoadHistoryOptions = {}) => {
  if (!hasValidToken.value) return
  const previousSessions = sessionStore.sessions.slice()
  const { page = options.append ? historyPage.value + 1 : 1, append = false, reset = false } = options
  if (append) {
    if (!historyHasMore.value || historyLoadingMore.value) {
      return
    }
  }
  if (reset) {
    historyPage.value = 0
    historyHasMore.value = true
    sessionStore.setHasMore(true)
    if (!append) {
      sessionStore.setSessions([])
    }
  }

  const isLoadMore = append && page > 1
  if (isLoadMore) {
    historyLoadingMore.value = true
  } else {
    sessionStore.setLoading(true)
  }

  try {
    const response = await fetchHistoryList({ page, page_size: HISTORY_PAGE_SIZE })
    const list = Array.isArray(response.items) ? response.items : []
    const mapped: SessionItem[] = list
      .filter((item): item is HistorySummary => Boolean(item && typeof item.id === 'string'))
      .map((item) =>
        mapHistoryToSession(
          {
            id: item.id,
            name: item.name,
            created_at: item.created_at,
            updated_at: item.updated_at,
          },
          previousSessions.find((session) => session.session_id === item.id) ?? null,
        ),
      )

    if (append) {
      sessionStore.appendSessions(mapped)
    } else {
      sessionStore.setSessions(mapped)
    }

    const totalPages = typeof response.pages === 'number' ? response.pages : null
    const totalItems = typeof response.total === 'number' ? response.total : null
    const hasMore =
      totalPages != null
        ? page < totalPages
        : totalItems != null
        ? page * HISTORY_PAGE_SIZE < totalItems
        : list.length >= HISTORY_PAGE_SIZE

    historyHasMore.value = hasMore
    sessionStore.setHasMore(hasMore)
    historyPage.value = page
    historiesInitialized.value = true
  } catch (error) {
    console.error('[history] failed to load list', error)
  } finally {
    if (isLoadMore) {
      historyLoadingMore.value = false
    } else {
      sessionStore.setLoading(false)
    }
  }
}

const loadMoreHistories = () => {
  void loadHistoryList({ append: true })
}

const loadHistoryDetail = async (id: string) => {
  if (!hasValidToken.value) return
  latestHistoryDetailId.value = id
  historyDetailLoading.value = true
  try {
    const detail: HistoryDetail = await fetchHistoryDetail({ id })
    if (latestHistoryDetailId.value !== id) return
    chat.setHistoryFromDetail(detail)
    applyHistoryAttachments(detail.final_file_list)
    sessionStore.upsertSession(
      mapHistoryToSession(
        {
          id: detail.id,
          name: detail.name,
          created_at: detail.created_at,
          updated_at: detail.updated_at,
        },
        sessionStore.sessions.find((session) => session.session_id === detail.id) ?? null,
      ),
    )
  } catch (error) {
    if (latestHistoryDetailId.value !== id) return
    console.error('[history] failed to load detail', error)
    chat.setHistoryId(id, { reset: true })
    applyHistoryAttachments([])
  } finally {
    if (latestHistoryDetailId.value === id) {
      historyDetailLoading.value = false
    }
  }
}

const createAndActivateHistory = async (): Promise<string | null> => {
  if (!hasValidToken.value) {
    const success = await attemptAutoLogin({ silent: false })
    if (!success) {
      ElMessage.warning('请先在 OA 系统完成登录后再创建会话')
      return null
    }
  }
  try {
    const created = await createHistory()
    if (!created?.id) {
      throw new Error('未获取到会话ID')
    }
    const summary = mapHistoryToSession({
      id: created.id,
      name: created.name,
      created_at: created.created_at,
      updated_at: created.updated_at,
    })
    const useDefaultTitle = shouldUseDefaultTitle(created.name)
    const normalizedSummary = useDefaultTitle
      ? { ...summary, title: DEFAULT_SESSION_TITLE }
      : summary
    sessionStore.upsertSession(normalizedSummary)
    if (useDefaultTitle) {
      const original = typeof created.name === 'string' ? created.name.trim() : ''
      if (original && original !== DEFAULT_SESSION_TITLE) {
        try {
          await editHistory({ id: created.id, name: DEFAULT_SESSION_TITLE })
        } catch (renameError) {
          console.warn('[history] failed to normalize initial title', renameError)
        }
      }
    }
    chat.setHistoryId(created.id, { reset: true })
    applyHistoryAttachments([], { mergePersisted: false })
    historiesInitialized.value = true
    // 记录这个会话是“当前页面刚刚创建”的
    justCreatedHistoryId.value = created.id
    return created.id

  } catch (error) {
    console.error('[history] failed to create', error)
    ElMessage.error('创建对话失败，请稍后重试')
    return null
  }
}

const ensureActiveHistory = async (): Promise<string | null> => {
  if (sessionId.value) {
    return sessionId.value
  }
  const createdId = await createAndActivateHistory()
  if (createdId) {
    router.push({ path: `/session/${createdId}`, query: { tab: currentTab.value } })
  }
  return createdId
}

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
  // 1）优先使用 /session/:id 的路由参数
  const paramId = typeof route.params.id === 'string' ? route.params.id : null
  if (paramId) return paramId

  // 2）兼容 mini 页通过 ?session=xxx 传进来的会话 ID
  const queryId = typeof route.query.session === 'string' ? route.query.session : null
  return queryId
})

const activeHistoryId = computed(() => chat.historyId.value ?? sessionId.value)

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
    (id, previous) => {
      sessionStore.setCurrentSession(id)

      if (!id) {
        latestHistoryDetailId.value = null
        chat.setHistoryId(null, { reset: true })
        applyHistoryAttachments([], { mergePersisted: false })
        return
      }

      // 如果这个会话是“刚刚在当前页面新建”的，不需要立刻拉一次详情，
      // 交给 sendMessage / 流式响应自己维护 messages，避免覆盖首条消息
      if (justCreatedHistoryId.value === id) {
        justCreatedHistoryId.value = null
        applyHistoryAttachments(getPersistedAttachments(id), { mergePersisted: false })
        return
      }

      if (id !== previous) {
        if (chat.historyId.value !== id) {
          chat.setHistoryId(id, { reset: true })
        }
        applyHistoryAttachments(getPersistedAttachments(id), { mergePersisted: false })
      }

      void loadHistoryDetail(id)
    },
    { immediate: true },
)

watch(
  () => chat.historyId.value,
  (id) => {
    if (!id || sessionId.value === id) return
    router.replace({ path: `/session/${id}`, query: { tab: currentTab.value } })
  },
)

watch(
  hasValidToken,
  (value) => {
    if (value && hasUserName.value) {
      autoLoginState.value = 'success'
      if (!historiesInitialized.value) {
        void loadHistoryList({ reset: true })
      }
      return
    }
    if (!value) {
      if (autoLoginState.value === 'success') {
        autoLoginState.value = 'idle'
      }
      historiesInitialized.value = false
      historyPage.value = 0
      historyHasMore.value = true
      historyLoadingMore.value = false
      sessionStore.setHasMore(true)
      sessionStore.setSessions([])
      chat.reset()
      applyHistoryAttachments([], { mergePersisted: false })
      void attemptAutoLogin({ silent: true })
    }
  },
  { immediate: true },
)

watch(
  hasUserName,
  (value, previous) => {
    if (value && hasValidToken.value) {
      if (autoLoginState.value !== 'success') {
        autoLoginState.value = 'success'
      }
      if (!historiesInitialized.value) {
        void loadHistoryList({ reset: true })
      }
      return
    }
    if (!value && hasValidToken.value && previous) {
      if (autoLoginState.value === 'success') {
        autoLoginState.value = 'idle'
      }
      void attemptAutoLogin({ force: true, silent: true })
    }
  },
)

const sessions = computed(() => sessionStore.sessions)

const currentUserLabel = computed(() => {
  const profile = user.value
  const name = typeof profile?.name === 'string' ? profile.name.trim() : ''
  if (name) return name
  const id = typeof profile?.id === 'string' ? profile.id.trim() : ''
  if (id) return id
  return '未知用户'
})

const draft = ref('')

const uploadTasks = computed<UploadTask[]>(() => uploader.tasks.value)
const completedAttachments = computed(() =>
  uploadTasks.value.filter((task) => task.status === 'success' && task.attachment),
)
const attachmentsForSend = computed(() =>
  completedAttachments.value.map((task) => task.attachment!).filter(Boolean),
)
const pendingUploadTasks = computed(() =>
  uploadTasks.value.filter((task) => task.status === 'pending' || task.status === 'uploading'),
)
const failedUploadTasks = computed(() =>
  uploadTasks.value.filter((task) => task.status === 'error'),
)

const hasPendingUploads = computed(() => pendingUploadTasks.value.length > 0)
const hasFailedUploads = computed(() => failedUploadTasks.value.length > 0)

const inputDisabled = computed(
  () =>
    currentTab.value !== 'qa' ||
    !hasValidToken.value ||
    hasPendingUploads.value ||
    chat.sending.value ||
    chat.streaming.value,
)

const inputPlaceholder = computed(() => {
  if (currentTab.value === 'qa') {
    if (!chatEnabled) {
      return '对话功能尚未接入后端接口，当前仅支持附件上传测试'
    }
    if (hasPendingUploads.value) {
      return '附件上传中，请稍候…'
    }
    return '请输入您的问题，Enter 发送 / Shift+Enter 换行'
  }
  return '该功能暂未开放，敬请期待'
})

const submitLabel = computed(() => {
  if (currentTab.value !== 'qa') return '待上线'
  if (!chatEnabled) return '待接入'
  if (!hasValidToken.value) return '登录中…'
  if (hasPendingUploads.value) return '上传中…'
  if (chat.sending.value || chat.streaming.value) return '生成中…'
  return '发送'
})

const viewportWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1440)

const updateWidth = () => {
  viewportWidth.value = typeof window !== 'undefined' ? window.innerWidth : viewportWidth.value
}

onMounted(() => {
  updateWidth()
  window.addEventListener('resize', updateWidth)
  void attemptAutoLogin({ silent: true })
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

watch(fileDetailDialogVisible, (visible) => {
  if (!visible) {
    fileDetailData.value = null
    fileDetailError.value = null
    fileDetailLoading.value = false
    fileDetailName.value = ''
  }
})

const fileInputRef = ref<HTMLInputElement | null>(null)

const handleTabChange = (tab: TabKey) => {
  const targetPath = sessionId.value ? `/session/${sessionId.value}` : '/full'
  router.push({ path: targetPath, query: { tab } })
  drawerVisible.value = false
}

const handleSessionSelect = (targetSessionId: string) => {
  router.push({ path: `/session/${targetSessionId}`, query: { tab: currentTab.value } })
  drawerVisible.value = false
}

const ensureAuthenticated = () => {
  if (hasValidToken.value) return true
  if (!autoLoginPending.value) {
    void attemptAutoLogin({ silent: false })
  }
  const message =
    authStatus.value === 'error'
      ? '登录失败，请点击上方重新登录后重试'
      : '正在尝试登录，请稍后再试'
  ElMessage.warning(message)
  return false
}

const handleRenameSession = async (targetSessionId: string) => {
  if (!ensureAuthenticated()) return
  const current = sessionStore.sessions.find((item) => item.session_id === targetSessionId)
  let promptResult: { value: string } | undefined
  try {
    promptResult = await ElMessageBox.prompt('请输入新的会话名称', '重命名会话', {
      inputValue: current?.title ?? '',
      inputPlaceholder: DEFAULT_SESSION_TITLE,
      confirmButtonText: '保存',
      cancelButtonText: '取消',
      closeOnClickModal: false,
    })
  } catch (error) {
    if (
      (typeof error === 'object' && error && 'action' in error) ||
      error === 'cancel' ||
      error === 'close'
    ) {
      return
    }
    console.error('[history] failed to open rename prompt', error)
    ElMessage.error('无法打开重命名弹窗，请稍后重试')
    return
  }

  const name = promptResult?.value?.trim()
  if (!name) {
    ElMessage.warning('会话名称不能为空')
    return
  }

  try {
    await editHistory({ id: targetSessionId, name })
    const now = nowIsoString()
    const updated: SessionItem = {
      session_id: targetSessionId,
      title: name,
      tab: current?.tab ?? 'qa',
      created: current?.created ?? now,
      last_active: current?.last_active ?? now,
      favorite: current?.favorite,
    }
    sessionStore.upsertSession(updated)
    await loadHistoryList({ page: 1, reset: true })
    ElMessage.success('会话名称已更新')
  } catch (error) {
    const message = error instanceof Error ? error.message : '重命名失败，请稍后重试'
    ElMessage.error(message)
  }
}

const handleDeleteSession = async (targetSessionId: string) => {
  if (!ensureAuthenticated()) return
  const current = sessionStore.sessions.find((item) => item.session_id === targetSessionId)
  try {
    await ElMessageBox.confirm(
      `确定要删除会话“${current?.title || DEFAULT_SESSION_TITLE}”吗？删除后不可恢复。`,
      '删除会话',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning',
        closeOnClickModal: false,
      },
    )
  } catch (error) {
    if (
      (typeof error === 'object' && error && 'action' in error) ||
      error === 'cancel' ||
      error === 'close'
    ) {
      return
    }
    console.error('[history] failed to open delete confirm', error)
    ElMessage.error('无法打开删除弹窗，请稍后重试')
    return
  }

  try {
    await deleteHistory({ id_list: [targetSessionId] })
    sessionStore.removeSession(targetSessionId)
    persistHistoryAttachments(targetSessionId, [])
    if (sessionId.value === targetSessionId) {
      chat.reset()
      applyHistoryAttachments([], { mergePersisted: false })
      router.push({ path: '/full', query: { tab: currentTab.value } })
    }
    await loadHistoryList({ page: 1, reset: true })
    ElMessage.success('会话已删除')
  } catch (error) {
    const message = error instanceof Error ? error.message : '删除失败，请稍后重试'
    ElMessage.error(message)
  }
}

const handleViewAttachmentDetail = async (attachment: Attachment) => {
  if (!ensureAuthenticated()) return
  fileDetailDialogVisible.value = true
  fileDetailLoading.value = true
  fileDetailError.value = null
  fileDetailData.value = null
  fileDetailName.value = attachment.filename
  try {
    const detail = await fetchFileDetail({ id: attachment.file_id })
    fileDetailData.value = detail
  } catch (error) {
    const message = error instanceof Error ? error.message : '获取附件详情失败'
    fileDetailError.value = message
    ElMessage.error(message)
  } finally {
    fileDetailLoading.value = false
  }
}

const handleDeleteAttachment = async (attachment: Attachment) => {
  if (!ensureAuthenticated()) return
  const removeLocalAttachment = () => {
    historyFiles.value = historyFiles.value.filter((item) => item.file_id !== attachment.file_id)
    if (fileDetailDialogVisible.value && fileDetailName.value === attachment.filename) {
      fileDetailDialogVisible.value = false
    }
    if (activeHistoryId.value) {
      persistHistoryAttachments(activeHistoryId.value, historyFiles.value)
    }
  }
  const refreshHistoryDetail = async () => {
    if (sessionId.value) {
      await loadHistoryDetail(sessionId.value)
    }
  }
  try {
    await ElMessageBox.confirm(
      `确定要删除附件“${attachment.filename}”吗？删除后不可恢复。`,
      '删除附件',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning',
        closeOnClickModal: false,
      },
    )
  } catch (error) {
    if (
      (typeof error === 'object' && error && 'action' in error) ||
      error === 'cancel' ||
      error === 'close'
    ) {
      return
    }
    console.error('[file] failed to open delete confirm', error)
    ElMessage.error('无法打开删除弹窗，请稍后重试')
    return
  }

  try {
    await deleteFiles({ final_file_id_list: [attachment.file_id] })
    removeLocalAttachment()
    await refreshHistoryDetail()
    ElMessage.success('附件已删除')
  } catch (error) {
    const message = extractErrorMessage(error, '附件删除失败，请稍后重试')
    if (isIgnorableFileDeleteMessage(message)) {
      removeLocalAttachment()
      await refreshHistoryDetail()
      ElMessage.success('附件已删除')
      return
    }
    ElMessage.error(message)
  }
}

const clearDraftAndUploads = () => {
  draft.value = ''
  if (!hasPendingUploads.value) {
    uploader.clear()
  }
}

const handleNewSession = async () => {
  clearDraftAndUploads()
  const createdId = await createAndActivateHistory()
  if (createdId) {
    router.push({ path: `/session/${createdId}`, query: { tab: DEFAULT_TAB } })
  } else {
    chat.reset()
    applyHistoryAttachments([], { mergePersisted: false })
    router.push({ path: '/full', query: { tab: DEFAULT_TAB } })
  }
}

const handleExample = (question: string) => {
  draft.value = question
}

const handlePickAttachment = () => {
  if (!ensureAuthenticated()) return
  fileInputRef.value?.click()
}

const handleFileChange = (event: Event) => {
  if (!hasValidToken.value) {
    ElMessage.warning('请先完成登录后再上传附件')
    return
  }
  const target = event.target as HTMLInputElement | null
  if (!target?.files?.length) return
  const tasks = uploader.addFiles(target.files)
  tasks.forEach((task) => {
    if (task.status === 'error' && task.error) {
      ElMessage.error(task.error)
    } else {
      uploader
        .waitForTask(task.id)
        .catch((error) => {
          const message = error instanceof Error ? error.message : '上传失败'
          if (message === UPLOAD_CANCELLED_MESSAGE) {
            return
          }
          ElMessage.error(message)
        })
    }
  })
  target.value = ''
}

const handleRemoveAttachment = async (taskId: string) => {
  const task = uploadTasks.value.find((item) => item.id === taskId)
  if (!task) return
  if (task.status === 'uploading') {
    ElMessage.info('文件正在上传，暂时无法删除')
    return
  }

  const removeLocalTask = () => {
    uploader.removeTask(taskId)
  }

  const fileId = task.fileId ?? task.attachment?.file_id
  if (!fileId) {
    removeLocalTask()
    return
  }

  if (!ensureAuthenticated()) return

  try {
    await deleteFiles({ final_file_id_list: [fileId] })
    removeLocalTask()
    ElMessage.success('附件已移除')
  } catch (error) {
    const message = extractErrorMessage(error, '附件删除失败，请稍后重试')
    if (isIgnorableFileDeleteMessage(message)) {
      removeLocalTask()
      ElMessage.success('附件已移除')
      return
    }
    ElMessage.error(message)
  }
}

const handleSubmit = async (value: string) => {
  const text = value.trim()
  if (!text && attachmentsForSend.value.length === 0) return
  if (currentTab.value !== 'qa') return
  if (!chatEnabled) {
    ElMessage.info('对话功能尚未接入后端接口，当前仅支持测试附件上传能力')
    return
  }
  if (!hasValidToken.value) {
    if (!ensureAuthenticated()) return
  }
  if (hasPendingUploads.value) {
    ElMessage.warning('附件正在上传，请稍候再试')
    return
  }
  if (hasFailedUploads.value) {
    ElMessage.error('存在上传失败的附件，请先处理后再发送')
    return
  }
  try {
    const historyId = await ensureActiveHistory()
    if (!historyId) return
    await chat.sendMessage({
      content: text,
      attachments: attachmentsForSend.value,
      historyId,
      enableThinking: thinkingEnabled.value,
    })
    const existing = sessionStore.sessions.find((item) => item.session_id === historyId)
    const now = nowIsoString()
    const titleResult = await determineTitleAfterMessage(
      historyId,
      text,
      chat.messages.value,
      existing,
    )
    sessionStore.upsertSession({
      session_id: historyId,
      title: titleResult.title,
      tab: existing?.tab ?? 'qa',
      created: existing?.created ?? now,
      last_active: now,
      favorite: existing?.favorite,
    })
    if (titleResult.updated) {
      await loadHistoryList({ page: 1, reset: true })
    }
    if (attachmentsForSend.value.length) {
      const mergedAttachments = mergeAttachmentList(historyFiles.value, attachmentsForSend.value)
      historyFiles.value = mergedAttachments
      persistHistoryAttachments(historyId, mergedAttachments)
    }
    clearDraftAndUploads()
  } catch (error) {
    const message = error instanceof Error ? error.message : '发送失败'
    ElMessage.error(message)
  } finally {
    draft.value = ''
  }
}

const handleStop = () => {
  chat.stopActiveChat()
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
  height: 100vh;
  padding: 24px;
  background: var(--ai-app-bg);
  box-sizing: border-box;
  overflow: hidden;
}

.full-layout {
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 24px;
  align-items: stretch;
  height: 100%;
  min-height: 0;
}

.full-auth-banner {
  margin-bottom: 16px;
}

.full-auth-banner__content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.full-auth-status {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: rgba(59, 130, 246, 0.08);
  border-radius: 12px;
  border: 1px solid rgba(59, 130, 246, 0.2);
}

.full-auth-status__text {
  font-size: 14px;
  color: var(--ai-text-primary);
}

.full-auth-status__text strong {
  margin-left: 4px;
}

.full-sidebar {
  display: flex;
  flex-direction: column;
  gap: 16px;
  height: 100%;
  min-height: 0;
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
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.full-main__chat {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.full-main__input {
  flex-shrink: 0;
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

.full-file-input {
  display: none;
}

.full-file-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.full-file-detail__row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--ai-surface-muted);
}

.full-file-detail__label {
  font-size: 12px;
  color: var(--ai-text-tertiary);
}

.full-file-detail__value {
  font-size: 14px;
  color: var(--ai-text-primary);
  word-break: break-all;
}

.full-file-detail__value--monospace {
  font-family: 'Fira Code', 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  font-size: 13px;
}

.full-file-detail__empty {
  margin: 0;
  font-size: 13px;
  color: var(--ai-text-secondary);
}

.full-file-detail__alert {
  margin-bottom: 12px;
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
