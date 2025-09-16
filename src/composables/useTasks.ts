import { computed, toValue, type MaybeRefOrGetter } from 'vue'

import { createTaskStreamUrl, parseTaskEvent } from '@/apis/tasks'
import type { TaskEvent } from '@/types'

import { useSSE } from './useSSE'

export const useTasks = () => {
  const listen = (
    taskId: MaybeRefOrGetter<string | null | undefined>,
    handler: (event: TaskEvent) => void,
  ) => {
    const url = computed(() => {
      const id = toValue(taskId)
      return id ? createTaskStreamUrl(id) : null
    })

    const controller = useSSE(
      url,
      {
        onMessage: (payload) => {
          if (!payload) return
          const event =
            typeof payload === 'string'
              ? parseTaskEvent(payload)
              : (payload as TaskEvent)
          if (event) {
            handler(event)
          }
        },
      },
      {
        withCredentials: true,
        autoReconnect: true,
        heartbeatInterval: 30000,
      },
    )

    return controller.stop
  }

  return { listen }
}
