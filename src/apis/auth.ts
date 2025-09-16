import type { AxiosResponse } from 'axios'

import type { UserProfile } from '@/types'
import { http } from '@/utils/http'

export interface ConsumeTicketPayload {
  ticket: string
}

export const consumeTicket = async (payload: ConsumeTicketPayload): Promise<void> => {
  await http.post('/auth/consume', payload)
}

export const fetchCurrentUser = async (): Promise<UserProfile> => {
  const response: AxiosResponse<UserProfile> = await http.get('/auth/me')
  return response.data
}
