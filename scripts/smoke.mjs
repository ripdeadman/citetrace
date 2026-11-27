// M0 验收脚本：不开浏览器，直接把「检索 → 锚点 → 校验 → MLA」跑一遍。
// 用法：npm run smoke
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { Cite, plugins } from '@citation-js/core'
import '@citation-js/plugin-csl'
import { localResearch } from '../src/lib/pipeline.js'

const xml = fs.readFileSync(new URL('../src/assets/modern-language-association.csl', import.meta.url), 'utf8')
const template = 'mla-smoke'
plugins.config.get('@csl').templates.add(template, xml)

const TOPIC = 'ocean plastic pollution harms marine life'
const result = localResearch({ topic: TOPIC, includeZh: false })

console.log('='.repeat(60))
console.log(`topic: ${TOPIC}`)
console.log(`候选来源: ${result.evidenceSources.length}`)
console.log(`要点句: ${result.section.sentences.length}`)

const cited = result.section.sentences.filter((s) => s.source_id)
assert.ok(cited.length >= 4, `M0 验收要求 ≥4 条带出处要点，实际 ${cited.length}`)

for (const s of cited) {
  const src = result.evidenceSources.find((x) => x.id === s.source_id)
  assert.ok(src, `source_id ${s.source_id} 不在证据库`)
  assert.equal(s.text, src.sentences[s.sent_idx], ' anchord 原文必须与证据库逐字一致')
  assert.ok(!s.text.includes('undefined'))
}

console.log('\n--- 要点（带行内引用）---')
const used = [...new Set(cited.map((s) => s.source_id))]
const inline = new Map(
  result.evidenceSources.map((s) => [
    s.id,
    new Cite([
      {
        id: s.id,
        type: 'webpage',
        title: s.title,
        'container-title': s.container,
        URL: s.url,
        ...(s.publish_date ? { issued: { 'date-parts': [s.publish_date.split('-').map(Number)] } } : {})
      }
    ])
      .format('citation', { template, lang: 'en-US' })
      .trim()
  ])
)
for (const s of cited) console.log(`• ${s.text} ${inline.get(s.source_id) || ''}`)

console.log('\n--- Works Cited ---')
const cite = new Cite(
  result.evidenceSources
    .filter((s) => used.includes(s.id))
    .map((s) => ({
      id: s.id,
      type: 'webpage',
      title: s.title,
      'container-title': s.container,
      URL: s.url,
      ...(s.publish_date ? { issued: { 'date-parts': [s.publish_date.split('-').map(Number)] } } : {})
    }))
)
console.log(cite.format('bibliography', { template, lang: 'en-US', format: 'text' }))
console.log('='.repeat(60))
console.log('M0 smoke: PASS')
