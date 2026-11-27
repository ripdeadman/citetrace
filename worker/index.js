// Cloudflare Worker：代理层。藏 Key / 拼 Prompt / 限流 / 抓正文 / 缓存。
// 部署：npx wrangler deploy（先把 KV 命名空间 id 填进 wrangler.toml）
import { arkChat, webSearchTools, parseJsonLoose } from './ark.js'
import { SYSTEM, searchPrompt, generatePrompt } from './prompts.js'
import { extractMeta, splitSentences, rankSentences, stripTags } from './extract.js'
import { validateSection } from '../src/lib/validate.js'
import { trustForDomain, isZhDomainAllowed } from '../src/data/domains.js'

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, OPTIONS',
  'access-control-allow-headers': 'content-type, x-invite-code',
  'content-type': 'application/json; charset=utf-8'
}

const MAX_TOPIC = 120
const FREE_LIMIT = 3
const INVITE_LIMIT = 10
const DAY_BUDGET_DEFAULT = 30
const DAY_TTL = 60 * 60 * 24

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS })

    if (url.pathname === '/api/health') {
      return json({ ok: true, cached: Boolean(env.CACHES), key: Boolean(env.ARK_API_KEY) })
    }
    if (url.pathname !== '/api/research' || request.method !== 'POST') {
      return json({ error: 'not_found' }, 404)
    }

    try {
      const body = await request.json().catch(() => ({}))
      const topic = String(body.topic || '').trim()
      const includeZh = Boolean(body.includeZh)
      if (!topic) return json({ error: 'topic_required', message: '请先输入 topic' }, 400)
      if (topic.length > MAX_TOPIC) return json({ error: 'topic_too_long', message: `topic 不超过 ${MAX_TOPIC} 字符` }, 400)

      const key = await hashKey(`${topic.toLowerCase()}|${includeZh}`)
      const cacheKey = `cache:research:${key}`
      if (env.CACHES) {
        const hit = await env.CACHES.get(cacheKey, 'json')
        // 第 7 节 E15：缓存命中不计用户次数
        if (hit) return json({ ...hit, cached: true })
      }

      const ip = request.headers.get('cf-connecting-ip') || 'unknown'
      const gate = await checkQuota(request, env, ip)
      if (!gate.ok) return json({ error: gate.error, message: gate.message }, gate.status)

      const result = await research(env, topic, includeZh)
      if (env.CACHES) await env.CACHES.put(cacheKey, JSON.stringify(result), { expirationTtl: 60 * 60 * 24 * 7 })
      await consumeQuota(env, ip)
      return json({ ...result, cached: false })
    } catch (err) {
      return json({ error: 'research_failed', message: String(err && err.message ? err.message : err) }, 500)
    }
  }
}

async function research(env, topic, includeZh) {
  const tools = webSearchTools(env)
  const searchText = await arkChat(env, {
    model: requireModel(env, 'ARK_SEARCH_MODEL'),
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: searchPrompt(topic, { includeZh }) }
    ],
    tools,
    max_tokens: 700
  })

  const parsed = parseJsonLoose(searchText)
  let candidates = (parsed?.sources || []).filter((s) => s && /^https?:/.test(s.url || ''))
  candidates = dedupeByDomain(candidates).slice(0, 6)
  if (!candidates.length) throw new Error('web_search 没有返回可用 URL，请检查 ARK_TOOLS_JSON 是否与当前控制台一致')

  const sources = []
  for (const [i, c] of candidates.entries()) {
    const id = `s${i + 1}`
    const domain = safeDomain(c.url)

    let meta = { title: c.title || c.url, author: null, publish_date: isoOrNull(c.publish_date), lang: 'en' }
    let sentences = splitSentences(c.snippet || '')

    try {
      const page = await fetchPage(env, c.url)
      if (page.html) {
        const carved = extractMeta(page.html, c.url)
        meta = { ...carved, publish_date: carved.publish_date || meta.publish_date }
        const body = stripTags(page.html)
        const bodySentences = splitSentences(body)
        if (bodySentences.length > sentences.length) sentences = bodySentences
      }
    } catch (e) {
      // 抓不到正文就用搜索结果摘要兜底（第 5 节三段式的第 3 步）
    }

    // F13：中文来源默认关闭；开启后也只放行白名单域名
    const isZh = meta.lang === 'zh'
    if (isZh && (!includeZh || !isZhDomainAllowed(domain))) continue

    const chunks = rankSentences(sentences, topic, { maxChunks: 3, maxTokens: 400 })
    const picked = chunks.flatMap((ch) => ch.sentences).slice(0, 12)
    if (!picked.length) continue

    sources.push({
      id,
      url: c.url,
      domain,
      title: meta.title || c.title,
      author: meta.author,
      publish_date: meta.publish_date,
      accessed_date: new Date().toISOString().slice(0, 10),
      lang: meta.lang === 'zh' ? 'zh' : 'en',
      trust: trustForDomain(domain),
      sentences: picked.map((p) => p.text)
    })
  }

  if (!sources.length) throw new Error('候选来源都抓不到可用正文，稍后重试')

  const genText = await arkChat(env, {
    model: requireModel(env, 'ARK_GEN_MODEL'),
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: generatePrompt(topic, sources) }
    ],
    max_tokens: 900,
    temperature: 0.3
  })

  const generated = parseJsonLoose(genText)
  const raw = generated && generated.sentences ? generated : fallbackSection(sources)
  const { section, warnings } = validateSection(
    { section_type: raw.section_type || 'bullet', topic_sentence_index: Number(raw.topic_sentence_index) || 0, sentences: raw.sentences || [] },
    sources
  )

  return {
    topic,
    mode: 'live',
    evidenceSources: sources,
    section,
    usedSourceIds: [...new Set(section.sentences.map((s) => s.source_id).filter(Boolean))],
    warnings,
    searchedAt: new Date().toISOString()
  }
}

function requireModel(env, key) {
  if (!env[key]) throw new Error(`${key} 未配置：把它设成方舟控制台「在线推理」里的模型 ID 或 endpoint ID`)
  return env[key]
}

function fallbackSection(sources) {
  return {
    section_type: 'bullet',
    topic_sentence_index: 0,
    sentences: sources.slice(0, 4).map((s) => ({ text: s.sentences[0], source_id: s.id, sent_idx: 0 }))
  }
}

async function fetchPage(env, url) {
  const key = `cache:body:${await hashKey(url)}`
  if (env.CACHES) {
    const hit = await env.CACHES.get(key)
    if (hit) return { html: hit }
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    // Google 系来源会弹验证码或 403：失败就跳过，最多重试 2 次（第 5 节）
    let lastErr
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { 'user-agent': 'CiteTraceBot/0.1 (+research citation preview; contact: site owner)', accept: 'text/html' },
          redirect: 'follow'
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const html = (await res.text()).slice(0, 600_000)
        if (env.CACHES) await env.CACHES.put(key, html, { expirationTtl: 60 * 60 * 24 * 30 })
        return { html }
      } catch (e) {
        lastErr = e
        if (attempt === 0) await new Promise((r) => setTimeout(r, 400))
      }
    }
    throw lastErr
  } finally {
    clearTimeout(timer)
  }
}

function dedupeByDomain(list) {
  const seen = new Set()
  const out = []
  for (const item of list) {
    const d = safeDomain(item.url)
    if (!d || seen.has(d)) continue
    seen.add(d)
    out.push(item)
  }
  return out
}

function safeDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function isoOrNull(v) {
  const m = /(\d{4}-\d{2}-\d{2})/.exec(String(v || ''))
  return m ? m[1] : null
}

async function hashKey(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32)
}

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

async function checkQuota(request, env, ip) {
  if (env.DEV_BYPASS === 'true' || !env.CACHES) return { ok: true }
  const day = todayKey()
  const budget = Number(env.DAILY_BUDGET || DAY_BUDGET_DEFAULT)
  const used = Number((await env.CACHES.get(`budget:${day}`)) || 0)
  if (used >= budget) {
    return { ok: false, status: 503, error: 'budget_exhausted', message: '今日额度已满，明天再来' }
  }

  const code = request.headers.get('x-invite-code') || ''
  const invite = (env.INVITE_CODES || '').split(',').map((s) => s.trim()).filter(Boolean).includes(code)
  const limit = invite ? INVITE_LIMIT : FREE_LIMIT
  const count = Number((await env.CACHES.get(`rl:${ip}:${day}`)) || 0)
  if (count >= limit) {
    return {
      ok: false,
      status: 429,
      error: 'rate_limited',
      message: invite ? `今日 ${INVITE_LIMIT} 次已用完，明天再来` : `免费额度 ${FREE_LIMIT} 次/天已用完，明天再来`
    }
  }

  const lock = await env.CACHES.get(`lock:${ip}`)
  if (lock) {
    return { ok: false, status: 429, error: 'in_flight', message: '上一次查询还在进行，请等 60 秒' }
  }
  await env.CACHES.put(`lock:${ip}`, '1', { expirationTtl: 60 })
  return { ok: true }
}

async function consumeQuota(env, ip) {
  if (env.DEV_BYPASS === 'true' || !env.CACHES) return
  const day = todayKey()
  const key = `rl:${ip}:${day}`
  const next = Number((await env.CACHES.get(key)) || 0) + 1
  await env.CACHES.put(key, String(next), { expirationTtl: DAY_TTL })
  const bkey = `budget:${day}`
  const bnext = Number((await env.CACHES.get(bkey)) || 0) + 1
  await env.CACHES.put(bkey, String(bnext), { expirationTtl: DAY_TTL })
  await env.CACHES.delete(`lock:${ip}`)
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: CORS })
}
