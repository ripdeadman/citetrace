// 数据来源二选一：
// 1) 配了 VITE_API_BASE（Worker 地址）→ 走真实检索（Ark web_search + 抓正文）
// 2) 没配 → 走本地离线语料演示（只为验证渲染与校验，不代表真实检索能力）
import { runLocalResearch } from './pipeline.js'

const BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '')

export const hasLiveBackend = Boolean(BASE)

export async function research({ topic, includeZh, onStage }) {
  if (!BASE) return runLocalResearch({ topic, includeZh, onStage })

  onStage?.({ stage: 'searching', label: '检索候选来源（Worker → Ark web_search）' })
  const timers = [
    setTimeout(() => onStage?.({ stage: 'reading', label: '抓正文、切句、按相关度取块' }), 1200),
    setTimeout(() => onStage?.({ stage: 'generating', label: '生成要点并标注句子锚点' }), 3000)
  ]

  try {
    const res = await fetch(`${BASE}/api/research`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic, includeZh })
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || data.error) {
      throw new Error(data.message || `Worker 返回 ${res.status}`)
    }
    onStage?.({ stage: 'done', label: '完成' })
    return data
  } finally {
    timers.forEach(clearTimeout)
  }
}
