import type { TaskEvent } from '@/types'

export const createTaskStreamUrl = (taskId: string): string =>
  `/ai/api/tasks/${encodeURIComponent(taskId)}/events`

export const parseTaskEvent = (raw: string): TaskEvent | null => {
  try {
    return JSON.parse(raw) as TaskEvent
  } catch (error) {
    console.warn('[tasks] failed to parse event payload', error)
    return null
  }
}
