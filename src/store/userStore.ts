import { defineStore } from 'pinia'

import type { UserProfile } from '@/types'
import { setHttpAuthToken } from '@/utils/http'

const TOKEN_STORAGE_KEY = 'ai.auth.token'
const TOKEN_EXPIRES_STORAGE_KEY = 'ai.auth.token.exp'
const PROFILE_STORAGE_KEY = 'ai.auth.user.profile'

const readStoredToken = () => {
  if (typeof window === 'undefined') {
    return { token: null as string | null, expiresAt: null as number | null }
  }
  const token = window.localStorage.getItem(TOKEN_STORAGE_KEY)
  const expiresRaw = window.localStorage.getItem(TOKEN_EXPIRES_STORAGE_KEY)
  const expiresAt = expiresRaw ? Number(expiresRaw) : null
  if (expiresAt && Number.isFinite(expiresAt) && expiresAt <= Date.now()) {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY)
    window.localStorage.removeItem(TOKEN_EXPIRES_STORAGE_KEY)
    return { token: null, expiresAt: null }
  }
  return { token, expiresAt: Number.isFinite(expiresAt) ? (expiresAt as number) : null }
}

const sanitizeUserProfile = (profile: UserProfile | null | undefined): UserProfile | null => {
  if (!profile) return null
  const name = typeof profile.name === 'string' ? profile.name.trim() : ''
  if (!name) return null
  const id = typeof profile.id === 'string' ? profile.id.trim() : ''
  const normalized: UserProfile = {
    ...profile,
    id: id || name,
    name,
  }
  return normalized
}

const readStoredProfile = (): UserProfile | null => {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as UserProfile | null
    const sanitized = sanitizeUserProfile(parsed ?? null)
    if (!sanitized) {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY)
      return null
    }
    return sanitized
  } catch (error) {
    console.warn('[auth] failed to read stored user profile', error)
    window.localStorage.removeItem(PROFILE_STORAGE_KEY)
    return null
  }
}

const persistProfile = (profile: UserProfile | null) => {
  if (typeof window === 'undefined') return
  if (!profile) {
    window.localStorage.removeItem(PROFILE_STORAGE_KEY)
    return
  }
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile))
  } catch (error) {
    console.warn('[auth] failed to persist user profile', error)
  }
}

export const useUserStore = defineStore('user', {
  state: () => {
    const { token, expiresAt } = readStoredToken()
    const profile = readStoredProfile()
    return {
      profile: profile as UserProfile | null,
      token,
      tokenExpiresAt: expiresAt as number | null,
      hydrated: false,
    }
  },
  getters: {
    isAuthenticated: (state) => Boolean(state.profile),
    hasValidToken: (state) => {
      if (!state.token) return false
      if (state.tokenExpiresAt && state.tokenExpiresAt <= Date.now()) {
        return false
      }
      return true
    },
  },
  actions: {
    hydrate() {
      if (this.hydrated) return
      if (typeof window !== 'undefined') {
        const { token, expiresAt } = readStoredToken()
        this.token = token
        this.tokenExpiresAt = expiresAt
        const profile = readStoredProfile()
        this.profile = profile
        setHttpAuthToken(this.token)
      }
      this.hydrated = true
    },
    setProfile(profile: UserProfile | null) {
      const sanitized = sanitizeUserProfile(profile)
      this.profile = sanitized
      persistProfile(sanitized)
      return sanitized
    },
    setToken(token: string | null, expiresIn?: number) {
      this.token = token
      if (typeof window !== 'undefined') {
        if (token) {
          window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
          if (typeof expiresIn === 'number' && Number.isFinite(expiresIn)) {
            const expiresAt = Date.now() + expiresIn * 1000
            this.tokenExpiresAt = expiresAt
            window.localStorage.setItem(TOKEN_EXPIRES_STORAGE_KEY, String(expiresAt))
          } else {
            this.tokenExpiresAt = null
            window.localStorage.removeItem(TOKEN_EXPIRES_STORAGE_KEY)
          }
        } else {
          window.localStorage.removeItem(TOKEN_STORAGE_KEY)
          window.localStorage.removeItem(TOKEN_EXPIRES_STORAGE_KEY)
          this.tokenExpiresAt = null
        }
      } else {
        this.tokenExpiresAt = token ? this.tokenExpiresAt : null
      }
      setHttpAuthToken(this.token)
    },
    reset() {
      this.profile = null
      this.setToken(null)
      persistProfile(null)
    },
  },
})
