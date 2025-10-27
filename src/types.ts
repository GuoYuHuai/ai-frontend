export type Role = 'user' | 'assistant' | 'tool'

export type TabKey = 'qa' | 'write' | 'kb' | 'data' | 'meeting' | 'vision'

export interface SessionItem {
  session_id: string
  title?: string
  favorite?: boolean
  tab: TabKey
  created: string
  last_active: string
}

export interface Message {
  id: string
  role: Role
  content: string
  created: string
  attachments?: Attachment[]
  meta?: Record<string, unknown>
}

export interface Attachment {
  file_id: string
  filename: string
  mime: string
  size: number
  url?: string
}

export type MessageStatus = 'pending' | 'streaming' | 'done' | 'error'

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
