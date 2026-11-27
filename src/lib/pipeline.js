// M0 本地演示管线：用离线语料模拟「检索 → 排序 → 切句 → 选中证据」。
// 只负责验证渲染与校验链路；正式检索由 Worker 调 Ark web_search 完成。
import { DEMO_SOURCES } from '../data/demoCorpus.js'
import { trustForDomain, isZhDomainAllowed } from '../data/domains.js'
import { validateSection } from './validate.js'

const CANDIDATE_SOURCES = 6
const MAX_SENTENCES = 6
const MAX_PER_SOURCE = 2

const STOPWORDS = new Set(
  'a an the of in on at to for from by with and or as is are was were be been being this that these those it its their there which who whom whose what how why when where has have had do does did not no than then also such can could may might should would will just about into over under between among across per vs versus s t'.split(
    ' '
  )
)

function tokens(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && w.length > 1 && !STOPWORDS.has(w))
    .map((w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w))
}

const CJK = /[\u4e00-\u9fa5]/
function textScore(topicSet, text) {
  if (!topicSet.size) return 0
  const lower = (text || '').toLowerCase()
  let hits = 0
  for (const t of topicSet) if (lower.includes(t)) hits += 1
  const density = hits / Math.sqrt(Math.max(6, lower.split(/\s+/).length))
  return hits * 1 + density
}

const TRUST_WEIGHT = { high: 1.25, medium: 1, low: 0.6 }

export function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

/** 纯函数：给定 topic 与开关，返回证据库 + 要点段落 */
export function localResearch({ topic, includeZh = false }) {
  const topicSet = new Set(tokens(topic))
  const eligible = DEMO_SOURCES.filter((s) => (s.lang === 'zh' ? includeZh && isZhDomainAllowed(s.domain) : true))

  const scored = eligible.map((source) => {
    const sentenceScores = source.sentences.map((text, idx) => ({
      idx,
      text,
      score: textScore(topicSet, text) + textScore(topicSet, source.title) * 0.8
    }))
    const best = [...sentenceScores].sort((a, b) => b.score - a.score).slice(0, MAX_PER_SOURCE)
    const sourceScore = best.reduce((sum, s) => sum + s.score, 0) * (TRUST_WEIGHT[source.trust] || 1)
    return { source, sentenceScores, best, sourceScore }
  })

  const ranked = scored.sort((a, b) => b.sourceScore - a.sourceScore).slice(0, CANDIDATE_SOURCES)

  const evidenceSources = ranked.map(({ source }) => ({
    ...source,
    trust: trustForDomain(source.domain),
    accessed_date: todayISO(),
    sentences: source.sentences
  }))

  const candidates = ranked.flatMap(({ source, sentenceScores }) =>
    sentenceScores
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_PER_SOURCE)
      .map((s) => ({ source_id: source.id, sent_idx: s.idx, score: s.score, text: s.text }))
  )

  const sorted = [...candidates].sort((a, b) => b.score - a.score)
  const picked = []
  const perSource = new Map()
  // 第一轮：每个来源先取 1 句，保证要点来自不同站点
  for (const c of sorted) {
    if (picked.length >= MAX_SENTENCES) break
    if ((perSource.get(c.source_id) || 0) >= 1) continue
    perSource.set(c.source_id, 1)
    picked.push(c)
  }
  // 第二轮：证据不足时允许同一来源补到 2 句
  for (const c of sorted) {
    if (picked.length >= MAX_SENTENCES) break
    if (picked.includes(c)) continue
    const used = perSource.get(c.source_id) || 0
    if (used >= MAX_PER_SOURCE) continue
    perSource.set(c.source_id, used + 1)
    picked.push(c)
  }

  // 至少 4 条要点（M0 验收），不足时补无来源句以免空白
  const fallback = '（该 topic 在演示语料里匹配到的原文较少，接入 Ark 后会自动补足）。'
  const rawSection = {
    section_type: 'bullet',
    topic_sentence_index: 0,
    sentences: picked.map((p) => ({ text: p.text, source_id: p.source_id, sent_idx: p.sent_idx }))
  }
  if (!rawSection.sentences.length) {
    rawSection.sentences.push({ text: fallback, source_id: null, sent_idx: null })
  }

  const { section, warnings } = validateSection(rawSection, evidenceSources)
  return {
    topic,
    mode: 'demo',
    evidenceSources,
    section,
    usedSourceIds: [...new Set(section.sentences.map((s) => s.source_id).filter(Boolean))],
    warnings,
    searchedAt: new Date().toISOString()
  }
}

/** 模拟三阶段进度（跨境往返真实存在，UI 不能一个转圈到底） */
export async function runLocalResearch({ topic, includeZh, onStage }) {
  onStage?.({ stage: 'searching', label: `检索候选来源：${topic}` })
  await sleep(650)
  const result = localResearch({ topic, includeZh })
  onStage?.({ stage: 'reading', label: `阅读 ${result.evidenceSources.length} 个来源，切句并打分` })
  await sleep(900)
  onStage?.({ stage: 'generating', label: '标注句子锚点（source_id + sent_idx）' })
  await sleep(700)
  onStage?.({ stage: 'done', label: '完成' })
  return result
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}
