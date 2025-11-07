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

const PROFILE_ERROR_MESSAGE = '未获取到有效的用户信息'

const applyRedeemResult = (store: ReturnType<typeof useUserStore>, result: RedeemOttResponse) => {
  store.setToken(result.access_token, result.expires_in)
  const profile = result.user ? store.setProfile(result.user) : store.setProfile(null)
  return profile
}

const hasUsableProfile = (profile: UserProfile | null | undefined): profile is UserProfile => {
  if (!profile) return false
  return typeof profile.name === 'string' && profile.name.trim().length > 0
}

export const useAuth = () => {
  const userStore = useUserStore()
  const loading = ref(false)
  const error = ref<string | null>(null)
  const autoLoading = ref(false)
  const autoError = ref<string | null>(null)

  const redeemTicket = async (ott: string): Promise<UserProfile> => {
    const result = await redeemOtt({ ott })
    const profile = applyRedeemResult(userStore, result)
    if (!hasUsableProfile(profile)) {
      throw new Error(PROFILE_ERROR_MESSAGE)
    }
    return profile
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

  const hasCachedUserName = () => {
    const profile = userStore.profile
    return hasUsableProfile(profile)
  }

  const autoLoginWithCookie = async (options: { force?: boolean } = {}): Promise<UserProfile> => {
    if (!options.force && userStore.hasValidToken && hasCachedUserName()) {
      return userStore.profile as UserProfile
    }
    if (autoLoading.value) {
      if (userStore.profile && hasCachedUserName()) {
        return userStore.profile
      }
      throw new Error('正在登录，请稍候')
    }
    autoLoading.value = true
    autoError.value = null
    try {
      let attempts = 0
      let lastError: unknown = null
      while (attempts < 2) {
        attempts += 1
        const issued = await issueOtt()
        if (!issued?.ott) {
          throw new Error('未获取到 OTT，无法完成登录')
        }
        try {
          const profile = await redeemTicket(issued.ott)
          return profile
        } catch (redeemError) {
          lastError = redeemError
          if (attempts >= 2) {
            throw redeemError
          }
        }
      }
      throw lastError instanceof Error ? lastError : new Error(PROFILE_ERROR_MESSAGE)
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
