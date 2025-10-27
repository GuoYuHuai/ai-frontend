import { ElMessage } from 'element-plus'
import { computed, ref, watch } from 'vue'

import { createChatSocketUrl, parseChatEvent, sendChatMessage } from '@/apis/chat'
import { CHAT_FEATURE_ENABLED } from '@/config'
import type { Attachment, ChatEvent, ChatMessage } from '@/types'
import { useWS } from '@/composables/useWS'

const generateId = () => `${Date.now().toString(36)}-${Math.random().toString(16).slice(2)}`

interface SendMessagePayload {
  content: string
  attachments?: Attachment[]
  sessionId?: string | null
  options?: Record<string, unknown>
}

type ExtendedChatEvent = ChatEvent & {
  session_id?: string
  reply_id?: string
  message?: string
}

const nowISO = () => new Date().toISOString()

export const useChatSession = () => {
  const sessionId = ref<string | null>(null)
  const messages = ref<ChatMessage[]>([])
  const sending = ref(false)
  const streaming = ref(false)
  const error = ref<string | null>(null)
  const activeAssistantId = ref<string | null>(null)
  const streamUrl = ref<string | null>(null)

  const stopStream = () => {
    streamUrl.value = null
  }

  const findMessage = (id: string | null) =>
    id ? messages.value.find((item) => item.id === id) ?? null : null

  const applyEvent = (payload: ExtendedChatEvent) => {
    if (payload.session_id && typeof payload.session_id === 'string') {
      sessionId.value = payload.session_id
    }
    const target = findMessage(activeAssistantId.value)
    if (!target) return

    switch (payload.event) {
      case 'delta':
        target.content += payload.text ?? ''
        target.status = 'streaming'
        break
      case 'reference':
        target.references = [...(target.references ?? []), payload.ref]
        break
      case 'done':
        target.status = 'done'
        streaming.value = false
        stopStream()
        break
      case 'error': {
        target.status = 'error'
        if (payload.message) {
          target.meta = { ...(target.meta ?? {}), error: payload.message }
          ElMessage.error(payload.message)
        }
        streaming.value = false
        stopStream()
        break
      }
      case 'session':
        // session event is handled at the top via session_id
        break
      default:
        break
    }
  }

  const { status: streamStatus, close: closeStream } = useWS(
    streamUrl,
    {
      onMessage: (event) => {
        if (typeof event.data !== 'string') return
        const payload = parseChatEvent(event.data) as ExtendedChatEvent | null
        if (!payload) return
        applyEvent(payload)
      },
      onClose: () => {
        if (streaming.value) {
          streaming.value = false
          const target = findMessage(activeAssistantId.value)
          if (target && target.status === 'streaming') {
            target.status = 'done'
          }
        }
      },
      onError: () => {
        streaming.value = false
        const target = findMessage(activeAssistantId.value)
        if (target && target.status !== 'done') {
          target.status = 'error'
        }
      },
    },
    {
      immediate: false,
      autoReconnect: false,
      heartbeatInterval: 30000,
    },
  )

  watch(streamStatus, (value) => {
    if (value === 'open') {
      streaming.value = true
    }
  })

  const setSessionId = (id: string | null, options: { reset?: boolean } = {}) => {
    const changed = sessionId.value !== id
    sessionId.value = id
    const shouldReset = options.reset ?? changed
    if (shouldReset) {
      messages.value = []
      activeAssistantId.value = null
      error.value = null
    }
  }

  const reset = () => {
    sessionId.value = null
    messages.value = []
    activeAssistantId.value = null
    streaming.value = false
    sending.value = false
    error.value = null
    stopStream()
  }

  const sendMessage = async ({
    content,
    attachments,
    sessionId: overrideSessionId,
    options,
  }: SendMessagePayload) => {
  if (!content.trim()) {
    throw new Error('请输入内容')
  }
  if (sending.value || streaming.value) {
    throw new Error('正在处理上一条消息，请稍候')
  }
  if (!CHAT_FEATURE_ENABLED) {
    throw new Error('对话功能尚未接入后端接口，当前仅支持附件上传测试')
  }

  sending.value = true
  error.value = null

    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content,
      created: nowISO(),
      attachments,
      status: 'done',
    }
    messages.value.push(userMessage)

    const assistantMessage: ChatMessage = {
      id: generateId(),
      role: 'assistant',
      content: '',
      created: nowISO(),
      status: 'pending',
      references: [],
    }
    messages.value.push(assistantMessage)
    activeAssistantId.value = assistantMessage.id

    try {
      const attachmentIds = attachments?.map((item) => item.file_id) ?? []
      stopStream()
      const response = await sendChatMessage({
        message: content,
        session_id: overrideSessionId ?? sessionId.value ?? undefined,
        attachments: attachmentIds.length ? attachmentIds : undefined,
        options,
      })
      sessionId.value = response.session_id
      assistantMessage.status = 'streaming'
      streamUrl.value = createChatSocketUrl(response.session_id, response.reply_id)
      return response
    } catch (err) {
      const message = err instanceof Error ? err.message : '发送失败'
      assistantMessage.status = 'error'
      assistantMessage.meta = { ...(assistantMessage.meta ?? {}), error: message }
      error.value = message
      ElMessage.error(message)
      throw err
    } finally {
      sending.value = false
    }
  }

  const cancelStream = () => {
    stopStream()
    closeStream()
    streaming.value = false
    const target = findMessage(activeAssistantId.value)
    if (target && target.status === 'streaming') {
      target.status = 'done'
    }
  }

  return {
    sessionId,
    messages,
    sending,
    streaming: computed(() => streaming.value || streamStatus.value === 'open'),
    error,
    sendMessage,
    setSessionId,
    reset,
    cancelStream,
  }
}
