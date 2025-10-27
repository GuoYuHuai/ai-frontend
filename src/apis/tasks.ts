import { SSE_BASE_PATH } from '@/config'
import type { TaskEvent } from '@/types'
import { joinUrl } from '@/utils/url'

export const createTaskStreamUrl = (taskId: string): string =>
  joinUrl(SSE_BASE_PATH, `/tasks/${encodeURIComponent(taskId)}/events`)

export const parseTaskEvent = (raw: string): TaskEvent | null => {
  try {
    return JSON.parse(raw) as TaskEvent
  } catch (error) {
    console.warn('[tasks] failed to parse event payload', error)
    return null
  }
}
