<template>
  <div class="mini-page" :class="{ 'is-embed': isEmbedded }">
    <!-- ===== 视口（两屏） ===== -->
    <div class="viewport" ref="viewportRef">
      <!-- ===== 右侧半透明导航条（固定最右，铺满高度） ===== -->
      <aside class="side-nav" aria-label="快速导航">
        <button
            v-for="it in sideNav"
            :key="it.key"
            class="side-nav__item"
            type="button"
            :title="it.label"
            @click="openNav(it)"
        >
          <span class="side-nav__icon">
            <!-- 优先用 iconfont symbol（当已加载且是 # 开头） -->
            <svg
                v-if="isSymbol(it.icon) && hasIconfont"
                class="icon"
                aria-hidden="true"
            >
              <use :href="it.icon" :xlink:href="it.icon"></use>
            </svg>
            <!-- 否则回落到 Font Awesome 类名 -->
            <i v-else :class="it.fa || it.icon" aria-hidden="true"></i>

            <em v-if="it.badge" class="side-nav__badge">{{ it.badge }}</em>
          </span>
          <span class="side-nav__label">{{ it.label }}</span>
        </button>
      </aside>

      <div class="snap-wrapper" ref="snapRef">
        <!-- ============ 屏一：门户 ============ -->
        <section class="screen home">
          <div class="shell">
            <!-- 左：公司新闻 + 通知公告 -->
            <div class="col-card left-col">
              <div class="block news-card">
                <div class="section-title">
                  <span class="title">
                    <i class="fa-solid fa-newspaper"></i>公司新闻
                  </span>
                  <a href="/sys/news/?categoryId=13f89f0aecc9570a269328c4ea8b510d#j_path=%2FdocCategory&docCategory=15c1a1c78aabf1bc4ac4af04ea8999f9&cri.q=docStatus%3A30"
                     target="_blank"
                     rel="noopener noreferrer"
                  >
                    更多+
                  </a>
                </div>
                <div v-if="carouselItems.length" class="carousel">
                  <img
                      :src="carouselItems[carouselIndex].src"
                      alt=""
                      @click="handleCarouselClick(carouselItems[carouselIndex])"
                  />
                  <div class="cap">{{ carouselItems[carouselIndex].title }}</div>
                  <button
                      v-if="carouselItems.length > 1"
                      class="nav-btn prev"
                      aria-label="上一张"
                      @click="carouselPrev"
                  >&#10094;</button>
                  <button
                      v-if="carouselItems.length > 1"
                      class="nav-btn next"
                      aria-label="下一张"
                      @click="carouselNext"
                  >&#10095;</button>
                  <div v-if="carouselItems.length > 1" class="dots">
                    <span
                        v-for="(_, idx) in carouselItems"
                        :key="idx"
                        class="dot"
                        :class="{ active: idx === carouselIndex }"
                        @click="setCarousel(idx)"
                    />
                  </div>
                </div>
                <div v-else class="carousel carousel--empty">暂无公司新闻</div>
              </div>

              <div class="block notice-card" ref="noticeCardRef">
                <div class="section-title">
    <span class="title">
      <i class="fa-solid fa-bell"></i>通知公告
    </span>
                  <a
                      class="more"
                      href="/sys/news/?categoryId=13f89f0aecc9570a269328c4ea8b510d#j_path=%2FdocCategory&docCategory=13f89f0aecc9570a269328c4ea8b510d&cri.q=docStatus%3A30"
                      target="_blank"
                      rel="noopener noreferrer"
                  >
                    更多
                  </a>
                </div>
                <ul class="notice-list" ref="noticeListRef">
                  <li v-for="(it, i) in visibleNoticeItems" :key="i">
                    <i class="fa-solid fa-bullhorn"></i>
                    <a :href="it.link" :title="it.title">{{ it.title }}</a>
                    <time>{{ it.date }}</time>
                  </li>
                </ul>
                <a
                    class="more"
                    href="/sys/news/?categoryId=13f89f0aecc9570a269328c4ea8b510d#j_path=%2FdocCategory&docCategory=13f89f0aecc9570a269328c4ea8b510d&cri.q=docStatus%3A30"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                  查看全部 »
                </a>
              </div>

            </div>

            <!-- 右：智能助手 -->
            <div class="col-card mid-col">
              <button
                  class="open-full-fab"
                  type="button"
                  title="打开完整界面"
                  @click.stop.prevent="openFull"
              >↗</button>

              <!-- 聊天卡片（无边框、扩大有效宽度） -->
              <div
                  class="chat-card"
                  ref="chatCardRef"
                  :style="{ '--composer-h': composerPx }"
              >
                <!-- 聊天滚动区（底部为输入栏实时预留空间） -->
                <div
                    class="mini-scroll"
                    role="region"
                    aria-label="聊天记录（滚动）"
                    ref="miniScrollRef"
                >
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

                <!-- 覆盖式输入栏（与对话区同宽，不会遮住末行内容） -->
                <div class="input-wrap" ref="inputWrapRef">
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
              </div>
            </div>
          </div>

          <div class="drag-hint">↓ 下拉进入业务大屏</div>
        </section>

        <!-- ============ 屏二：业务大屏 ============ -->
        <section class="screen big">
          <button class="back-btn" type="button" @click="snapTo(0)">返回门户</button>
          <iframe id="bigScreen" ref="bigScreenRef" title="业务大屏" allowfullscreen :src="bigIframeSrc" />
        </section>
      </div>
    </div>

    <!-- 隐藏的文件选择 -->
    <input ref="fileInputRef" class="mini-file-input" type="file" multiple @change="handleFileChange" />
  </div>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { computed, onMounted, onBeforeUnmount, ref, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import ChatArea from '@/components/ChatArea.vue'
import InputBar from '@/components/InputBar.vue'
import { CHAT_FEATURE_ENABLED } from '@/config'
import { createHistory, editHistory } from '@/apis/history'
import { useAuth } from '@/composables/useAuth'
import { useChatSession } from '@/composables/useChatSession'
import { useUploader } from '@/composables/useUploader'
import type { Attachment, ChatMessage } from '@/types'

/** ====== URL 参数：是否嵌入态 ====== */
const params = new URLSearchParams(window.location.search)
const isEmbedded = params.get('embed') === '1'

/** ====== 右侧导航（FA 默认 + iconfont 可选） ====== */
type NavItem = {
  key: string
  label: string
  icon: string     // '#icon-xxx'（symbol）或 'fa-solid fa-xxx'（Font Awesome）
  fa?: string      // 可选：回退的 Font Awesome 类
  path?: string
  href?: string
  badge?: string
}

const FA_CDN = 'https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.5.2/css/all.min.css'
const ICONFONT_JS_URL: string = '' // 可选：阿里 iconfont 的 symbol.js 链接
const NAV_BASE: string = ''        // 例：'https://oa.example.com'
const NAV_TARGET_URL: string = ''  // 若所有项都跳同一地址就在此填；否则留空用 NAV_BASE+path

// 侧栏图标：默认用 FA 类名即可立即生效；若以后想换 iconfont，只需把 icon 改成 '#icon-xxx' 并填 ICONFONT_JS_URL
const sideNav = ref<NavItem[]>([
  {
    key: 'workbench',
    label: '工作台',
    icon: 'fa-regular fa-rectangle-list',
    href: '/sys/portal/sys_portal_page/sysPortalPage.do?method=view&fdId=16d43fd68f2030518ed36f240a1ab755'
  },
  {
    key: 'expense',
    label: '费控平台',
    icon: 'fa-solid fa-wallet',
    href: '/sys/portal/sys_portal_page/sysPortalPage.do?method=view&fdId=16d4c462a2a7066a69376a648a0b0230'
  },
  {
    key: 'doc',
    label: '公文管理',
    icon: 'fa-solid fa-file-signature',
    href: '/km/imissive/'
  },
  {
    key: 'news',
    label: '新闻管理',
    icon: 'fa-regular fa-file-lines',
    badge: 'NEW',
    href: '/sys/news/'
  },
  {
    key: 'flow',
    label: '流程管理',
    icon: 'fa-solid fa-diagram-project',
    href: '/km/review/'
  },
  {
    key: 'meeting',
    label: '会议管理',
    icon: 'fa-solid fa-people-group',
    href: '/km/imeeting/'
  },
  {
    key: 'contract',
    label: '合同管理',
    icon: 'fa-solid fa-file-contract',
    href: '/km/contract/'
  },
  {
    key: 'supervision',
    label: '督办管理',
    icon: 'fa-regular fa-clock',
    href: '/km/supervise/index.jsp?j_module=true#j_path=%2FDuBanALL&mydoc=all'
  }
])


// 工具：判断是否 symbol & 安全字符串
const isSymbol = (v: unknown): v is string => typeof v === 'string' && v.startsWith('#')
const toStr = (v: unknown): string => (typeof v === 'string' ? v : '')
const trim = (v?: string): string => toStr(v).trim()
const has = (v?: string): boolean => trim(v).length > 0
const stripTrailingSlash = (u: string): string => toStr(u).replace(/\/+$/, '')

// 构造 URL
const resolveNavUrl = (it: NavItem): string => {
  if (has(NAV_TARGET_URL)) return trim(NAV_TARGET_URL)
  if (has(it.href))        return trim(it.href)
  if (!has(NAV_BASE))      return ''
  const base = stripTrailingSlash(NAV_BASE)
  const p = toStr(it.path)
  return base + (p.startsWith('/') ? p : `/${p}`)
}
const openNav = (it: NavItem) => {
  const url = resolveNavUrl(it)
  if (!url) { ElMessage.info('请先配置导航地址（NAV_BASE 或 NAV_TARGET_URL）'); return }
  window.open(url, '_blank', 'noopener,noreferrer')
}

// 自动注入 FA（若页面未引入）
function ensureFontAwesome() {
  const existed =
      document.querySelector('link[href*="fontawesome"]') ||
      document.querySelector('link[href*="@fortawesome"]')
  if (!existed) {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = FA_CDN
    link.setAttribute('data-fa', '1')
    document.head.appendChild(link)
  }
}

// 可选：注入 iconfont symbol，并记录是否加载成功
const hasIconfont = ref(false)
const detectIconfont = () => {
  const anySymbol = !!document.querySelector('svg symbol[id]')
  hasIconfont.value = anySymbol
}
const injectIconfont = () => {
  if (!has(ICONFONT_JS_URL)) { hasIconfont.value = false; return }
  const id = 'iconfont-symbol-js'
  if (!document.getElementById(id)) {
    const s = document.createElement('script')
    s.id = id; s.src = ICONFONT_JS_URL; s.async = true
    s.onload = () => { detectIconfont() }
    document.head.appendChild(s)
  } else {
    setTimeout(detectIconfont, 0)
  }
}

/** ====== 登录 / 会话（沿用原逻辑） ====== */
const router = useRouter()
const chat = useChatSession()
const uploader = useUploader({ chunkSize: 2 * 1024 * 1024, concurrency: 2, validation: { maxSize: 50 * 1024 * 1024 } })
const { user, hasValidToken, autoLoading, autoError, autoLoginWithCookie } = useAuth()

const DEFAULT_SESSION_TITLE = '新建会话'
const SESSION_TITLE_MAX_LENGTH = 8
const SESSION_TITLE_ELLIPSIS = '...'
const THINKING_STORAGE_KEY = 'ai.chat.enableThinking'

const normalizeMessageText = (text: string): string => text.replace(/\s+/g, ' ').trim()
const extractUserMessageText = (message: ChatMessage | null | undefined): string => {
  if (!message) return ''
  const segments = Array.isArray(message?.segments) ? message!.segments : []
  const collected: string[] = []
  for (const seg of segments) {
    if (seg?.type === 'text' && typeof seg.content === 'string') {
      const t = normalizeMessageText(seg.content)
      if (t) collected.push(t)
    }
  }
  if (collected.length) return normalizeMessageText(collected.join(' '))
  if (typeof message?.content === 'string') return normalizeMessageText(message.content)
  return ''
}
const resolveLatestUserTitleCandidate = (message: string, historyMessages: ChatMessage[]): string | null => {
  const cur = normalizeMessageText(message)
  if (cur) return cur
  for (const entry of [...historyMessages].reverse()) {
    if (entry?.role !== 'user') continue
    const text = extractUserMessageText(entry)
    if (text) return text
  }
  return null
}
const truncateSessionTitle = (value: string): string => {
  const t = value.trim(); if (!t) return ''
  const chars = Array.from(t)
  return chars.length <= SESSION_TITLE_MAX_LENGTH ? t : `${chars.slice(0, SESSION_TITLE_MAX_LENGTH).join('')}${SESSION_TITLE_ELLIPSIS}`
}
const sessionTitleCache = new Map<string, string>()
const currentSessionTitle = ref(DEFAULT_SESSION_TITLE)
const normalizeInitialSessionTitle = (v: string | null | undefined): string => (typeof v === 'string' && v.trim()) ? truncateSessionTitle(v) : DEFAULT_SESSION_TITLE
const resetSessionTitleState = () => { currentSessionTitle.value = DEFAULT_SESSION_TITLE }
const clearSessionTitleCache = () => { sessionTitleCache.clear(); resetSessionTitleState() }
const rememberSessionTitle = (historyId: string, title: string) => {
  sessionTitleCache.set(historyId, title)
  if (chat.historyId.value === historyId) currentSessionTitle.value = title
}
const updateSessionTitleAfterMessage = async (historyId: string, message: string) => {
  const candidateRaw = resolveLatestUserTitleCandidate(message, chat.messages.value)
  const candidate = candidateRaw ? truncateSessionTitle(candidateRaw) : ''
  if (!candidate) return
  const existing = sessionTitleCache.get(historyId) ?? (chat.historyId.value === historyId ? currentSessionTitle.value : DEFAULT_SESSION_TITLE)
  if (candidate === existing) return
  try { await editHistory({ id: historyId, name: candidate }); rememberSessionTitle(historyId, candidate) } catch {}
}

const hasUserName = computed(() => typeof user.value?.name === 'string' && user.value.name.trim().length > 0)
const autoLoginState = ref<'idle' | 'pending' | 'error' | 'success'>(hasValidToken.value && hasUserName.value ? 'success' : 'idle')
const autoLoginPending = computed(() => autoLoading.value || autoLoginState.value === 'pending')
const autoLoginErrorMessage = computed(() => autoError.value || '请确认已在 OA 系统登录后刷新页面。')

const chatEnabled = CHAT_FEATURE_ENABLED
const draft = ref('')
const thinkingEnabled = ref(true)
if (typeof window !== 'undefined') {
  const storedThinking = window.localStorage.getItem(THINKING_STORAGE_KEY)
  thinkingEnabled.value = storedThinking === '0' ? false : true
}
watch(thinkingEnabled, (v) => { try { window.localStorage.setItem(THINKING_STORAGE_KEY, v ? '1' : '0') } catch {} })
const historyFiles = ref<Attachment[]>([])
const fileInputRef = ref<HTMLInputElement | null>(null)

const uploadTasks = computed(() => uploader.tasks.value)
const completedAttachments = computed(() => uploadTasks.value.filter((t) => t.status === 'success' && t.attachment))
const attachmentsForSend = computed(() => completedAttachments.value.map((t) => t.attachment!).filter(Boolean))
const pendingUploadTasks = computed(() => uploadTasks.value.filter((t) => t.status === 'pending' || t.status === 'uploading'))
const hasPendingUploads = computed(() => pendingUploadTasks.value.length > 0)
const hasFailedUploads = computed(() => uploadTasks.value.some((t) => t.status === 'error'))

const currentSessionId = computed(() => chat.historyId.value)
watch(currentSessionId, (id) => { currentSessionTitle.value = id ? (sessionTitleCache.get(id) ?? DEFAULT_SESSION_TITLE) : DEFAULT_SESSION_TITLE }, { immediate: true })

const attemptAutoLogin = async (options: { force?: boolean; silent?: boolean } = {}) => {
  if (hasValidToken.value && hasUserName.value && !options.force) { autoLoginState.value = 'success'; return true }
  if (autoLoginPending.value) return hasUserName.value
  autoLoginState.value = 'pending'
  try {
    await autoLoginWithCookie({ force: options.force })
    if (hasUserName.value) { autoLoginState.value = 'success'; return true }
    autoLoginState.value = 'error'
    if (!options.silent) ElMessage.error(autoLoginErrorMessage.value)
    return false
  } catch (error: any) {
    autoLoginState.value = 'error'
    if (!options.silent) ElMessage.error(error?.message || autoLoginErrorMessage.value)
    return false
  }
}
const ensureHistory = async (): Promise<string | null> => {
  if (chat.historyId.value) {
    const existingId = chat.historyId.value
    if (existingId && !sessionTitleCache.has(existingId)) rememberSessionTitle(existingId, DEFAULT_SESSION_TITLE)
    return existingId
  }
  if (!hasValidToken.value) { const ok = await attemptAutoLogin({ silent: false }); if (!ok) return null }
  try {
    const created = await createHistory()
    if (!created?.id) throw new Error('未获取到会话 ID')
    chat.setHistoryId(created.id, { reset: true })
    rememberSessionTitle(created.id, normalizeInitialSessionTitle(created.name))
    return created.id
  } catch (err) {
    ElMessage.error('创建会话失败，请稍后重试')
    return null
  }
}
const handleNewSession = async () => { uploader.clear(); historyFiles.value = []; chat.reset(); clearSessionTitleCache(); draft.value = '' }
const handleSubmit = async (value: string) => {
  const text = value.trim()
  if (!text) return
  if (!chatEnabled) { ElMessage.info('对话功能正在接入中，敬请期待'); return }
  if (!hasValidToken.value) { const ok = await attemptAutoLogin({ silent: false }); if (!ok) return }
  if (hasPendingUploads.value) { ElMessage.warning('附件正在上传，请稍后再试'); return }
  if (hasFailedUploads.value) { ElMessage.error('存在上传失败的附件，请先处理后再发送'); return }

  const historyId = await ensureHistory(); if (!historyId) return
  try {
    await chat.sendMessage({ content: text, attachments: attachmentsForSend.value, historyId, enableThinking: thinkingEnabled.value })
    await updateSessionTitleAfterMessage(historyId, text)
    uploader.clear(); draft.value = ''
  } catch (err: any) {
    ElMessage.error(err?.message || '发送失败，请稍后重试')
  }
}
const handleExample = (q: string) => { draft.value = q }
const handleClear = () => { draft.value = '' }
const handleStop = () => { chat.stopActiveChat() }
const notifyUpcoming = () => { ElMessage.info('功能即将上线') }
const handlePickAttachment = () => {
  if (!hasValidToken.value) { ElMessage.warning('正在尝试登录，请稍后再上传附件'); void attemptAutoLogin({ silent: false }); return }
  fileInputRef.value?.click()
}
const handleFileChange = (event: Event) => {
  if (!hasValidToken.value) { ElMessage.warning('请先完成登录后再上传附件'); return }
  const target = event.target as HTMLInputElement | null
  if (!target?.files?.length) return
  uploader.addFiles(target.files); target.value = ''
}
const handleRemoveAttachment = (taskId: string) => { uploader.removeTask(taskId) }
const showAttachmentDetail = () => { ElMessage.info('附件详情请在完整界面查看') }
const confirmDeleteHistoryAttachment = () => { ElMessage.info('历史附件管理请在完整界面进行') }

const inputDisabled = computed(() => !hasValidToken.value || hasPendingUploads.value || chat.sending.value || chat.streaming.value)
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
  if (chat.messages.value.length && chat.historyId.value) query.session = chat.historyId.value
  return { path: '/ai/full', query }
}
const openFull = () => {
  const route = buildFullRoute()
  const href = router.resolve(route).href
  const a = document.createElement('a')
  a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.display = 'none'
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
}
const noop = () => {}

/** ====== 示例数据（放到上方，避免未定义提示） ====== */
type CarouselItem = { src: string; title: string; link?: string }
type NoticeItem = { title: string; date: string; link: string }

type RawNewsItem = {
  newsId?: string
  title?: string
  publishTime?: string
  photoUrl?: string | null
  viewUrl?: string | null
}

type LatestNewsResponse = {
  success?: boolean
  companyNews?: RawNewsItem[]
  noticeNews?: RawNewsItem[]
}

const carouselItems = ref<CarouselItem[]>([])


const carouselIndex = ref(0)
let carouselTimer: number | null = null

const renderCarousel = (idx: number) => {
  const total = carouselItems.value.length
  if (!total) {
    carouselIndex.value = 0
    return
  }
  carouselIndex.value = (idx + total) % total
}
const carouselNext = () => { renderCarousel(carouselIndex.value + 1); restartAuto() }
const carouselPrev = () => { renderCarousel(carouselIndex.value - 1); restartAuto() }
const setCarousel = (idx: number) => { renderCarousel(idx); restartAuto() }
const restartAuto = () => {
  if (carouselTimer) window.clearInterval(carouselTimer)
  if (carouselItems.value.length <= 1) {
    carouselTimer = null
    return
  }
  carouselTimer = window.setInterval(() => { renderCarousel(carouselIndex.value + 1) }, 5000)
}
const handleCarouselClick = (item: CarouselItem) => { if (item.link) window.location.href = item.link }
const noticeItems = ref<NoticeItem[]>([])

// ===== 通知公告：自适应显示条数，铺满当前高度 =====
const noticeCardRef = ref<HTMLElement | null>(null)
const noticeListRef = ref<HTMLElement | null>(null)

const visibleNoticeCount = ref(6)

const visibleNoticeItems = computed(() => {
  const total = noticeItems.value.length
  if (!total) return []
  const count = Math.max(1, Math.min(visibleNoticeCount.value, total))
  return noticeItems.value.slice(0, count)
})

let noticeResizeObserver: ResizeObserver | null = null

const updateVisibleNoticeCount = () => {
  const listEl = noticeListRef.value
  if (!listEl) return

  const { height: containerHeight } = listEl.getBoundingClientRect()
  const total = noticeItems.value.length

  // 没高度或者没数据就不用算了
  if (!containerHeight || !total) {
    visibleNoticeCount.value = total
    return
  }

  // 取第一行的高度作为一行的行高
  const firstItem = listEl.querySelector('li') as HTMLElement | null
  const rowHeight = firstItem
      ? firstItem.getBoundingClientRect().height
      : 32  // 兜底一个行高

  if (!rowHeight) return

  const maxRows = Math.floor(containerHeight / rowHeight)

  // 至少 1 条，最多不超过总数
  visibleNoticeCount.value = Math.max(1, Math.min(maxRows, total))
}

// 新闻/通知数据变化时，根据新高度重新算一遍
watch(noticeItems, () => {
  nextTick(() => {
    updateVisibleNoticeCount()
  })
})


const NEWS_ENDPOINT = '/sys/api/news/latest'

const normalizeNewsLink = (viewUrl?: string | null, newsId?: string) => {
  if (viewUrl && viewUrl.trim()) return viewUrl
  if (newsId && newsId.trim()) {
    return `/sys/news/sys_news_main/sysNewsMain.do?method=view&fdId=${encodeURIComponent(newsId)}`
  }
  return '#'
}

const formatNewsDate = (publishTime?: string) => {
  if (!publishTime) return ''
  const [date] = publishTime.split(' ')
  return date || publishTime
}

const fetchLatestNews = async () => {
  try {
    const response = await fetch(NEWS_ENDPOINT, { credentials: 'include' })
    if (!response.ok) {
      throw new Error(`获取新闻失败（${response.status}）`)
    }
    const payload = (await response.json()) as LatestNewsResponse
    if (!payload?.success) {
      throw new Error('获取新闻失败')
    }
    const companyNews = Array.isArray(payload.companyNews) ? payload.companyNews : []
    const noticeNews = Array.isArray(payload.noticeNews) ? payload.noticeNews : []

    carouselItems.value = companyNews
        // 只保留有图片的新闻
        .filter((item) => !!item.photoUrl && !!item.photoUrl.trim())
        .map((item) => ({
          // 这里一定有 photoUrl，直接用即可
          src: item.photoUrl!.trim(),
          title: item.title ?? '',
          link: normalizeNewsLink(item.viewUrl, item.newsId),
        }))
        .filter((item) => item.title)


    noticeItems.value = noticeNews
        .map((item) => ({
          title: item.title ?? '',
          date: formatNewsDate(item.publishTime),
          link: normalizeNewsLink(item.viewUrl, item.newsId),
        }))
        .filter((item) => item.title)

// DOM 更新后再算一次可见条数，保证铺满
    await nextTick()
    updateVisibleNoticeCount()

    if (carouselItems.value.length) {
      renderCarousel(0)
    }
    restartAuto()

  } catch (error) {
    console.error('加载新闻数据失败', error)
    ElMessage.error(error instanceof Error ? error.message : '新闻数据加载失败')
  }
}

/** ====== 二屏切换 & 大屏预加载（原逻辑保留） ====== */
const viewportRef = ref<HTMLElement | null>(null)
const snapRef = ref<HTMLElement | null>(null)
const chatCardRef = ref<HTMLElement | null>(null)
const miniScrollRef = ref<HTMLElement | null>(null)
const inputWrapRef = ref<HTMLElement | null>(null)

const BIG_SCREEN_URL = 'http://168.10.11.24:8443/bigScreen'
const bigScreenRef = ref<HTMLIFrameElement | null>(null)
const bigIframeSrc = ref<string>('') // 懒加载

// 输入框高度监测：确保最底部内容不被遮挡
const composerHeight = ref<number>(112)
const composerPx = computed(() => `${composerHeight.value}px`)
let ro: ResizeObserver | null = null
const updateComposerHeight = () => {
  const el = inputWrapRef.value
  const h = el ? Math.round(el.getBoundingClientRect().height) : 0
  composerHeight.value = Math.max(80, h)
  // 若用户在最底部，则保持粘底
  const sc = miniScrollRef.value
  if (sc) {
    const nearBottom = sc.scrollHeight - (sc.scrollTop + sc.clientHeight) < 48
    if (nearBottom) sc.scrollTop = sc.scrollHeight
  }
}

let screen = 0
let pulling = 0
let animating = false
const resist = 0.45, threshold = 160, settleMs = 520
let vh = Math.round(window.innerHeight)

function setY(y: number, withTransition = false) {
  const el = snapRef.value
  if (!el) return
  const Y = Math.round(y)
  el.style.transition = withTransition ? `transform ${settleMs}ms cubic-bezier(.22,1,.36,1)` : 'none'
  el.style.transform = `translateY(${Y}px)`
}
function snapTo(idx: number) {
  animating = true; screen = idx; pulling = 0
  if (screen === 1) mountBigScreen()
  setY(idx === 0 ? 0 : -vh, true)
  window.setTimeout(() => { animating = false }, settleMs + 20)
}
function isOverChat(ev: any): boolean {
  const el = chatCardRef.value
  if (!el) return false
  const path = typeof ev.composedPath === 'function' ? ev.composedPath() : []
  if (Array.isArray(path) && path.some((n: any) => n === el || (n?.classList && n.classList.contains('chat-card')))) return true
  const pt = (ev.touches && ev.touches[0]) || ev
  if (!pt || typeof pt.clientX !== 'number' || typeof pt.clientY !== 'number') return false
  const r = el.getBoundingClientRect()
  return pt.clientX >= r.left && pt.clientX <= r.right && pt.clientY >= r.top && pt.clientY <= r.bottom
}

let wheelTimer: number | null = null
function onWheel(e: WheelEvent) {
  if (e.ctrlKey) return
  if (screen === 1) return
  if (isOverChat(e)) return
  if (hasScrollableY(e.target as Element)) return
  e.preventDefault()
  if (animating) return
  const dy = e.deltaY
  if (screen === 0 && dy > 0) {
    pulling = Math.min(vh, pulling + dy * resist)
    setY(-pulling)
  }
  if (wheelTimer) window.clearTimeout(wheelTimer)
  wheelTimer = window.setTimeout(() => {
    const dist = Math.abs(pulling)
    if (dist > threshold) snapTo(1); else snapTo(0)
  }, 120)
}

let startY = 0, moving = false, touchInChat = false
function onTouchStart(e: TouchEvent) {
  if (animating) return
  touchInChat = isOverChat(e)
  if (touchInChat) return
  startY = e.touches[0].clientY; moving = true
}
function onTouchMove(e: TouchEvent) {
  if (touchInChat) return
  if (!moving || animating) return
  if (screen === 1) return
  if (hasScrollableY(e.target as Element)) return
  const y = e.touches[0].clientY
  const dy = y - startY
  if (screen === 0 && dy < 0) {
    pulling = Math.min(vh, (-dy) * resist)
    setY(-pulling)
    e.preventDefault()
  }
}
function onTouchEnd() {
  if (touchInChat) { touchInChat = false; return }
  if (!moving || animating) return
  moving = false
  const dist = Math.abs(pulling)
  if (dist > threshold) snapTo(1); else snapTo(0)
}
function hasScrollableY(el: Element | null): boolean {
  while (el && el !== document.body) {
    const s = getComputedStyle(el)
    const can = /(auto|scroll)/.test(s.overflowY) && (el.scrollHeight > el.clientHeight)
    if (can) return true
    el = el.parentElement
  }
  return false
}

// 业务大屏：预加载
function preloadBigScreen() {
  if (!BIG_SCREEN_URL) return
  if (document.getElementById('bigscreen-preload')) return
  const pre = document.createElement('iframe')
  pre.id = 'bigscreen-preload'
  pre.src = BIG_SCREEN_URL
  pre.tabIndex = -1
  pre.setAttribute('aria-hidden', 'true')
  pre.style.position = 'absolute'
  pre.style.left = '-99999px'
  pre.style.top = '0'
  pre.style.width = '1px'
  pre.style.height = '1px'
  pre.style.opacity = '0'
  pre.style.pointerEvents = 'none'
  document.body.appendChild(pre)
}
function mountBigScreen() {
  if (!BIG_SCREEN_URL) return
  const pre = document.getElementById('bigscreen-preload') as HTMLIFrameElement | null
  const holder = bigScreenRef.value
  if (!holder) return
  if (pre) {
    pre.id = 'bigScreen'
    pre.removeAttribute('aria-hidden')
    pre.removeAttribute('tabIndex')
    pre.style.cssText = 'position:absolute;inset:0;width:100vw;height:100vh;border:0;border-radius:0;background:#0b1220'
    holder.replaceWith(pre)
    bigScreenRef.value = pre
  } else if (!holder.getAttribute('src')) {
    bigIframeSrc.value = BIG_SCREEN_URL
  }
}

onMounted(() => {
  ensureFontAwesome()   // 确保有 FA
  injectIconfont()      // 可选：若配置了 iconfont，就加载

  // 监听通知公告卡片大小变化（包含浏览器窗口缩放、高度变化等）
  if ('ResizeObserver' in window) {
    noticeResizeObserver = new ResizeObserver(() => {
      updateVisibleNoticeCount()
    })
    if (noticeCardRef.value) {
      noticeResizeObserver.observe(noticeCardRef.value)
    }
  }

  const vp = viewportRef.value
  if (!vp) return
  vh = Math.round(window.innerHeight)
  setY(0, false)

  // 监听输入框尺寸，动态更新底部留白；并保持“粘底”体验
  const iw = inputWrapRef.value
  if ('ResizeObserver' in window && iw) {
    ro = new ResizeObserver(updateComposerHeight)
    ro.observe(iw)
    updateComposerHeight()
  } else {
    setTimeout(updateComposerHeight, 0)
    window.addEventListener('resize', updateComposerHeight)
  }
  // 当消息数量变化时，若靠近底部则继续粘底
  watch(() => chat.messages.value.length, () => updateComposerHeight())

  if ('requestIdleCallback' in window) {
    ;(window as any).requestIdleCallback(preloadBigScreen, { timeout: 3000 })
  } else {
    setTimeout(preloadBigScreen, 1500)
  }
  window.addEventListener('wheel', onWheel, { passive: false })
  vp.addEventListener('touchstart', onTouchStart, { passive: true })
  vp.addEventListener('touchmove', onTouchMove, { passive: false })
  vp.addEventListener('touchend', onTouchEnd, { passive: true })
  window.addEventListener('resize', () => { vh = Math.round(window.innerHeight); setY(screen === 0 ? 0 : -vh, false) })

  void fetchLatestNews()
})

onBeforeUnmount(() => {
  window.removeEventListener('wheel', onWheel as any)

  if (ro) ro.disconnect()
  if (noticeResizeObserver) noticeResizeObserver.disconnect()

  if (carouselTimer) window.clearInterval(carouselTimer)
  carouselTimer = null
})


</script>

<style scoped>
/* ===== 全局容器占满；背景铺满 ===== */
:global(html, body, #app) {
  height: 100%;
  margin: 0;
  overflow: hidden;
  background: #f3f5f8 !important;
  overscroll-behavior: none;
  font: 14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;
}

/* 根容器 */
.mini-page { position: relative; display: flex; flex-direction: column; height: 100%; min-height: 0; background: transparent; }

/* ===== 视口（两屏） ===== */
.viewport{
  position:relative;
  width:100vw; height:100vh;
  overflow:hidden; touch-action:none;
  background: url(/scdb_bg.png) center/cover no-repeat;

  /* ====== 可调变量 ====== */
  --right-rail-w: 104px;   /* 右侧侧栏宽度 */
  --shell-max-w: 1520px;   /* 主体最大宽度 */
  --page-offset-x: calc(-0.5 * var(--right-rail-w));
  --chat-gap: 8px;     /* 聊天区与容器的统一边距 */
  --composer-h: 112px;     /* 动态：输入区高度（由 JS 写入） */

  /* 侧栏尺寸 */
  --rail-padding-y: 18px;  /* 侧栏上下内边距 */
  --nav-item-h: 96px;      /* 导航项固定高度（等高） */
  --nav-item-gap: 14px;    /* 导航项间距 */
  --nav-icon-size: 36px;   /* 图标尺寸 */
  --nav-icon-color: #e8edf6;
}
@supports (height: 100svh){ .viewport{ height: 100svh; } }
.snap-wrapper{ position:absolute; inset:0; will-change:transform; transform:translateY(0); }
.screen{ width:100vw; height:100vh; background: transparent !important; }

/* ===== 右侧半透明导航：占满高度，右侧贴边 ===== */
.side-nav{
  position: fixed;
  inset: 0 0 0 auto;
  z-index: 20;
  width: var(--right-rail-w);
  padding: var(--rail-padding-y) 10px;
  display: grid;
  grid-auto-flow: row;
  grid-auto-rows: var(--nav-item-h);
  align-content: start; /* 从上往下摆放，底部留白 */
  gap: var(--nav-item-gap);

  background: rgba(58,80,107,.38);
  backdrop-filter: blur(8px) saturate(160%);
  -webkit-backdrop-filter: blur(8px) saturate(160%);
  box-shadow: 0 12px 30px rgba(0,0,0,.14);
  border-radius: 12px 0 0 12px;
}
.side-nav__item{
  width: 100%;
  height: var(--nav-item-h);
  display:flex; flex-direction:column; align-items:center; justify-content:center;
  gap:8px; border: 0; background: transparent; cursor: pointer;
  color:#eef3fb; text-decoration:none; user-select:none; border-radius: 10px;
  transition: transform .15s ease, background-color .15s ease, color .15s ease;
}
.side-nav__item:hover{ background: rgba(255,255,255,.22); color:#fff; transform: translateY(-1px); }
.side-nav__item:active{ transform: translateY(0); }

/* 图标 + 文案 */
.side-nav__icon{ position: relative; width: var(--nav-icon-size); height: var(--nav-icon-size); }
.side-nav__icon .icon{ width:100%; height:100%; display:block; fill: var(--nav-icon-color); }
.side-nav__icon i{ font-size: var(--nav-icon-size); color: var(--nav-icon-color); }
.side-nav__label{ font-size: 13px; line-height: 1; }

/* “NEW”等徽标（可选） */
.side-nav__badge{
  position:absolute; top:-6px; right:-10px;
  padding:2px 6px; font-size:10px; line-height:1; color:#fff;
  background:#f56c6c; border-radius:999px; font-weight:700;
}

/* ===== 屏一：两列（主体可水平挪动，不影响侧栏） ===== */
.shell{
  width: min(var(--shell-max-w), calc(100vw - 32px - var(--right-rail-w)));
  height: calc(100% - 56px);
  margin: 0 auto;
  transform: translateX(var(--page-offset-x));
  padding: 16px;
  display: grid; gap: 16px;
  grid-template-columns: minmax(720px, 1.05fr) minmax(520px, 0.95fr);
  align-items: stretch;
}
.col-card{
  height:100%;
  background:#fff;
  border-radius:12px;
  box-shadow:0 8px 24px rgba(0,0,0,.08);
  padding:12px;
  display:flex; flex-direction:column; gap:12px;
  overflow:hidden; min-height:0;
}
.title{ display:inline-flex; align-items:center; gap:8px; }
.title i{ font-size:18px; color:#0a74c0; }
.section-title{ display:flex; align-items:center; justify-content:space-between; font-weight:700; margin:2px 2px 10px; }
.section-title a{ color:#0a74c0; text-decoration:none; font-weight:600; }

/* 左列：新闻 + 通知 */
.left-col{ display:grid; grid-template-rows: auto 1fr; gap:12px; height:100%; }
.block{ background:#fff; border:1px solid #eef1f4; border-radius:10px; padding:10px; display:flex; flex-direction:column; min-height:0; }

.carousel{ position:relative; border-radius:10px; overflow:hidden; background:#e9eef4; aspect-ratio: 16/9; width:100%; height:auto; min-height:320px; }
.carousel img{ width:100%; height:100%; object-fit:cover; display:block; }
.carousel--empty{ display:flex; align-items:center; justify-content:center; color:#5f708a; font-size:16px; font-weight:500; }
.cap{ position:absolute; left:0; right:0; bottom:0; padding:10px 14px; color:#fff; background:linear-gradient(to top,rgba(0,0,0,.55),rgba(0,0,0,0)); font-size:13px; }
.nav-btn{ position:absolute; top:50%; transform:translateY(-50%); width:34px; height:34px; border-radius:50%; background:rgba(0,0,0,.35); color:#fff; border:0; cursor:pointer; }
.nav-btn:hover{ background:rgba(0,0,0,.55) } .prev{ left:8px } .next{ right:8px }
.dots{ position:absolute; right:10px; bottom:10px; display:flex; gap:6px; }
.dot{ width:8px; height:8px; border-radius:50%; background:#fff; opacity:.45; cursor:pointer; }
.dot.active{ opacity:1; background:#0a74c0 }

/* 通知卡片本身，顺便加个 overflow 防止内部元素撑出 */
.notice-card{
  display:grid;
  grid-template-rows:auto 1fr auto;
  min-height:0;
  overflow:hidden;
}

/* 列表容器：不滚动，由 JS 控制条数 */
.notice-list{
  list-style:none;
  margin:0;
  padding:0;
  display:grid;
  grid-auto-rows:32px;
  align-content:start;
  height:100%;
  overflow:hidden;
}

/* 每一行：3 列布局（图标 | 标题 | 日期） */
.notice-list li{
  display:grid;
  grid-template-columns:auto 1fr auto;
  align-items:center;
  column-gap:8px;
  padding:0 4px;
  border-radius:6px;
}
.notice-list li:hover{ background:#f6f8fb; }

/* 图标保持原样 */
.notice-list i{
  font-size:18px;
  color:#0a74c0;
  opacity:.9;
}

/* 标题：占中间这一列，多了省略号 */
.notice-list a{
  min-width:0;
  color:#222;
  text-decoration:none;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}

/* 日期：固定宽度，永远显示完整，不会被压扁 */
.notice-list time{
  color:#666;
  font-size:12px;
  white-space:nowrap;
}

.more{ align-self:flex-end; color:#0a74c0; text-decoration:none; font-weight:600; margin-top:6px }

/* 右列：智能助手 */
.mid-col{ display:flex; flex-direction:column; height:100%; min-height:0; position:relative; }

/* 打开完整界面（仅助手板块显示） */
.open-full-fab{
  position:absolute; top:8px; right:8px; z-index:9;
  border:1px solid #dfe3ea; background:rgba(255,255,255,.9);
  border-radius:10px; padding:4px 8px; font-size:12px; cursor:pointer;
  box-shadow:0 2px 8px rgba(0,0,0,.06);
}

/* 聊天卡片：无边框，扩大有效宽度；输入框悬浮且与对话区同宽 */
.chat-card{
  position: relative;
  height: 100%;
  min-height: 0;
  border: 0;
  background: transparent;
}

/* 对话滚动区：极淡灰背景；底部留白 = 输入框实时高度 */
.mini-scroll{
  position: absolute;
  top: var(--chat-gap);
  right: var(--chat-gap);
  bottom: calc(var(--chat-gap) + var(--composer-h) + 2px);
  left: var(--chat-gap);
  overflow:auto;
  -webkit-overflow-scrolling: touch;
  scroll-behavior: smooth;
  background: rgba(255,255,255,.96);
  border: 1px solid #e3e8f0;
  border-radius:12px;
  overscroll-behavior: contain;
}

/* 覆盖式输入栏：与对话区同宽 */
.input-wrap{
  position: absolute;
  left: var(--chat-gap); right: var(--chat-gap); bottom: var(--chat-gap);
  z-index: 10;
  border: 1px solid #e3e8f0;
  background: rgba(255,255,255,.96);
  backdrop-filter: blur(6px) saturate(130%);
  box-shadow: 0 10px 30px rgba(0,0,0,.08);
}

/* 屏幕提示 & 返回 */
.drag-hint{
  position:absolute; left:50%; transform:translateX(-50%);
  bottom: calc(56px / 2);
  z-index:5; padding:6px 10px; border-radius:999px;
  background:rgba(0,0,0,.5); color:#fff; font-size:12px; user-select:none; pointer-events:none;
}
.home .shell{ height: calc(100% - 56px); }

.big{ position:relative; width:100vw; height:100vh; padding:0; margin:0 }
.big iframe{ position:absolute; inset:0; width:100vw; height:100vh; border:0; border-radius:0; background:#0b1220 }
.back-btn{
  position:absolute; left:50%; top:14px; transform:translateX(-50%);
  z-index:11; padding:12px 22px; border-radius:999px; border:0; cursor:pointer;
  background:rgba(0,0,0,.45); color:#fff; font-weight:800; letter-spacing:.5px
}
.back-btn:hover{ background:rgba(0,0,0,.65) }

/* 小屏：必要时隐藏侧栏 */
@media (max-width: 1200px) {
  .side-nav{ display:none; }
  .shell{ width: calc(100vw - 24px); transform: none !important; margin-right: 0; }
}
</style>
