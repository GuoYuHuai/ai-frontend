const ensureLeadingSlash = (value: string) => (value.startsWith('/') ? value : `/${value}`)
const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '')

const isAbsolute = (value: string) => /^(?:[a-z][a-z\d+\-.]*:)?\/\//i.test(value)

export const joinUrl = (base: string, path: string): string => {
  const safePath = path ? ensureLeadingSlash(path) : ''
  if (!base) {
    return safePath || '/'
  }
  const trimmedBase = trimTrailingSlash(base)
  if (isAbsolute(trimmedBase)) {
    return `${trimmedBase}${safePath}`
  }
  const normalizedBase = ensureLeadingSlash(trimmedBase)
  return `${normalizedBase}${safePath}`
}
