// 第 6 节四条硬规则：后端校验，不靠模型自觉。
export const MAX_WORDS_PER_SENTENCE = 25

export function validateSection(section, evidenceSources) {
  const byId = new Map(evidenceSources.map((s) => [s.id, s]))
  const warnings = []
  const sentences = (section?.sentences || []).map((raw, i) => {
    let source_id = raw?.source_id ?? null
    let sent_idx = raw?.sent_idx ?? null

    // 规则 4：无来源必须是 null，空字符串不算
    if (source_id === '' || source_id === undefined) source_id = null
    if (source_id === null) return { text: (raw?.text || '').trim(), source_id: null, sent_idx: null }

    // 规则 1：source_id 必须在本次证据库
    const source = byId.get(source_id)
    if (!source) {
      warnings.push(`第 ${i + 1} 句的 source_id=${source_id} 不在证据库，已降级为无来源`)
      return { text: (raw?.text || '').trim(), source_id: null, sent_idx: null }
    }

    // 规则 2：sent_idx 必须是合法下标
    const idx = Number(sent_idx)
    if (!Number.isInteger(idx) || idx < 0 || idx >= source.sentences.length) {
      warnings.push(`第 ${i + 1} 句的 sent_idx=${sent_idx} 越界，已降级为无来源`)
      return { text: (raw?.text || '').trim(), source_id: null, sent_idx: null }
    }

    // 规则 3：hover 展示的逐字原文由服务端按 sent_idx 取（text 保留模型生成句，quote 不交给模型复述）
    const wordCount = (raw?.text || '').trim().split(/\s+/).filter(Boolean).length
    if (wordCount > MAX_WORDS_PER_SENTENCE) {
      warnings.push(`第 ${i + 1} 句 ${wordCount} 词，超过 25 词上限`)
    }
    const text = (raw?.text || '').trim() || source.sentences[idx]
    return { text, source_id, sent_idx: idx }
  })

  if (sentences.length > 6) warnings.push('一段超过 6 句，建议拆分')

  return { section: { ...section, sentences }, warnings }
}
