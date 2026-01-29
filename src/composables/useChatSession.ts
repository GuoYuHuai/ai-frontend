import { ElMessage } from 'element-plus'
import { computed, ref, watch } from 'vue'

import { CHAT_FEATURE_ENABLED, resolveWsUrl } from '@/config'
import { fetchHistoryDetail } from '@/apis/history'
import type {
  Attachment,
  ChatMessage,
  HistoryDetail,
  HistoryMessagePayload,
  MessageContentSegment,
} from '@/types'
import { useUserStore } from '@/store/userStore'
import { useWS } from '@/composables/useWS'

const generateId = () => `${Date.now().toString(36)}-${Math.random().toString(16).slice(2)}`

const nowISO = () => new Date().toISOString()

const normalizeSegmentType = (value: unknown): MessageContentSegment['type'] => {
  if (value === 'process' || value === 'think') return value
  return 'text'
}

const normalizeSegments = (
  content: HistoryMessagePayload['content'],
): MessageContentSegment[] => {
  if (!content) return []
  if (Array.isArray(content)) {
    const segments: MessageContentSegment[] = []
    content.forEach((item) => {
      if (typeof item !== 'object' || !item) return
      const rawContent = 'content' in item ? (item as { content?: unknown }).content : null
      if (typeof rawContent !== 'string') return
      const rawType = 'type' in item ? (item as { type?: unknown }).type : 'text'
      const info =
        'info' in item && typeof (item as { info?: unknown }).info === 'object'
          ? ((item as { info?: Record<string, unknown> | null }).info ?? undefined)
          : undefined
      const segment: MessageContentSegment = {
        type: normalizeSegmentType(rawType),
        content: rawContent,
      }
      if (info) {
        segment.info = info
      }
      segments.push(segment)
    })
    return segments
  }
  if (typeof content === 'string') {
    return [{ type: 'text', content }]
  }
  return []
}

const flattenSegments = (segments: MessageContentSegment[]): string =>
  segments
    .filter((segment) => segment.type === 'text')
    .map((segment) => segment.content)
    .join('')

const normalizeAttachment = (value: unknown): Attachment | null => {
  if (!value || typeof value !== 'object') return null
  const source = value as Record<string, unknown>
  const fileId =
    (typeof source.file_id === 'string' && source.file_id) ||
    (typeof source.id === 'string' && source.id) ||
    null
  const filename =
    (typeof source.filename === 'string' && source.filename) ||
    (typeof source.file_name === 'string' && source.file_name) ||
    null
  const sizeValue = source.size ?? source.file_size
  const size = typeof sizeValue === 'number' && Number.isFinite(sizeValue) ? sizeValue : 0
  const mime = typeof source.mime === 'string' ? source.mime : undefined
  if (!fileId || !filename) return null
  return {
    file_id: fileId,
    filename,
    size,
    mime,
  }
}

const transformHistoryMessage = (record: HistoryMessagePayload): ChatMessage => {
  const segments = normalizeSegments(record.content)
  const attachments = Array.isArray(record.final_file_list)
    ? record.final_file_list
        .map(normalizeAttachment)
        .filter((item): item is Attachment => Boolean(item))
    : []

  return {
    id: record.id || generateId(),
    role: record.role,
    content: flattenSegments(segments),
    segments,
    created: record.created_at ?? nowISO(),
    attachments,
    status: 'done',
  }
}

const longestOverlap = (source: string, target: string): number => {
  const maxLength = Math.min(source.length, target.length)
  const windowSize = Math.min(maxLength, 1024)
  const sourceTail = source.slice(-windowSize)
  const targetHead = target.slice(0, windowSize)
  for (let length = windowSize; length > 0; length -= 1) {
    if (sourceTail.slice(-length) === targetHead.slice(0, length)) {
      return length
    }
  }
  return 0
}

const mergeTextContent = (existing: string, incoming: string): string => {
  if (!existing) return incoming
  if (!incoming) return existing
  if (incoming === existing) return existing
  if (incoming.startsWith(existing)) return incoming
  if (existing.startsWith(incoming)) return existing
  const overlap = longestOverlap(existing, incoming)
  if (overlap > 0) {
    return existing + incoming.slice(overlap)
  }
  return existing + incoming
}

const findLastIndexOfType = (
  segments: MessageContentSegment[],
  type: MessageContentSegment['type'],
): number => {
  for (let index = segments.length - 1; index >= 0; index -= 1) {
    if (segments[index]?.type === type) {
      return index
    }
  }
  return -1
}

const normalizeSegmentSequence = (segments: MessageContentSegment[]): MessageContentSegment[] => {
  const result: MessageContentSegment[] = []

  segments.forEach((segment) => {
    if (!segment || typeof segment.content !== 'string') return
    const content = segment.content
    if (!content.trim().length) return

    if (segment.type === 'process') {
      const lastProcessIndex = [...result]
        .map((item, index) => ({ item, index }))
        .reverse()
        .find((entry) => entry.item.type === 'process')?.index
      if (lastProcessIndex != null) {
        const existing = result[lastProcessIndex]
        if (
          existing.type === 'process' &&
          (segment.content === existing.content ||
            segment.content.startsWith(existing.content) ||
            existing.content.startsWith(segment.content))
        ) {
          existing.content = segment.content
          existing.info = { ...(existing.info ?? {}), ...(segment.info ?? {}) }
          return
        }
      }
      result.push({ ...segment })
      return
    }

    if (segment.type === 'think') {
      const targetIndex = findLastIndexOfType(result, 'think')
      if (targetIndex >= 0) {
        const existing = result[targetIndex]
        existing.content = mergeTextContent(existing.content, segment.content)
        existing.info = { ...(existing.info ?? {}), ...(segment.info ?? {}) }
      } else {
        result.push({ ...segment })
      }
      return
    }

    if (segment.type === 'text') {
      const targetIndex = findLastIndexOfType(result, 'text')
      if (targetIndex >= 0) {
        const existing = result[targetIndex]
        existing.content = mergeTextContent(existing.content, segment.content)
        existing.info = { ...(existing.info ?? {}), ...(segment.info ?? {}) }
      } else {
        result.push({ ...segment })
      }
      return
    }

    result.push({ ...segment })
  })

  return result
}

const mergeSegments = (target: ChatMessage, incoming: MessageContentSegment[]) => {
  if (!incoming.length) return
  const existing = Array.isArray(target.segments) ? target.segments : []
  const combined = [
    ...existing.map((segment) => ({ ...segment })),
    ...incoming.map((segment) => ({ ...segment })),
  ]
  const normalized = normalizeSegmentSequence(combined)
  target.segments = normalized
  target.content = flattenSegments(normalized)
}

interface SendMessagePayload {
  content: string
  attachments?: Attachment[]
  historyId?: string | null
  enableThinking?: boolean
}

interface ChatAgentAnswerSegment {
  type?: string
  content?: string
  info?: Record<string, unknown>
}

interface ChatAgentStreamData {
  history_id?: string
  chat_id?: string
  time?: number
  stream_finished?: boolean
  answer?: ChatAgentAnswerSegment[]
  message?: string
}

interface ChatAgentEnvelope {
  code?: number
  action?: string
  message?: string
  data?: ChatAgentStreamData
}

const CHAT_SUCCESS_CODE = 2000
const WS_HEARTBEAT = JSON.stringify({ action: 'ping', data: null })
const STOP_CHAT_ACTION = 'stop_chat_agent'

type ChatRunState = 'idle' | 'running' | 'cancelling' | 'cancelled' | 'finished'

const getStoppingCandidates = (state: Record<string, ChatRunState>) =>
  Object.entries(state)
    .filter(([, value]) => value === 'cancelling')
    .map(([chatId]) => chatId)

export const useChatSession = () => {
  const historyId = ref<string | null>(null)
  const messages = ref<ChatMessage[]>([])
  const sending = ref(false)
  const streaming = ref(false)
  const error = ref<string | null>(null)
  const activeAssistantId = ref<string | null>(null)
  const activeChatId = ref<string | null>(null)
  const lastStoppingChatId = ref<string | null>(null)

  const runStates = ref<Record<string, ChatRunState>>({})
  const runStateTimers = new Map<string, ReturnType<typeof setTimeout>>()

  const getChatRunState = (chatId: string | null | undefined): ChatRunState | null => {
    if (!chatId) return null
    return runStates.value[chatId] ?? null
  }

  const setChatRunState = (chatId: string | null | undefined, state: ChatRunState) => {
    if (!chatId) return
    runStates.value = { ...runStates.value, [chatId]: state }
  }

  const clearChatRunState = (chatId: string | null | undefined) => {
    if (!chatId) return
    const timer = runStateTimers.get(chatId)
    if (timer) {
      clearTimeout(timer)
      runStateTimers.delete(chatId)
    }
    const next = { ...runStates.value }
    delete next[chatId]
    runStates.value = next
  }

  const scheduleRunStateClear = (chatId: string) => {
    if (!chatId) return
    const existing = runStateTimers.get(chatId)
    if (existing) {
      clearTimeout(existing)
      runStateTimers.delete(chatId)
    }
    if (typeof window === 'undefined') {
      clearChatRunState(chatId)
      return
    }
    const timer = window.setTimeout(() => {
      runStateTimers.delete(chatId)
      clearChatRunState(chatId)
    }, 3000)
    runStateTimers.set(chatId, timer)
  }

  const resetRunStates = () => {
    runStateTimers.forEach((timer) => {
      clearTimeout(timer)
    })
    runStateTimers.clear()
    runStates.value = {}
    lastStoppingChatId.value = null
  }

  const userStore = useUserStore()
  const token = computed(() => (userStore.hasValidToken ? userStore.token : null))

  const wsUrl = ref<string | null>(typeof window !== 'undefined' ? resolveWsUrl() : null)
  const streamBuffers = new Map<string, MessageContentSegment[]>()
  let flushScheduled = false
  let recoverTimer: number | null = null
  let recoverDeadline = 0

  const stopRecoveryPoll = () => {
    if (recoverTimer) {
      window.clearInterval(recoverTimer)
      recoverTimer = null
    }
  }

  const scheduleFlush = () => {
    if (flushScheduled) return
    flushScheduled = true
    if (typeof window === 'undefined') {
      flushScheduled = false
      for (const [chatId, segments] of streamBuffers.entries()) {
        if (!segments.length) continue
        const target = messages.value.find(
          (item) => item.role === 'assistant' && item.meta?.chatId === chatId,
        )
        if (target) mergeSegments(target, segments)
        streamBuffers.set(chatId, [])
      }
      return
    }
    window.requestAnimationFrame(() => {
      flushScheduled = false
      for (const [chatId, segments] of streamBuffers.entries()) {
        if (!segments.length) continue
        const target = messages.value.find(
          (item) => item.role === 'assistant' && item.meta?.chatId === chatId,
        )
        if (target) mergeSegments(target, segments)
        streamBuffers.set(chatId, [])
      }
    })
  }

  const startRecoveryPoll = () => {
    if (typeof window === 'undefined') return
    if (!historyId.value) return
    if (recoverTimer) return
    recoverDeadline = Date.now() + 90_000
    recoverTimer = window.setInterval(async () => {
      if (!historyId.value || !activeChatId.value) return
      if (Date.now() > recoverDeadline) {
        stopRecoveryPoll()
        return
      }
      try {
        const detail = await fetchHistoryDetail({ id: historyId.value })
        const target = messages.value.find(
          (item) => item.role === 'assistant' && item.meta?.chatId === activeChatId.value,
        )
        if (!target) return
        const lastAssistant = [...(detail.messages ?? [])]
          .reverse()
          .find((item) => item.role === 'assistant')
        if (!lastAssistant) return
        const segments = normalizeSegments(lastAssistant.content)
        const nextText = flattenSegments(segments)
        const currentText = target.content ?? ''
        if (nextText && nextText.length > currentText.length) {
          target.segments = segments
          target.content = nextText
        }
      } catch (pollError) {
        console.warn('[chat] failed to recover history', pollError)
      }
    }, 2000)
  }

  const handleStreamPayload = (payload: ChatAgentStreamData) => {
    if (payload.history_id && typeof payload.history_id === 'string') {
      historyId.value = payload.history_id
    }
    if (!payload.chat_id) return

    const runState = getChatRunState(payload.chat_id)
    const target = messages.value.find(
      (item) => item.role === 'assistant' && item.meta?.chatId === payload.chat_id,
    )
    if (!target) return

    const segments: MessageContentSegment[] = []
    if (Array.isArray(payload.answer)) {
      payload.answer.forEach((item) => {
        if (!item || typeof item !== 'object') return
        if (typeof item.content !== 'string') return
        const segment: MessageContentSegment = {
          type: normalizeSegmentType(item.type),
          content: item.content,
        }
        if (item.info && typeof item.info === 'object') {
          segment.info = item.info as Record<string, unknown>
        }
        segments.push(segment)
      })
    }

    const shouldIgnoreSegments = runState === 'cancelling' || runState === 'cancelled'

    if (!shouldIgnoreSegments && segments.length) {
      const chatId = payload.chat_id
      const buffered = streamBuffers.get(chatId) ?? []
      buffered.push(...segments)
      streamBuffers.set(chatId, buffered)
      scheduleFlush()
      if (target.meta?.connectionLost) {
        target.meta = { ...(target.meta ?? {}), connectionLost: false }
      }
      stopRecoveryPoll()
    }

    if (payload.stream_finished) {
      if (shouldIgnoreSegments || target.status === 'cancelled') {
        target.status = 'cancelled'
        target.meta = { ...(target.meta ?? {}), stopStatus: 'cancelled' }
        scheduleRunStateClear(payload.chat_id)
        if (lastStoppingChatId.value === payload.chat_id) {
          lastStoppingChatId.value = null
        }
      } else {
        target.status = 'done'
        clearChatRunState(payload.chat_id)
      }
      if (target.meta?.connectionLost) {
        target.meta = { ...(target.meta ?? {}), connectionLost: false }
      }
      stopRecoveryPoll()
      streaming.value = false
      activeAssistantId.value = null
      activeChatId.value = null
    } else if (!shouldIgnoreSegments) {
      target.status = 'streaming'
      streaming.value = true
      setChatRunState(payload.chat_id, 'running')
    }
  }

  const handleStopAck = (envelope: ChatAgentEnvelope) => {
    if (envelope.code && envelope.code !== CHAT_SUCCESS_CODE) {
      if (envelope.message) {
        ElMessage.warning(envelope.message)
      }
      return
    }

    const pendingIds = getStoppingCandidates(runStates.value)
    const targetIds = pendingIds.length
      ? pendingIds
      : lastStoppingChatId.value
      ? [lastStoppingChatId.value]
      : []

    targetIds.forEach((chatId) => {
      const target = messages.value.find((item) => item.meta?.chatId === chatId)
      if (target) {
        target.status = 'cancelled'
        target.meta = { ...(target.meta ?? {}), stopStatus: 'cancelled' }
      }
      setChatRunState(chatId, 'cancelled')
      scheduleRunStateClear(chatId)
      if (lastStoppingChatId.value === chatId) {
        lastStoppingChatId.value = null
      }
    })

    streaming.value = false
    activeAssistantId.value = null
    activeChatId.value = null
    stopRecoveryPoll()
  }

  const handleSocketMessage = (event: MessageEvent<unknown>) => {
    if (typeof event.data !== 'string') return
    try {
      const envelope = JSON.parse(event.data) as ChatAgentEnvelope
      if (!envelope || !envelope.action) return
      if (envelope.action === STOP_CHAT_ACTION) {
        handleStopAck(envelope)
        return
      }
      if (envelope.action !== 'chat_agent') return
      if (envelope.code && envelope.code !== CHAT_SUCCESS_CODE) {
        const target = activeAssistantId.value
          ? messages.value.find((item) => item.id === activeAssistantId.value)
          : null
        const reason = envelope.message || envelope.data?.message || '对话发生错误'
        if (target) {
          target.status = 'error'
          target.meta = { ...(target.meta ?? {}), error: reason }
        }
        const relatedChatId =
          typeof (target?.meta?.chatId) === 'string'
            ? (target?.meta?.chatId as string)
            : activeChatId.value
        if (relatedChatId) {
          clearChatRunState(relatedChatId)
        }
        lastStoppingChatId.value = null
        streaming.value = false
        stopRecoveryPoll()
        error.value = reason
        if (reason) {
          ElMessage.error(reason)
        }
        return
      }
      if (envelope.data) {
        handleStreamPayload(envelope.data)
      }
    } catch (err) {
      console.warn('[chat] failed to parse ws message', err)
    }
  }

  const markConnectionLost = () => {
    if (!activeChatId.value || !activeAssistantId.value) return
    const target = messages.value.find((item) => item.id === activeAssistantId.value)
    if (!target) return
    if (target.status === 'done' || target.status === 'error' || target.status === 'cancelled') {
      return
    }
    target.status = 'streaming'
    target.meta = { ...(target.meta ?? {}), connectionLost: true }
    streaming.value = true
    startRecoveryPoll()
  }

  const { status: socketStatus, send: socketSend, reconnect, close } = useWS(
    wsUrl,
    {
      onMessage: handleSocketMessage,
      onOpen: () => {
        if (activeChatId.value) {
          const target = activeAssistantId.value
            ? messages.value.find((item) => item.id === activeAssistantId.value)
            : null
          if (target) {
            target.meta = { ...(target.meta ?? {}), connectionLost: false }
          }
          stopRecoveryPoll()
          return
        }
        streaming.value = false
      },
      onError: () => {
        markConnectionLost()
      },
      onClose: () => {
        markConnectionLost()
      },
    },
    {
      immediate: false,
      autoReconnect: true,
      heartbeatInterval: 20000,
      heartbeatMessage: WS_HEARTBEAT,
      bearerToken: token,
    },
  )

  const ensureSocketReady = async (): Promise<void> => {
    if (!CHAT_FEATURE_ENABLED) {
      throw new Error('对话功能暂未开启')
    }
    if (!token.value) {
      throw new Error('请先登录后再进行对话')
    }
    wsUrl.value = typeof window !== 'undefined' ? resolveWsUrl() : null
    if (socketStatus.value === 'open') return
    reconnect()
    await new Promise<void>((resolve, reject) => {
      let settled = false
      let stopWatch: () => void = () => {}

      const cleanup = () => {
        if (settled) return
        settled = true
        stopWatch()
        clearTimeout(timer)
      }

      const timer = setTimeout(() => {
        cleanup()
        reject(new Error('连接服务超时，请稍后重试'))
      }, 8000)

      stopWatch = watch(
        socketStatus,
        (status) => {
          if (status === 'open') {
            cleanup()
            resolve()
          } else if (status === 'error') {
            cleanup()
            reject(new Error('连接服务失败，请稍后重试'))
          }
        },
        { immediate: true },
      )
    })
  }

  watch(
    token,
    (value) => {
      if (value) {
        wsUrl.value = typeof window !== 'undefined' ? resolveWsUrl() : null
        reconnect()
      } else {
        close()
      }
    },
    { immediate: true },
  )

  const reset = () => {
    historyId.value = null
    messages.value = []
    sending.value = false
    streaming.value = false
    error.value = null
    activeAssistantId.value = null
    activeChatId.value = null
    streamBuffers.clear()
    stopRecoveryPoll()
    resetRunStates()
  }

  const setHistoryFromDetail = (detail: HistoryDetail | null) => {
    if (!detail) {
      reset()
      return
    }
    historyId.value = detail.id
    messages.value = Array.isArray(detail.messages)
      ? detail.messages.map(transformHistoryMessage)
      : []
    streaming.value = false
    sending.value = false
    error.value = null
    activeAssistantId.value = null
    activeChatId.value = null
    streamBuffers.clear()
    stopRecoveryPoll()
    resetRunStates()
  }

  const setHistoryId = (id: string | null, options: { reset?: boolean } = {}) => {
    const changed = historyId.value !== id
    historyId.value = id
    if (options.reset ?? changed) {
      messages.value = []
      streaming.value = false
      sending.value = false
      error.value = null
      activeAssistantId.value = null
      activeChatId.value = null
      streamBuffers.clear()
      stopRecoveryPoll()
      resetRunStates()
    }
  }

  const stopActiveChat = () => {
    const chatId = activeChatId.value
    if (!chatId) return
    const assistantId = activeAssistantId.value
    const target = assistantId
      ? messages.value.find((item) => item.id === assistantId)
      : null
    if (!target) return
    if (target.status === 'done' || target.status === 'error') return
    const currentState = getChatRunState(chatId)
    if (currentState === 'cancelling' || currentState === 'cancelled') {
      return
    }

    const nextMeta = { ...(target.meta ?? {}) }
    nextMeta.stopStatus = 'cancelling'

    target.status = 'cancelled'
    target.meta = nextMeta
    streaming.value = false
    activeAssistantId.value = null
    activeChatId.value = null
    lastStoppingChatId.value = chatId
    setChatRunState(chatId, 'cancelling')

    const payload = {
      action: STOP_CHAT_ACTION,
      data: { chat_id: chatId },
    }

    try {
      socketSend(JSON.stringify(payload))
    } catch (error) {
      console.warn('[chat] stop request failed', error)
      const revertedMeta = { ...(nextMeta as Record<string, unknown>) }
      delete revertedMeta.stopStatus
      target.meta = revertedMeta
      target.status = 'streaming'
      streaming.value = true
      activeAssistantId.value = assistantId
      activeChatId.value = chatId
      setChatRunState(chatId, 'running')
      lastStoppingChatId.value = null
      ElMessage.error('终止对话失败，请稍后重试')
    }
  }

  const isCancelling = computed(() => {
    const chatId = lastStoppingChatId.value
    if (!chatId) return false
    return runStates.value[chatId] === 'cancelling'
  })

  const canStop = computed(() => Boolean(streaming.value && activeChatId.value))

  const sendMessage = async ({
    content,
    attachments,
    historyId: overrideHistoryId,
    enableThinking,
  }: SendMessagePayload) => {
    const text = content.trim()
    if (!text) {
      throw new Error('请输入内容')
    }
    if (sending.value || streaming.value) {
      throw new Error('正在处理上一条消息，请稍候')
    }
    if (!CHAT_FEATURE_ENABLED) {
      throw new Error('对话功能暂未开启')
    }

    const targetHistoryId = overrideHistoryId ?? historyId.value
    if (!targetHistoryId) {
      throw new Error('请先创建对话历史后再发送消息')
    }

    sending.value = true
    error.value = null

    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: text,
      created: nowISO(),
      attachments,
      segments: [{ type: 'text', content: text }],
      status: 'done',
    }
    messages.value.push(userMessage)

    const assistantMessage: ChatMessage = {
      id: generateId(),
      role: 'assistant',
      content: '',
      created: nowISO(),
      status: 'pending',
      segments: [],
      meta: {},
    }
    messages.value.push(assistantMessage)
    activeAssistantId.value = assistantMessage.id

    const chatId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : generateId()
    assistantMessage.meta = { ...(assistantMessage.meta ?? {}), chatId }
    activeChatId.value = chatId

    const fileIds = attachments?.map((item) => item.file_id).filter(Boolean) ?? []

    interface ChatAgentMessagePayload {
      role: 'user' | 'assistant'
      content: { type: MessageContentSegment['type']; content: string; info?: Record<string, unknown> }[]
    }

    const serializeMessage = (message: ChatMessage): ChatAgentMessagePayload => {
      const baseSegments: MessageContentSegment[] =
        Array.isArray(message.segments) && message.segments.length
          ? (message.segments as MessageContentSegment[])
          : [{ type: 'text', content: message.content }]

      const normalized = baseSegments
        .filter((segment) => typeof segment.content === 'string' && segment.content.trim().length)
        .map((segment) => {
          const block = {
            type: normalizeSegmentType(segment.type),
            content: segment.content,
          } as { type: MessageContentSegment['type']; content: string; info?: Record<string, unknown> }
          if (segment.info && typeof segment.info === 'object') {
            block.info = segment.info
          }
          return block
        })

      if (!normalized.length && typeof message.content === 'string' && message.content.trim()) {
        normalized.push({ type: 'text', content: message.content.trim() })
      }

      return {
        role: message.role as 'user' | 'assistant',
        content: normalized,
      }
    }

    const priorMessages = messages.value
      .filter((item) => item.id !== userMessage.id)
      .filter((item): item is ChatMessage & { role: 'user' | 'assistant' } =>
        item.role === 'user' || item.role === 'assistant',
      )
      .map((item) => serializeMessage(item))

    try {
      await ensureSocketReady()
      const payload = {
        action: 'chat_agent',
        data: {
          history_id: targetHistoryId,
          chat_id: chatId,
          messages: [...priorMessages, serializeMessage(userMessage)],
          final_file_id_list: fileIds,
          enable_thinking: enableThinking ?? true,
        },
      }
      socketSend(JSON.stringify(payload))
      assistantMessage.status = 'streaming'
      streaming.value = true
      historyId.value = targetHistoryId
      setChatRunState(chatId, 'running')
    } catch (err) {
      const message = err instanceof Error ? err.message : '发送失败'
      assistantMessage.status = 'error'
      assistantMessage.meta = { ...(assistantMessage.meta ?? {}), error: message }
      error.value = message
      activeAssistantId.value = null
      activeChatId.value = null
      clearChatRunState(chatId)
      throw err
    } finally {
      sending.value = false
    }
  }

  const sessionIdComputed = computed(() => historyId.value)

  return {
    historyId,
    sessionId: sessionIdComputed,
    messages,
    sending,
    streaming,
    error,
    reset,
    setHistoryFromDetail,
    setHistoryId,
    sendMessage,
    stopActiveChat,
    canStop,
    isCancelling,
  }
}
