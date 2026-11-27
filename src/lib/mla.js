// MLA 9 引用全部由 citation-js + CSL 样式确定性渲染，模型不参与生成引用字符串。
import { Cite, plugins } from '@citation-js/core'
import '@citation-js/plugin-csl'
import mlaXml from '../assets/modern-language-association.csl?raw'

const TEMPLATE = 'citetrace-mla9'
let registered = false

function ensureTemplate() {
  if (registered) return
  plugins.config.get('@csl').templates.add(TEMPLATE, mlaXml)
  registered = true
}

function dateParts(iso) {
  if (!iso) return undefined
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return undefined
  return { 'date-parts': [[Number(m[1]), Number(m[2]), Number(m[3])]] }
}

export function toCsl(source) {
  const item = {
    id: source.id,
    type: 'webpage',
    title: source.title,
    'container-title': source.container || source.domain,
    URL: source.url,
    ...(dateParts(source.publish_date) ? { issued: dateParts(source.publish_date) } : {}),
    ...(dateParts(source.accessed_date) ? { accessed: dateParts(source.accessed_date) } : {})
  }
  if (source.author) item.author = [{ literal: source.author }]
  // 站名与出版方相同时不重复写 publisher（MLA 允许网站省略 publisher）
  if (source.publisher && source.publisher !== source.container) item.publisher = source.publisher
  return item
}

/** 返回排序后的 Works Cited：{ entries: [{id, html}], html, text } */
export function formatWorksCited(sources) {
  ensureTemplate()
  if (!sources.length) return { entries: [], html: '', text: '' }
  const ordered = [...sources].sort((a, b) => a.id.localeCompare(b.id))
  const cite = new Cite(ordered.map(toCsl))
  const html = cite.format('bibliography', { template: TEMPLATE, lang: 'en-US', format: 'html' })
  const ids = [...html.matchAll(/data-csl-entry-id="([^"]+)"/g)].map((m) => m[1])
  const entries = ids.map((id) => {
    const one = new Cite([toCsl(ordered.find((s) => s.id === id))])
    return {
      id,
      html: one.format('bibliography', { template: TEMPLATE, lang: 'en-US', format: 'html' }),
      text: one.format('bibliography', { template: TEMPLATE, lang: 'en-US', format: 'text' }).trim()
    }
  })
  return { entries, html, text: entries.map((e) => e.text).join('\n\n') }
}

/** 行内引用，例如 (Mallos) 或 ("A Guide to Plastic in the Ocean") */
export function inlineCitation(source) {
  ensureTemplate()
  const one = new Cite([toCsl(source)])
  const raw = one.format('citation', { template: TEMPLATE, lang: 'en-US' }).trim()
  if (source.author) return raw
  // MLA 允许无作者时用短标题：这里取标题前 3 个实词
  const inner = raw.replace(/^\(|$\)/g, '')
  const words = inner.replace(/[“”\"']/g, '').split(/\s+/).filter(Boolean)
  if (words.length <= 3) return raw
  return `(“${words.slice(0, 3).join(' ')}…”)`
}

/** 纯文本悬挂缩进：续行缩进 3 个空格，按 78 字符换行 */
export function hangingIndent(text, width = 78) {
  const words = text.split(/\s+/)
  const lines = []
  let line = ''
  for (const w of words) {
    if (!line) line = w
    else if ((line + ' ' + w).length <= width) line += ' ' + w
    else {
      lines.push(line)
      line = w
    }
  }
  if (line) lines.push(line)
  return lines.map((l, i) => (i === 0 ? l : '   ' + l)).join('\n')
}

/** HTML 只允许 <i> 这类斜体标记，避免 citation-js 输出被当成富文本注入 */
export function sanitizeCiteHtml(html) {
  const inner = html
    .replace(/^<div class="csl-bib-body">/, '')
    .replace(/<\/div>$/, '')
    .replace(/<div[^>]*class="csl-entry"[^>]*>/g, '')
    .replace(/<\/div>/g, '')
  return inner.replace(/<(?!\/?i>)[^>]+>/g, '')
}
