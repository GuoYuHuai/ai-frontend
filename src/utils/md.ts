import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js'
import DOMPurify from 'dompurify'

const baseMarkdown = new MarkdownIt()
const escapeHtml = baseMarkdown.utils.escapeHtml

const markdown = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  highlight(code: string, lang: string) {
    if (lang && hljs.getLanguage(lang)) {
      try {
        return `<pre class="hljs"><code>${hljs.highlight(code, { language: lang, ignoreIllegals: true }).value}</code></pre>`
      } catch (error) {
        console.warn('[markdown] highlight error', error)
      }
    }
    const escaped = escapeHtml(code)
    return `<pre class="hljs"><code>${escaped}</code></pre>`
  },
})

export const renderMarkdown = (source: string): string => {
  return DOMPurify.sanitize(markdown.render(source))
}

export const renderInlineMarkdown = (source: string): string => {
  return DOMPurify.sanitize(markdown.renderInline(source))
}

export { markdown }
