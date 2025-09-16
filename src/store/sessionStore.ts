import { defineStore } from 'pinia'

import type { SessionItem, TabKey } from '@/types'
import { compareByUpdatedTimeDesc } from '@/utils/date'

const sortSessions = (sessions: SessionItem[]) => {
  return [...sessions].sort(compareByUpdatedTimeDesc)
}

export const useSessionStore = defineStore('session', {
  state: () => ({
    sessions: [] as SessionItem[],
    cursor: null as string | null,
    loading: false,
    hasMore: true,
    currentSessionId: null as string | null,
    currentTab: 'qa' as TabKey,
  }),
  getters: {
    currentSession(state): SessionItem | null {
      return state.sessions.find((item) => item.session_id === state.currentSessionId) ?? null
    },
  },
  actions: {
    setSessions(sessions: SessionItem[], cursor: string | null = null) {
      this.sessions = sortSessions(sessions)
      this.cursor = cursor
    },
    appendSessions(sessions: SessionItem[], cursor: string | null = null) {
      const map = new Map(this.sessions.map((item) => [item.session_id, item] as const))
      sessions.forEach((item) => {
        map.set(item.session_id, item)
      })
      this.sessions = sortSessions(Array.from(map.values()))
      this.cursor = cursor
    },
    setLoading(value: boolean) {
      this.loading = value
    },
    setHasMore(value: boolean) {
      this.hasMore = value
    },
    setCurrentSession(id: string | null) {
      this.currentSessionId = id
    },
    setCurrentTab(tab: TabKey) {
      this.currentTab = tab
    },
    upsertSession(item: SessionItem) {
      const index = this.sessions.findIndex((session) => session.session_id === item.session_id)
      if (index === -1) {
        this.sessions = sortSessions([...this.sessions, item])
      } else {
        const next = [...this.sessions]
        next.splice(index, 1, item)
        this.sessions = sortSessions(next)
      }
    },
    removeSession(sessionId: string) {
      this.sessions = this.sessions.filter((item) => item.session_id !== sessionId)
      if (this.currentSessionId === sessionId) {
        this.currentSessionId = null
      }
    },
    toggleFavorite(sessionId: string, favorite: boolean) {
      const target = this.sessions.find((item) => item.session_id === sessionId)
      if (target) {
        target.favorite = favorite
      }
    },
  },
})
