import { computed, ref } from 'vue'

import { issueOtt, redeemOtt, type RedeemOttResponse } from '@/apis/auth'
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

const applyRedeemResult = (store: ReturnType<typeof useUserStore>, result: RedeemOttResponse) => {
  store.setToken(result.access_token, result.expires_in)
  if (result.user) {
    store.setProfile(result.user)
  }
}

export const useAuth = () => {
  const userStore = useUserStore()
  const loading = ref(false)
  const error = ref<string | null>(null)
  const autoLoading = ref(false)
  const autoError = ref<string | null>(null)

  const redeemTicket = async (ott: string): Promise<UserProfile> => {
    const result = await redeemOtt({ ott })
    applyRedeemResult(userStore, result)
    return result.user
  }

  const loginWithOtt = async (ott: string): Promise<UserProfile> => {
    loading.value = true
    error.value = null
    try {
      return await redeemTicket(ott)
    } catch (err) {
      error.value = extractMessage(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  const autoLoginWithCookie = async (options: { force?: boolean } = {}): Promise<UserProfile | null> => {
    if (!options.force && userStore.hasValidToken && userStore.profile) {
      return userStore.profile
    }
    if (autoLoading.value) {
      return userStore.profile
    }
    autoLoading.value = true
    autoError.value = null
    try {
      const issued = await issueOtt()
      if (!issued?.ott) {
        throw new Error('未获取到 OTT，无法完成登录')
      }
      return await redeemTicket(issued.ott)
    } catch (err) {
      autoError.value = extractMessage(err)
      throw err
    } finally {
      autoLoading.value = false
    }
  }

  const logout = () => {
    userStore.reset()
  }

  return {
    user: computed(() => userStore.profile),
    isAuthenticated: computed(() => userStore.isAuthenticated),
    hasValidToken: computed(() => userStore.hasValidToken),
    loading,
    error,
    autoLoading,
    autoError,
    loginWithOtt,
    autoLoginWithCookie,
    logout,
  }
}
