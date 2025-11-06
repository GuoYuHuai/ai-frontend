export type Role = 'user' | 'assistant' | 'tool'

export type TabKey = 'qa' | 'write' | 'kb' | 'data' | 'meeting' | 'vision'

export interface HistorySummary {
  id: string
  name: string
  created_at: string
  updated_at: string
  message_count?: number
}

export interface SessionItem {
  session_id: string
  title?: string
  favorite?: boolean
  tab: TabKey
  created: string
  last_active: string
}

export interface Attachment {
  file_id: string
  filename: string
  mime?: string
  size: number
  url?: string
}

export interface MessageContentSegment {
  type: 'text' | 'process' | 'think'
  content: string
  info?: Record<string, unknown>
}

export interface HistoryMessageContentBlock {
  type: 'text' | 'process' | 'think'
  content: string
  info?: Record<string, unknown>
}

export interface Message {
  id: string
  role: Role
  content: string
  created: string
  attachments?: Attachment[]
  segments?: MessageContentSegment[]
  meta?: Record<string, unknown>
}

export type MessageStatus = 'pending' | 'streaming' | 'done' | 'error' | 'cancelled'

export interface ChatMessage extends Message {
  status?: MessageStatus
  references?: ReferenceHit[]
}

export interface ReferenceHit {
  source: string
  location?: string
  snippet?: string
}

export interface ChatDeltaEvent {
  event: 'delta'
  text: string
}

export interface ChatRefEvent {
  event: 'reference'
  ref: ReferenceHit
}

export interface ChatDoneEvent {
  event: 'done'
}

export interface ChatErrorEvent {
  event: 'error'
  message?: string
  code?: number
}

export interface ChatSessionEvent {
  event: 'session'
  session_id: string
  reply_id?: string
}

export type ChatEvent =
  | ChatDeltaEvent
  | ChatRefEvent
  | ChatDoneEvent
  | ChatErrorEvent
  | ChatSessionEvent

export interface TaskEvent {
  event: string
  progress?: number
  message?: string
  data?: Record<string, unknown>
  created?: string
}

export interface UserProfile {
  id: string
  name: string
  email?: string
  department?: string
  avatar?: string
  locale?: string
}

export interface PaginatedResponse<T> {
  items: T[]
  next_cursor?: string | null
}

export interface HistoryMessagePayload {
  id: string
  role: 'user' | 'assistant'
  content: string | HistoryMessageContentBlock[]
  created_at: string
  final_file_list?: Attachment[]
}

export interface HistoryDetail {
  id: string
  name: string
  messages: HistoryMessagePayload[]
  final_file_list?: Attachment[]
  created_at?: string
  updated_at?: string
}
