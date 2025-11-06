const DEFAULT_ALLOWED_MIME = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
  'application/vnd.ms-excel.sheet.macroenabled.12',
  'image/jpeg',
  'image/png',
  'audio/mpeg',
  'audio/wav',
  'video/mp4',
]

const DEFAULT_ALLOWED_EXTENSIONS = [
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'jpg',
  'jpeg',
  'png',
  'txt',
  'csv',
  'mp3',
  'wav',
  'mp4',
]

export const MAX_UPLOAD_FILE_SIZE = 50 * 1024 * 1024

export const getFileExtension = (filename: string): string => {
  const idx = filename.lastIndexOf('.')
  if (idx === -1) return ''
  return filename.slice(idx + 1).toLowerCase()
}

export const formatFileSize = (size: number): string => {
  if (!Number.isFinite(size)) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB'] as const
  let index = 0
  let current = size
  while (current >= 1024 && index < units.length - 1) {
    current /= 1024
    index += 1
  }
  return `${current.toFixed(current >= 10 || index === 0 ? 0 : 1)} ${units[index]}`
}

export const isAllowedMime = (mime: string, allowList: string[] = DEFAULT_ALLOWED_MIME): boolean => {
  return allowList.includes(mime)
}

export const isAllowedExtension = (
  extension: string,
  allowList: string[] = DEFAULT_ALLOWED_EXTENSIONS,
): boolean => {
  return allowList.includes(extension.toLowerCase())
}

export interface FileValidationOptions {
  maxSize?: number
  allowedMime?: string[]
  allowedExtensions?: string[]
}

export interface FileValidationResult {
  ok: boolean
  reason?: string
}

export const validateFile = (file: File, options: FileValidationOptions = {}): FileValidationResult => {
  const maxSize = options.maxSize ?? MAX_UPLOAD_FILE_SIZE
  if (file.size > maxSize) {
    return { ok: false, reason: `文件超出限制（最大 ${formatFileSize(maxSize)}）` }
  }

  const mimeAllow = options.allowedMime ?? DEFAULT_ALLOWED_MIME
  const extAllow = options.allowedExtensions ?? DEFAULT_ALLOWED_EXTENSIONS
  const extension = getFileExtension(file.name)

  if (!isAllowedMime(file.type, mimeAllow) && !isAllowedExtension(extension, extAllow)) {
    return { ok: false, reason: '文件类型不支持' }
  }

  return { ok: true }
}
