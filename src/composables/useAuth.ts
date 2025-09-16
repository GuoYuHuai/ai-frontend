import { computed, ref } from 'vue'

import { consumeTicket, fetchCurrentUser } from '@/apis/auth'
import type { UserProfile } from '@/types'
import { useUserStore } from '@/store/userStore'

const extractMessage = (error: unknown): string => {
  if (typeof error === 'string') return error
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error && 'message' in error) {
    return String((error as Record<string, unknown>).message)
  }
  return '未知错误'
}

export const useAuth = () => {
  const userStore = useUserStore()
  const loading = ref(false)
  const error = ref<string | null>(null)

  const setProfile = (profile: UserProfile | null) => {
    userStore.setProfile(profile)
  }

  const refreshUser = async (): Promise<UserProfile> => {
    loading.value = true
    error.value = null
    try {
      const profile = await fetchCurrentUser()
      setProfile(profile)
      return profile
    } catch (err) {
      setProfile(null)
      error.value = extractMessage(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  const loginWithTicket = async (ticket: string): Promise<UserProfile> => {
    loading.value = true
    error.value = null
    try {
      await consumeTicket({ ticket })
      return await refreshUser()
    } catch (err) {
      error.value = extractMessage(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  const logout = () => {
    setProfile(null)
  }

  return {
    user: computed(() => userStore.profile),
    isAuthenticated: computed(() => userStore.isAuthenticated),
    loading,
    error,
    loginWithTicket,
    refreshUser,
    logout,
  }
}
