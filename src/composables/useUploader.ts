import { computed, reactive, ref, watch } from 'vue'

import { sha256 as createSha256 } from 'js-sha256'

import { fetchUploadStatus, initUpload, mergeUpload, uploadChunk } from '@/apis/upload'
import type { Attachment } from '@/types'
import { formatFileSize, validateFile, type FileValidationOptions } from '@/utils/file'

export type UploadStatus = 'pending' | 'uploading' | 'success' | 'error'

export interface UploadTask {
  id: string
  file: File
  status: UploadStatus
  progress: number
  fileId?: string
  attachment?: Attachment
  error?: string
}

export interface UseUploaderOptions {
  chunkSize?: number
  concurrency?: number
  maxRetries?: number
  validation?: FileValidationOptions
  retryDelayMs?: number
}

const DEFAULT_CHUNK_SIZE = 5 * 1024 * 1024
const DEFAULT_RETRY_DELAY = 800

const generateId = () => `${Date.now().toString(36)}-${Math.random().toString(16).slice(2)}`

const computeSha256Hex = async (blob: Blob): Promise<string> => {
  const buffer = await blob.arrayBuffer()
  const subtle = globalThis.crypto?.subtle

  if (subtle) {
    const digest = await subtle.digest('SHA-256', buffer)
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
  }

  const hash = createSha256.create()
  hash.update(new Uint8Array(buffer))
  return hash.hex()
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const UPLOAD_CANCELLED_MESSAGE = '上传任务已取消'

export const useUploader = (options: UseUploaderOptions = {}) => {
  const tasks = ref<UploadTask[]>([])
  const activeCount = ref(0)

  const chunkSize = options.chunkSize ?? DEFAULT_CHUNK_SIZE
  const concurrency = Math.max(1, options.concurrency ?? 3)
  const maxRetries = Math.max(0, options.maxRetries ?? 2)
  const retryDelay = options.retryDelayMs ?? DEFAULT_RETRY_DELAY

  const isUploading = computed(() => activeCount.value > 0)

  const getTask = (id: string) => tasks.value.find((task) => task.id === id)

  const enqueueTask = (file: File, preset?: Partial<UploadTask>) => {
    const task: UploadTask = reactive({
      id: generateId(),
      file,
      status: preset?.status ?? 'pending',
      progress: preset?.progress ?? 0,
      fileId: preset?.fileId,
      attachment: preset?.attachment,
      error: preset?.error,
    })
    tasks.value = [...tasks.value, task]
    return task
  }

  const removeTask = (id: string) => {
    const target = getTask(id)
    if (!target) return
    if (target.status === 'uploading') return
    tasks.value = tasks.value.filter((task) => task.id !== id)
  }

  const clear = () => {
    if (isUploading.value) return
    tasks.value = []
  }

  const processTask = async (task: UploadTask) => {
    activeCount.value += 1
    task.status = 'uploading'
    task.progress = 0

    try {
      const totalHash = await computeSha256Hex(task.file)

      const initResponse = await initUpload({
        file_name: task.file.name,
        total_size: task.file.size,
        chunk_size: chunkSize,
        hash: totalHash,
      })

      const uploadId = initResponse.upload_task_id
      const totalParts = Math.max(
        1,
        initResponse.total_chunks || Math.ceil(task.file.size / chunkSize),
      )

      for (let index = 1; index <= totalParts; index += 1) {
        const start = (index - 1) * chunkSize
        const end = Math.min(start + chunkSize, task.file.size)
        const chunk = task.file.slice(start, end)
        const chunkHash = await computeSha256Hex(chunk)

        let attempt = 0
        let uploaded = false
        while (!uploaded && attempt <= maxRetries) {
          try {
            await uploadChunk({
              upload_task_id: uploadId,
              chunk_index: index,
              chunk_hash: chunkHash,
              chunk_file: chunk,
            })
            uploaded = true
          } catch (error) {
            attempt += 1
            if (attempt > maxRetries) {
              throw error
            }
            await sleep(retryDelay * attempt)
          }
        }

        task.progress = Math.round((index / totalParts) * 100)

        try {
          const status = await fetchUploadStatus({ upload_task_id: uploadId })
          if (status?.total_chunks && Array.isArray(status.chunk_list)) {
            const validChunks = status.chunk_list.filter((chunk) => chunk.is_valid).length
            const serverProgress = Math.round((validChunks / status.total_chunks) * 100)
            task.progress = Math.max(task.progress, serverProgress)
          }
        } catch (statusError) {
          console.warn('[uploader] failed to fetch upload status', statusError)
        }
      }

      const merged = await mergeUpload({
        upload_task_id: uploadId,
      })

      task.fileId = merged.id
      task.attachment = {
        file_id: merged.id,
        filename: merged.file_name ?? task.file.name,
        mime: task.file.type,
        size: merged.size ?? task.file.size,
      }
      task.status = 'success'
      task.progress = 100
    } catch (error) {
      console.error('[uploader] upload failed', error)
      task.status = 'error'
      task.error =
        error instanceof Error
          ? error.message
          : `上传失败（${formatFileSize(task.file.size)}）`
    } finally {
      activeCount.value -= 1
      startQueue()
    }
  }

  const startQueue = () => {
    if (activeCount.value >= concurrency) return
    const next = tasks.value.find((task) => task.status === 'pending')
    if (!next) return
    void processTask(next)
    if (activeCount.value < concurrency) {
      startQueue()
    }
  }

  const addFiles = (files: Iterable<File> | FileList) => {
    const added: UploadTask[] = []
    const collection = Array.from(files as Iterable<File>)
    collection.forEach((file) => {
      const validation = validateFile(file, options.validation)
      if (!validation.ok) {
        const task = enqueueTask(file, {
          status: 'error',
          error: validation.reason,
        })
        added.push(task)
        return
      }
      const task = enqueueTask(file)
      added.push(task)
    })

    startQueue()
    return added
  }

  const waitForTask = (id: string): Promise<Attachment> => {
    return new Promise((resolve, reject) => {
      const stop = watch(
        () => getTask(id),
        (task) => {
          if (!task) {
            stop()
            reject(new Error(UPLOAD_CANCELLED_MESSAGE))
            return
          }
          if (task.status === 'success' && task.attachment) {
            stop()
            resolve(task.attachment)
          } else if (task.status === 'error') {
            stop()
            reject(new Error(task.error ?? '上传失败'))
          }
        },
        { immediate: true },
      )
    })
  }

  const uploadFile = async (file: File): Promise<Attachment> => {
    const [task] = addFiles([file])
    if (!task) {
      throw new Error('无法创建上传任务')
    }
    return waitForTask(task.id)
  }

  const updateTaskProgress = (taskId: string, progress: number) => {
    const task = getTask(taskId)
    if (!task) return
    task.progress = progress
  }

  return {
    tasks,
    isUploading,
    addFiles,
    removeTask,
    clear,
    uploadFile,
    waitForTask,
    updateTaskProgress,
  }
}
