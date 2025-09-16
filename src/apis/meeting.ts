import type { AxiosResponse } from 'axios'

import { http } from '@/utils/http'

export interface MeetingSummaryPayload {
  file_id?: string
  file?: Blob
  options?: Record<string, unknown>
}

export interface MeetingSummaryResponse {
  task_id: string
  meeting_id: string
}

export const requestMeetingSummary = async (
  payload: MeetingSummaryPayload,
): Promise<MeetingSummaryResponse> => {
  if (payload.file) {
    const form = new FormData()
    form.append('file', payload.file)
    if (payload.options) {
      form.append('options', JSON.stringify(payload.options))
    }
    if (payload.file_id) {
      form.append('file_id', payload.file_id)
    }

    const response: AxiosResponse<MeetingSummaryResponse> = await http.post(
      '/meeting/summary',
      form,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    )
    return response.data
  }

  const response: AxiosResponse<MeetingSummaryResponse> = await http.post('/meeting/summary', {
    file_id: payload.file_id,
    options: payload.options,
  })
  return response.data
}

export const fetchMeetingDetail = async (meetingId: string): Promise<unknown> => {
  const response: AxiosResponse = await http.get(`/meeting/${meetingId}`)
  return response.data
}
