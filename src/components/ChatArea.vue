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
    <div ref="scrollContainer" class="chat-area__body">
      <template v-if="tab === 'qa'">
        <el-alert
          v-if="!chatEnabled"
          class="chat-area__notice"
          type="info"
          show-icon
          title="对话接口尚未上线"
          description="当前仅支持调试附件上传能力，发送提问将在后端接口就绪后开放。"
        />
        <div v-if="messageList.length" class="chat-area__conversation">
          <article
            v-for="message in messageList"
            :key="message.id"
            class="chat-message"
            :class="[
              `chat-message--${message.role}`,
              { 'is-streaming': message.status === 'streaming', 'is-error': message.status === 'error' },
            ]"
          >
            <div class="chat-message__meta">
              <span class="chat-message__role">{{ roleLabel(message.role) }}</span>
              <span class="chat-message__time">{{ formatRelativeTime(message.created) }}</span>
            </div>
            <div class="chat-message__content">
              <template v-if="message.segments?.length">
                <p
                  v-for="(segment, index) in message.segments"
                  :key="`${message.id}-segment-${index}`"
                  class="chat-message__text"
                  :class="segmentClass(segment)"
                >
                  {{ segment.content }}
                </p>
              </template>
              <p v-else-if="message.content" class="chat-message__text">{{ message.content }}</p>
              <div v-else-if="message.status === 'streaming'" class="chat-message__placeholder">
                <el-icon class="chat-message__spinner"><Loading /></el-icon>
                <span>正在生成回复…</span>
              </div>
              <div v-else-if="message.status === 'error'" class="chat-message__placeholder">回复失败</div>
            </div>
            <ul v-if="message.attachments?.length" class="chat-message__attachments">
              <li
                v-for="attachment in message.attachments"
                :key="attachment.file_id"
                class="chat-message__attachment"
              >
                <el-icon><Paperclip /></el-icon>
                <span class="chat-message__attachment-name">{{ attachment.filename }}</span>
                <span class="chat-message__attachment-size">{{ formatFileSize(attachment.size) }}</span>
                <el-button
                  text
                  type="primary"
                  size="small"
                  :loading="downloadingId === attachment.file_id"
                  @click.stop="downloadAttachment(attachment.file_id, attachment.filename)"
                >
                  <el-icon class="chat-message__download-icon"><Download /></el-icon>
                  下载
                </el-button>
              </li>
            </ul>
            <ul v-if="message.references?.length" class="chat-message__references">
              <li
                v-for="(reference, index) in message.references"
                :key="`${message.id}-ref-${index}`"
                class="chat-message__reference"
              >
                <span class="chat-message__ref-source">{{ reference.source }}</span>
                <span v-if="reference.snippet" class="chat-message__ref-snippet">{{ reference.snippet }}</span>
              </li>
            </ul>
            <div v-if="message.status === 'error' && message.meta?.error" class="chat-message__error">
              {{ message.meta.error }}
            </div>
          </article>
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
        <section v-if="historyAttachments.length" class="chat-area__panel">
          <h4 class="chat-area__panel-title">会话附件</h4>
          <ul class="chat-area__history-attachments">
            <li
              v-for="attachment in historyAttachments"
              :key="attachment.file_id"
              class="chat-area__history-attachment"
            >
              <div class="chat-area__history-attachment-info">
                <el-icon class="chat-area__history-attachment-icon"><Paperclip /></el-icon>
                <div class="chat-area__history-attachment-text">
                  <span class="chat-area__history-attachment-name">{{ attachment.filename }}</span>
                  <span class="chat-area__history-attachment-size">{{ formatFileSize(attachment.size) }}</span>
                </div>
              </div>
              <div class="chat-area__history-attachment-actions">
                <el-button
                  text
                  type="primary"
                  size="small"
                  :loading="downloadingId === attachment.file_id"
                  @click.stop="downloadAttachment(attachment.file_id, attachment.filename)"
                >
                  <el-icon class="chat-area__download-icon"><Download /></el-icon>
                  下载
                </el-button>
                <el-button text size="small" @click.stop="emit('view-attachment', attachment)">详情</el-button>
                <el-button
                  text
                  size="small"
                  type="danger"
                  @click.stop="emit('delete-attachment', attachment)"
                >
                  删除
                </el-button>
              </div>
            </li>
          </ul>
        </section>
        <section v-if="attachments.length" class="chat-area__panel">
          <h4 class="chat-area__panel-title">待发送附件</h4>
          <ul class="chat-area__attachment-list">
            <li v-for="task in attachments" :key="task.id" class="chat-area__attachment-item">
              <div class="chat-area__attachment-icon">
                <el-icon><Paperclip /></el-icon>
              </div>
              <div class="chat-area__attachment-meta">
                <span class="chat-area__attachment-name">{{ task.attachment?.filename }}</span>
                <span class="chat-area__attachment-size">{{ formatFileSize(task.attachment?.size ?? 0) }}</span>
              </div>
              <el-button link type="danger" @click="emit('remove-attachment', task.id)">
                <el-icon><Close /></el-icon>
              </el-button>
            </li>
          </ul>
        </section>
        <section v-if="uploadingTasks.length" class="chat-area__panel">
          <h4 class="chat-area__panel-title">上传中</h4>
          <ul class="chat-area__upload-list">
            <li v-for="task in uploadingTasks" :key="task.id" class="chat-area__upload-item">
              <div class="chat-area__upload-meta">
                <span class="chat-area__upload-name">{{ task.file.name }}</span>
                <span class="chat-area__upload-size">{{ formatFileSize(task.file.size) }}</span>
              </div>
              <el-progress :percentage="task.progress" :stroke-width="4" />
            </li>
          </ul>
        </section>
        <section v-if="failedTasks.length" class="chat-area__panel chat-area__panel--error">
          <h4 class="chat-area__panel-title">上传失败</h4>
          <ul class="chat-area__upload-list">
            <li v-for="task in failedTasks" :key="task.id" class="chat-area__upload-item">
              <div class="chat-area__upload-meta">
                <span class="chat-area__upload-name">{{ task.file.name }}</span>
                <span class="chat-area__upload-error">{{ task.error ?? '上传失败' }}</span>
              </div>
              <el-button link type="danger" @click="emit('remove-attachment', task.id)">移除</el-button>
            </li>
          </ul>
        </section>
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
import { Close, Download, Loading, Menu, Paperclip, Promotion } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { computed, nextTick, ref, toValue, watch, type MaybeRef } from 'vue'

import { downloadFile } from '@/apis/upload'
import type { Attachment, ChatMessage, MessageContentSegment, TabKey } from '@/types'
import type { UploadTask } from '@/composables/useUploader'
import { formatRelativeTime } from '@/utils/date'
import { formatFileSize } from '@/utils/file'

const props = defineProps<{
  tab: TabKey
  sessionId?: string | null
  isMobile?: boolean
  messages?: MaybeRef<ChatMessage[]>
  uploadTasks?: MaybeRef<UploadTask[]>
  attachments?: MaybeRef<UploadTask[]>
  historyFiles?: MaybeRef<Attachment[]>
  isStreaming?: MaybeRef<boolean>
  isSending?: MaybeRef<boolean>
  chatEnabled?: boolean
}>()

const emit = defineEmits<{
  (event: 'start-new'): void
  (event: 'use-example', question: string): void
  (event: 'toggle-sidebar'): void
  (event: 'remove-attachment', taskId: string): void
  (event: 'view-attachment', attachment: Attachment): void
  (event: 'delete-attachment', attachment: Attachment): void
}>()

const qaExamples = [
  '帮我总结本周项目亮点，给领导做周报开场',
  '根据制度《差旅管理办法》，出差审批需要哪些材料？',
  '请生成一封回访客户的邮件模板，语气专业友好',
]

const chatEnabled = computed(() => props.chatEnabled ?? true)

const messageList = computed(() => toValue(props.messages) ?? [])
const uploadTaskList = computed(() => toValue(props.uploadTasks) ?? [])
const attachments = computed(() => toValue(props.attachments) ?? [])
const historyAttachments = computed(() => toValue(props.historyFiles) ?? [])
const uploadingTasks = computed(() =>
  uploadTaskList.value.filter((task) => task.status === 'pending' || task.status === 'uploading'),
)
const failedTasks = computed(() => uploadTaskList.value.filter((task) => task.status === 'error'))

const downloadingId = ref<string | null>(null)

const triggerDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

const downloadAttachment = async (fileId: string, filename: string) => {
  if (!fileId) return
  if (downloadingId.value) return
  downloadingId.value = fileId
  try {
    const blob = await downloadFile(fileId)
    triggerDownload(blob, filename || '附件')
  } catch (error) {
    console.error('[chat] download attachment failed', error)
    const message = error instanceof Error ? error.message : '下载失败，请稍后再试'
    ElMessage.error(message)
  } finally {
    downloadingId.value = null
  }
}

const segmentClass = (segment: MessageContentSegment) => ({
  'chat-message__text--process': segment.type === 'process',
  'chat-message__text--think': segment.type === 'think',
})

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

const roleLabel = (role: ChatMessage['role']) => {
  switch (role) {
    case 'user':
      return '我'
    case 'assistant':
      return '助手'
    default:
      return '工具'
  }
}

const scrollContainer = ref<HTMLDivElement | null>(null)

const scrollToBottom = () => {
  const el = scrollContainer.value
  if (!el) return
  el.scrollTop = el.scrollHeight
}

watch(
  () => messageList.value.length,
  () => {
    nextTick(scrollToBottom)
  },
)

watch(
  () => toValue(props.isStreaming),
  (value) => {
    if (value) {
      nextTick(scrollToBottom)
    }
  },
)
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
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.chat-area__notice {
  margin-bottom: 8px;
}

.chat-area__conversation {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.chat-message {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 12px;
  background: var(--ai-surface-muted);
  border: 1px solid transparent;
}

.chat-message--assistant {
  background: rgba(71, 85, 105, 0.08);
}

.chat-message.is-streaming {
  border-color: rgba(59, 130, 246, 0.4);
}

.chat-message.is-error {
  border-color: rgba(244, 63, 94, 0.4);
}

.chat-message__meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--ai-text-tertiary);
}

.chat-message__role {
  font-weight: 600;
  color: var(--ai-text-secondary);
}

.chat-message__content {
  font-size: 14px;
  line-height: 1.7;
  color: var(--ai-text-primary);
  white-space: pre-wrap;
}

.chat-message__text {
  margin: 0;
}

.chat-message__text + .chat-message__text {
  margin-top: 6px;
}

.chat-message__text--process {
  color: var(--ai-text-secondary);
}

.chat-message__text--think {
  color: var(--ai-text-secondary);
  font-style: italic;
  background: rgba(59, 130, 246, 0.12);
  border-radius: 8px;
  padding: 6px 8px;
}

.chat-message__placeholder {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--ai-text-secondary);
}

.chat-message__spinner {
  animation: chat-spin 1s linear infinite;
}

.chat-message__attachments,
.chat-message__references {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.chat-message__attachment {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--ai-text-secondary);
}

.chat-message__attachment :deep(.el-button) {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
}

.chat-message__attachment-name {
  font-weight: 500;
}

.chat-message__attachment-size {
  color: var(--ai-text-tertiary);
}

.chat-message__reference {
  font-size: 12px;
  color: var(--ai-text-secondary);
  border-left: 2px solid rgba(148, 163, 184, 0.4);
  padding-left: 10px;
}

.chat-message__ref-source {
  font-weight: 600;
}

.chat-message__ref-snippet {
  display: block;
  margin-top: 4px;
  color: var(--ai-text-tertiary);
}

.chat-message__error {
  font-size: 12px;
  color: #ef4444;
}

.chat-area__panel {
  border: 1px solid var(--ai-border-subtle);
  border-radius: 12px;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.chat-area__panel--error {
  border-color: rgba(239, 68, 68, 0.4);
}

.chat-area__panel-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--ai-text-secondary);
}

.chat-area__history-attachments {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.chat-area__history-attachment {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--ai-border-muted);
  background: var(--ai-surface-muted);
}

.chat-area__history-attachment-info {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.chat-area__history-attachment-icon {
  color: var(--ai-primary);
}

.chat-area__history-attachment-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.chat-area__history-attachment-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--ai-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-area__history-attachment-size {
  font-size: 12px;
  color: var(--ai-text-tertiary);
}

.chat-area__history-attachment-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.chat-area__attachment-list,
.chat-area__upload-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.chat-area__attachment-item {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--ai-surface-muted);
  border-radius: 10px;
  padding: 8px 12px;
}

.chat-area__attachment-icon {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: rgba(59, 130, 246, 0.12);
  color: var(--ai-primary);
}

.chat-area__attachment-meta {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.chat-area__attachment-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--ai-text-primary);
}

.chat-area__attachment-size {
  font-size: 12px;
  color: var(--ai-text-tertiary);
}

.chat-area__upload-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.chat-area__upload-meta {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.chat-area__upload-name {
  font-size: 13px;
  color: var(--ai-text-primary);
  font-weight: 500;
}

.chat-area__upload-size {
  font-size: 12px;
  color: var(--ai-text-tertiary);
}

.chat-area__upload-error {
  font-size: 12px;
  color: #ef4444;
}

.chat-area__examples {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 32px;
  border: 1px dashed var(--ai-border-muted);
  border-radius: 16px;
  text-align: center;
}

.chat-area__examples-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--ai-text-primary);
}

.chat-area__examples-subtitle {
  margin: 0;
  font-size: 13px;
  color: var(--ai-text-secondary);
}

.chat-area__examples-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.chat-area__example {
  border: none;
  padding: 12px 16px;
  border-radius: 12px;
  background: rgba(59, 130, 246, 0.08);
  color: var(--ai-primary);
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}

.chat-area__example-icon {
  font-size: 20px;
}

.chat-area__coming-soon {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 0;
}

.chat-area__coming-text {
  margin-top: 12px;
  color: var(--ai-text-secondary);
}

@keyframes chat-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 1023px) {
  .chat-area {
    border-radius: 0;
    box-shadow: none;
    padding: 20px 16px 16px;
  }
}
</style>
