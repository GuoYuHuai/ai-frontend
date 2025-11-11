<template>
  <div class="mini-page" :class="{ 'is-embed': isEmbedded }">
    <header class="mini-header">
      <div class="mini-header__info">
        <h1 class="mini-title">智慧办公助手</h1>
        <!-- OA 内嵌时不显示副标题与登录 -->
        <p v-if="!isEmbedded" class="mini-subtitle">为 OA 场景定制的快捷对话窗口</p>
        <p v-if="!isEmbedded && hasValidToken" class="mini-user">当前登录：{{ userDisplayName }}</p>
      </div>
      <el-button class="open-full" type="primary" size="small" plain @click="openFull">
        打开完整界面 <span aria-hidden="true" style="margin-left:6px">↗</span>
      </el-button>
    </header>

    <!-- 状态条：仅在非 success 时显示 -->
    <section v-if="authStatus !== 'success'" class="mini-status">
      <el-alert
          v-if="authStatus === 'error'"
          type="error" :closable="false" show-icon
          title="登录失败，暂无法连接智能助手"
      >
        <template #default>
          <div class="mini-status__content">
            <span>{{ autoLoginErrorMessage }}</span>
            <el-button type="primary" text :loading="autoLoginPending" @click="handleRetryLogin">
              重新登录
            </el-button>
          </div>
        </template>
      </el-alert>
      <el-alert
          v-else-if="authStatus === 'pending'"
          type="info" :closable="false" show-icon
          title="正在同步 OA 登录状态..."
      />
    </section>

    <!-- 主体：上滚动聊天区，下固定输入 -->
    <div class="mini-body">
      <div class="mini-scroll" role="region" aria-label="聊天记录（滚动）">
        <ChatArea
            :tab="'qa'"
            :session-id="currentSessionId"
            :is-mobile="true"
            :messages="chat.messages"
            :upload-tasks="uploadTasks"
            :attachments="completedAttachments"
            :history-files="historyFiles"
            :is-streaming="chat.streaming"
            :is-sending="chat.sending"
            :chat-enabled="chatEnabled"
            @start-new="handleNewSession"
            @use-example="handleExample"
            @toggle-sidebar="noop"
            @remove-attachment="handleRemoveAttachment"
            @view-attachment="showAttachmentDetail"
            @delete-attachment="confirmDeleteHistoryAttachment"
        />
      </div>

      <InputBar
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
          @toggle-language="notifyUpcoming"
          @start-voice="notifyUpcoming"
          @clear="handleClear"
          @stop="handleStop"
      />
    </div>

    <input ref="fileInputRef" class="mini-file-input" type="file" multiple @change="handleFileChange" />
  </div>
</template>


<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
const params = new URLSearchParams(window.location.search)
const isEmbedded = params.get('embed') === '1'

const DEFAULT_SESSION_TITLE = '新建会话'
const SESSION_TITLE_MAX_LENGTH = 8
const SESSION_TITLE_ELLIPSIS = '...'
const THINKING_STORAGE_KEY = 'ai.chat.enableThinking'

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

const truncateSessionTitle = (value: string): string => {
  const trimmed = value.trim()
  if (!trimmed) return ''
  const characters = Array.from(trimmed)
  if (characters.length <= SESSION_TITLE_MAX_LENGTH) {
    return trimmed
  }
  return `${characters.slice(0, SESSION_TITLE_MAX_LENGTH).join('')}${SESSION_TITLE_ELLIPSIS}`
}

const sessionTitleCache = new Map<string, string>()
const currentSessionTitle = ref(DEFAULT_SESSION_TITLE)

const normalizeInitialSessionTitle = (value: string | null | undefined): string => {
  if (typeof value !== 'string') return DEFAULT_SESSION_TITLE
  const trimmed = value.trim()
  if (!trimmed) return DEFAULT_SESSION_TITLE
  return truncateSessionTitle(trimmed)
}

const resetSessionTitleState = () => {
  currentSessionTitle.value = DEFAULT_SESSION_TITLE
}

const clearSessionTitleCache = () => {
  sessionTitleCache.clear()
  resetSessionTitleState()
}

const rememberSessionTitle = (historyId: string, title: string) => {
  sessionTitleCache.set(historyId, title)
  if (chat.historyId.value === historyId) {
    currentSessionTitle.value = title
  }
}

const updateSessionTitleAfterMessage = async (historyId: string, message: string) => {
  const candidateRaw = resolveLatestUserTitleCandidate(message, chat.messages.value)
  const candidate = candidateRaw ? truncateSessionTitle(candidateRaw) : ''
  if (!candidate) return
  const existing =
    sessionTitleCache.get(historyId) ??
    (chat.historyId.value === historyId ? currentSessionTitle.value : DEFAULT_SESSION_TITLE)
  if (candidate === existing) return
  try {
    await editHistory({ id: historyId, name: candidate })
    rememberSessionTitle(historyId, candidate)
  } catch (error) {
    console.error('[mini] failed to update session title', error)
  }
}

import ChatArea from '@/components/ChatArea.vue'
import InputBar from '@/components/InputBar.vue'
import { CHAT_FEATURE_ENABLED } from '@/config'
import { createHistory, editHistory } from '@/apis/history'
import { useAuth } from '@/composables/useAuth'
import { useChatSession } from '@/composables/useChatSession'
import { useUploader } from '@/composables/useUploader'
import type { Attachment, ChatMessage } from '@/types'

const router = useRouter()
const chat = useChatSession()
const uploader = useUploader({
  chunkSize: 2 * 1024 * 1024,
  concurrency: 2,
  validation: { maxSize: 50 * 1024 * 1024 },
})
const { user, hasValidToken, autoLoading, autoError, autoLoginWithCookie } = useAuth()
onMounted(() => {
  const root = document.querySelector('.mini-page') as HTMLElement | null
  if (!root) return

  // 标记嵌入态到 :root，供样式使用
  if (isEmbedded) {
    document.documentElement.setAttribute('data-embed', '1')
  }

  // 嵌入模式：不再根据内容高度通知父页面，内页自行占满 iframe 高度，并在 mini-scroll 内滚动
  if (isEmbedded) {
    // 可保留对其他 postMessage 的监听；这里无需处理 ai-mini:request-resize
    window.addEventListener('message', () => {})
    return
  }

  // 非嵌入（独立访问）才根据内容高度自适应（保留你原逻辑）
  const postSize = () => {
    const h = Math.ceil(root.getBoundingClientRect().height)
    window.parent?.postMessage({ type: 'ai-mini:resize', height: h }, '*')
  }
  postSize()

  const ro = new ResizeObserver(() => postSize())
  ro.observe(root)

  window.addEventListener('message', (e) => {
    if ((e.data || {}).type === 'ai-mini:request-resize') postSize()
  })
})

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

const chatEnabled = CHAT_FEATURE_ENABLED
const draft = ref('')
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
      console.warn('[mini] failed to persist thinking preference', error)
    }
  },
  { immediate: false },
)
const historyFiles = ref<Attachment[]>([])
const fileInputRef = ref<HTMLInputElement | null>(null)

const uploadTasks = computed(() => uploader.tasks.value)
const completedAttachments = computed(() =>
  uploadTasks.value.filter((task) => task.status === 'success' && task.attachment),
)
const attachmentsForSend = computed(() =>
  completedAttachments.value.map((task) => task.attachment!).filter(Boolean),
)
const pendingUploadTasks = computed(() =>
  uploadTasks.value.filter((task) => task.status === 'pending' || task.status === 'uploading'),
)
const hasPendingUploads = computed(() => pendingUploadTasks.value.length > 0)
const hasFailedUploads = computed(() => uploadTasks.value.some((task) => task.status === 'error'))

const currentSessionId = computed(() => chat.historyId.value)
watch(
  currentSessionId,
  (id) => {
    if (!id) {
      resetSessionTitleState()
      return
    }
    const cached = sessionTitleCache.get(id)
    currentSessionTitle.value = cached ?? DEFAULT_SESSION_TITLE
  },
  { immediate: true },
)
const hasConversationContent = computed(() =>
  chat.messages.value.some((message) => {
    if (!message) return false
    if (message.role !== 'user' && message.role !== 'assistant') {
      return false
    }
    if (typeof message.content === 'string' && message.content.trim().length > 0) {
      return true
    }
    if (
      Array.isArray(message.segments) &&
      message.segments.some(
        (segment) => typeof segment?.content === 'string' && segment.content.trim().length > 0,
      )
    ) {
      return true
    }
    if (Array.isArray(message.attachments) && message.attachments.length > 0) {
      return true
    }
    return false
  }),
)
const userDisplayName = computed(() => {
  const name = typeof user.value?.name === 'string' ? user.value.name.trim() : ''
  if (name) return name
  const id = typeof user.value?.id === 'string' ? user.value.id.trim() : ''
  if (id) return id
  return '同事'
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

const ensureHistory = async (): Promise<string | null> => {
  if (chat.historyId.value) {
    const existingId = chat.historyId.value
    if (existingId && !sessionTitleCache.has(existingId)) {
      rememberSessionTitle(existingId, DEFAULT_SESSION_TITLE)
    }
    return existingId
  }
  if (!hasValidToken.value) {
    const success = await attemptAutoLogin({ silent: false })
    if (!success) {
      return null
    }
  }
  try {
    const created = await createHistory()
    if (!created?.id) {
      throw new Error('未获取到会话 ID')
    }
    chat.setHistoryId(created.id, { reset: true })
    const normalizedTitle = normalizeInitialSessionTitle(created.name)
    rememberSessionTitle(created.id, normalizedTitle)
    return created.id
  } catch (error) {
    console.error('[mini] failed to create history', error)
    ElMessage.error('创建会话失败，请稍后重试')
    return null
  }
}

const handleNewSession = async () => {
  uploader.clear()
  historyFiles.value = []
  chat.reset()
  clearSessionTitleCache()
  draft.value = ''
}

const handleSubmit = async (value: string) => {
  const text = value.trim()
  if (!text) return
  if (!chatEnabled) {
    ElMessage.info('对话功能正在接入中，敬请期待')
    return
  }
  if (!hasValidToken.value) {
    const success = await attemptAutoLogin({ silent: false })
    if (!success) return
  }
  if (hasPendingUploads.value) {
    ElMessage.warning('附件正在上传，请稍后再试')
    return
  }
  if (hasFailedUploads.value) {
    ElMessage.error('存在上传失败的附件，请先处理后再发送')
    return
  }

  const historyId = await ensureHistory()
  if (!historyId) return

  try {
    await chat.sendMessage({
      content: text,
      attachments: attachmentsForSend.value,
      historyId,
      enableThinking: thinkingEnabled.value,
    })
    await updateSessionTitleAfterMessage(historyId, text)
    uploader.clear()
    draft.value = ''
  } catch (error) {
    const message = error instanceof Error ? error.message : '发送失败，请稍后重试'
    ElMessage.error(message)
  }
}

const handleExample = (question: string) => {
  draft.value = question
}

const handleClear = () => {
  draft.value = ''
}

const handleStop = () => {
  chat.stopActiveChat()
}

const notifyUpcoming = () => {
  ElMessage.info('功能即将上线')
}

const handlePickAttachment = () => {
  if (!hasValidToken.value) {
    ElMessage.warning('正在尝试登录，请稍后再上传附件')
    void attemptAutoLogin({ silent: false })
    return
  }
  fileInputRef.value?.click()
}

const handleFileChange = (event: Event) => {
  if (!hasValidToken.value) {
    ElMessage.warning('请先完成登录后再上传附件')
    return
  }
  const target = event.target as HTMLInputElement | null
  if (!target?.files?.length) return
  uploader.addFiles(target.files)
  target.value = ''
}

const handleRemoveAttachment = (taskId: string) => {
  uploader.removeTask(taskId)
}

const showAttachmentDetail = () => {
  ElMessage.info('附件详情请在完整界面查看')
}

const confirmDeleteHistoryAttachment = () => {
  ElMessage.info('历史附件管理请在完整界面进行')
}

const inputDisabled = computed(
  () => !hasValidToken.value || hasPendingUploads.value || chat.sending.value || chat.streaming.value,
)

const inputPlaceholder = computed(() => {
  if (!chatEnabled) return '对话功能尚未开放'
  if (!hasValidToken.value) return '正在连接登录信息…'
  if (hasPendingUploads.value) return '附件上传中，请稍候…'
  return '请输入您的问题，Enter 发送 / Shift+Enter 换行'
})

const submitLabel = computed(() => {
  if (!chatEnabled) return '待上线'
  if (!hasValidToken.value) return '登录中…'
  if (hasPendingUploads.value) return '上传中…'
  if (chat.sending.value || chat.streaming.value) return '生成中…'
  return '发送'
})

const buildFullRoute = () => {
  const query: Record<string, string> = { tab: 'qa' }
  if (hasConversationContent.value && currentSessionId.value) {
    query.session = currentSessionId.value
  }
  return { path: '/ai/full', query }
}

const openFull = () => {
  const route = buildFullRoute()
  if (isEmbedded) {
    const href = router.resolve(route).href
    const opened = window.open(href, '_blank', 'noopener')
    if (!opened) {
      window.parent?.postMessage({ type: 'ai-mini:navigate', href }, '*')
    }
  } else {
    void router.push(route)
  }
}
const noop = () => {}

watch(
  hasValidToken,
  (value) => {
    if (value && hasUserName.value) {
      autoLoginState.value = 'success'
      return
    }
    if (!value) {
      if (autoLoginState.value === 'success') {
        autoLoginState.value = 'idle'
      }
      chat.reset()
      uploader.clear()
      draft.value = ''
      historyFiles.value = []
      clearSessionTitleCache()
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

onMounted(() => {
  void attemptAutoLogin({ silent: true })
})
</script>

<style scoped>
/* ========== 填满父 iframe：只在内部滚动 ========== */
:global(html, body, #app) {
  height: 100%;
  overflow: hidden;           /* 禁止出现第二层滚动条 */
  background: transparent !important;
  overscroll-behavior: none;  /* 阻止 iOS 回弹穿透父页 */
}

:root { --ai-app-bg: transparent; }

.mini-page {
  display: flex; flex-direction: column;
  height: 100%; min-height: 0;
  padding: 8px 12px;
  background: transparent;
}

/* 头部：嵌入态更克制 */
.mini-header {
  display:flex; align-items:center; justify-content:space-between; gap:12px;
  padding: 6px 4px 8px;
  border-bottom: 1px solid var(--ai-border, #e6ebf1);
  position: sticky; top: 0; z-index: 2;
  background: var(--ai-app-bg);
  backdrop-filter: saturate(1.1) blur(2px);
}
.mini-header__info { display:flex; align-items:center; gap:10px; }
.mini-title { margin:0; font-size:16px; font-weight:700; color: var(--ai-text-primary, #1f2329); }
.mini-subtitle { margin:0; font-size:12px; color: var(--ai-text-tertiary, #8a8f99); }
.mini-user { margin:0; font-size:12px; color: var(--ai-text-secondary, #5f656d); }
.is-embed .mini-subtitle, .is-embed .mini-user { display: none; }
.open-full { white-space: nowrap; }

/* 状态条（紧凑） */
.mini-status { min-height: 0; padding-top: 4px; }
.mini-status__content { display:flex; align-items:center; gap:12px; font-size:13px; }
.mini-file-input { display:none; }

/* 主体：上滚动聊天区，下固定输入 */
.mini-body { display:flex; flex-direction:column; min-height:0; flex:1; gap:8px; }
.mini-scroll {
  flex:1; min-height:0; overflow:auto;
  -webkit-overflow-scrolling: touch; scroll-behavior:smooth;
}

/* 移动端略收紧 */
@media (max-width: 768px) {
  .mini-page { padding: 8px; }
  .mini-header { padding: 6px 0 6px; }
}

/* 保底：与旧版兼容的透明背景（若上面已覆盖也无碍） */
:global(body) { background: transparent !important; }

</style>
