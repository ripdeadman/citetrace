// 网页正文与元数据抽取：零 token + 确定性（第 7 节 D11）
// 不追求完美正文抽取，只求把「和 topic 最相关的句子」喂给模型。

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

export function decodeEntities(s = '') {
  return s
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&([a-z]+);/gi, (m, k) => ENTITIES[k.toLowerCase()] ?? m)
}

export function stripTags(html = '') {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
      .replace(/<header[\s\S]*?<\/header>/gi, ' ')
      .replace(/<\/(p|div|li|h[1-6]|br)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function extractMeta(html = '', url) {
  const pick = (re) => {
    const m = re.exec(html)
    return m ? decodeEntities(m[1]).trim() : null
  }
  const title =
    pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    pick(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i) ||
    pick(/<title[^>]*>([\s\S]*?)<\/title>/i)

  const author =
    pick(/<meta[^>]+name=["']author["'][^>]+content=["']([^"']+)["']/i) ||
    pick(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']author["']/i)

  const dateRaw =
    pick(/<meta[^>]+property=["']article:published_time["'][^>]+content=["']([^"']+)["']/i) ||
    pick(/"datePublished"\s*:\s*"([^"]+)"/i) ||
    pick(/<meta[^>]+name=["'](?:pubdate|publishdate|date)["'][^>]+content=["']([^"']+)["']/i)

  const iso = dateRaw ? /(\d{4}-\d{2}-\d{2})/.exec(dateRaw)?.[1] : null
  let lang = null
  const lm = /<html[^>]+lang=["']([a-zA-Z-]+)["']/i.exec(html)
  if (lm) lang = lm[1].toLowerCase().startsWith('zh') ? 'zh' : 'en'
  else if (title && /[\u4e00-\u9fa5]/.test(title)) lang = 'zh'

  return {
    title: title || url,
    author: author || null,
    publish_date: iso,
    lang: lang || 'en'
  }
}

/** 句切分：英文按 .!? 后接空格/大写，中文按 。！？ */
export function splitSentences(text = '') {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized) return []
  const parts = normalized
    .split(/(?<=[.!?。！？])\s+(?=[A-Z0-9"'“(\u4e00-\u9fa5])|(?<=[。！？])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25)
  return parts.slice(0, 80)
}

export function estimateTokens(text = '') {
  const cjk = (text.match(/[\u4e00-\u9fa5]/g) || []).length
  return Math.ceil(cjk / 1.6 + (text.length - cjk) / 4)
}

const STOP = new Set('the a an of and or in on at to for from by with is are was were be been this that these those it its their as not no than then also such can could may might'.split(' '))

export function topicTerms(topic = '') {
  return new Set(
    topic
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
  )
}

/** 句子打分 → 取最相关的若干块，每块 ≤400 token（第 7 节 A1/A2） */
export function rankSentences(sentences, topic, { maxChunks = 3, maxTokens = 400 } = {}) {
  const terms = topicTerms(topic)
  const scored = sentences.map((text, idx) => {
    const lower = text.toLowerCase()
    let hits = 0
    for (const t of terms) if (lower.includes(t)) hits += 1
    return { idx, text, score: hits / Math.sqrt(Math.max(8, text.split(' ').length)) }
  })
  const top = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score)

  const chunks = []
  const used = new Set()
  for (const item of top) {
    if (chunks.length >= maxChunks) break
    if (used.has(item.idx)) continue
    const chunk = { sentences: [], tokens: 0 }
    for (let i = item.idx; i < sentences.length && chunk.tokens < maxTokens; i++) {
      if (used.has(i)) continue
      const t = estimateTokens(sentences[i])
      if (chunk.tokens + t > maxTokens) break
      chunk.sentences.push({ idx: i, text: sentences[i] })
      chunk.tokens += t
      used.add(i)
    }
    if (chunk.sentences.length) chunks.push(chunk)
  }
  return chunks
}
