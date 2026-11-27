import { useEffect, useMemo, useRef, useState } from 'react'
import { research as runResearchApi, hasLiveBackend } from './lib/api.js'
import { formatWorksCited, inlineCitation, hangingIndent, sanitizeCiteHtml } from './lib/mla.js'
import { TRUST_LABEL } from './data/domains.js'

const MAX_TOPIC = 120

const STAGE_TEXT = {
  searching: '检索候选来源',
  reading: '阅读来源、切句打分',
  generating: '标注句子锚点',
  done: '完成'
}

export default function App() {
  const [topic, setTopic] = useState('')
  const [includeZh, setIncludeZh] = useState(false)
  const [loading, setLoading] = useState(false)
  const [stage, setStage] = useState(null)
  const [research, setResearch] = useState(null)
  const [sources, setSources] = useState([])
  const [selected, setSelected] = useState([])
  const [mode, setMode] = useState('bullet')
  const [peel, setPeel] = useState(null)
  const [hover, setHover] = useState(null)
  const [toast, setToast] = useState('')

  const outputRef = useRef(null)

  async function runResearch(e) {
    e?.preventDefault()
    return doResearch(topic)
  }

  async function doResearch(rawTopic) {
    const clean = rawTopic.trim()
    if (!clean) return
    if (clean.length > MAX_TOPIC) {
      setToast(`topic 超过 ${MAX_TOPIC} 字符（成本红线：第 7 节 E12）`)
      return
    }
    setTopic(clean)
    setLoading(true)
    setResearch(null)
    setPeel(null)
    setMode('bullet')
    try {
      const result = await runResearchApi({
        topic: clean,
        includeZh,
        onStage: (s) => setStage(s)
      })
      setResearch(result)
      setSources(result.evidenceSources)
      setSelected(result.section.sentences.map((_, i) => i))
    } catch (err) {
      setToast(err.message || '检索失败，请稍后再试')
    } finally {
      setLoading(false)
      setTimeout(() => setStage(null), 1200)
    }
  }

  const sourceMap = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources])

  const activeSentences = useMemo(() => {
    if (!research) return []
    return research.section.sentences.filter((_, i) => selected.includes(i))
  }, [research, selected])

  const usedIds = useMemo(
    () => [...new Set(activeSentences.map((s) => s.source_id).filter(Boolean))],
    [activeSentences]
  )

  const worksCited = useMemo(() => {
    const used = sources.filter((s) => usedIds.includes(s.id))
    return formatWorksCited(used)
  }, [sources, usedIds])

  const inlineMap = useMemo(() => {
    const m = new Map()
    for (const s of sources) {
      try {
        m.set(s.id, inlineCitation(s))
      } catch {
        m.set(s.id, '')
      }
    }
    return m
  }, [sources])

  function buildPeel() {
    const evidence = activeSentences.filter((s) => s.source_id).slice(0, 2)
    if (!evidence.length) return
    const claim = topic.trim().replace(/[.。!?！？]+$/, '')
    setPeel({
      point: `${claim.charAt(0).toUpperCase()}${claim.slice(1)}.`,
      evidence
    })
    setMode('peel')
  }

  function updateSource(id, field, value) {
    setSources((prev) => prev.map((s) => (s.id === id ? { ...s, [field]: value } : s)))
  }

  const outputText = useMemo(() => {
    if (!research) return ''
    const lines = []
    if (mode === 'bullet') {
      for (const s of activeSentences) {
        const cite = s.source_id ? ` ${inlineMap.get(s.source_id) || ''}` : ''
        lines.push(`• ${s.text}${cite}`)
      }
    } else if (peel) {
      lines.push(peel.point)
      for (const s of peel.evidence) lines.push(`${s.text} ${inlineMap.get(s.source_id) || ''}`)
      lines.push('（Explanation：用自己的话解释这两条证据如何支持论点 —— 待补写）')
      lines.push('（Link：把论点收束回主题句，说明它为什么重要 —— 待补写）')
    }
    lines.push('', 'Works Cited')
    for (const entry of worksCited.entries) lines.push(hangingIndent(entry.text))
    return lines.join('\n')
  }, [research, mode, activeSentences, peel, inlineMap, worksCited])

  async function copyAll() {
    if (!outputText) return
    try {
      await navigator.clipboard.writeText(outputText)
      setToast('已复制纯文本（带悬挂缩进）')
    } catch {
      setToast('浏览器拒绝了剪贴板权限，请用「下载 .txt」')
    }
  }

  function downloadTxt() {
    if (!outputText) return
    const blob = new Blob([outputText], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `citetrace-${topic.slice(0, 24).replace(/\s+/g, '-') || 'research'}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  // 链接里带 ?topic=xxx 时自动跑一次，方便分享和截图验收
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const preset = params.get('topic')
    const zh = params.get('zh')
    if (preset) {
      if (zh === '1') setIncludeZh(true)
      doResearch(preset)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(t)
  }, [toast])

  const missingCount = sources.filter(
    (s) => usedIds.includes(s.id) && (!s.author || !s.publish_date)
  ).length

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <h1>CiteTrace</h1>
          <p className="sub">输入 topic → 证据卡片 → 勾选要点 → 段落草稿 → MLA 9 Works Cited</p>
        </div>
        <span className="badge-demo">
          {hasLiveBackend ? '实时模式：Worker + Ark 检索' : 'M0 本地演示：证据来自离线语料，未调用模型'}
        </span>
      </header>

      <form className="searchbar" onSubmit={runResearch}>
        <input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          maxLength={MAX_TOPIC + 20}
          placeholder="例如：ocean plastic pollution harms marine life"
          aria-label="topic"
        />
        <button type="submit" disabled={loading || !topic.trim()}>
          {loading ? '检索中…' : '检索'}
        </button>
        <label className="switch" title="默认关闭：中文大众站点在学术用途上可靠性差">
          <input type="checkbox" checked={includeZh} onChange={(e) => setIncludeZh(e.target.checked)} />
          <span>中文来源{includeZh ? '（质量参差，请自行核验）' : '（默认关闭）'}</span>
        </label>
        <span className="counter">{topic.trim().length}/{MAX_TOPIC}</span>
      </form>

      {stage && (
        <div className="stages">
          {['searching', 'reading', 'generating'].map((key) => {
            const order = ['searching', 'reading', 'generating']
            const now = order.indexOf(stage.stage === 'done' ? 'generating' : stage.stage)
            const idx = order.indexOf(key)
            const state = idx < now ? 'done' : idx === now ? 'active' : 'idle'
            return (
              <div key={key} className={`stage ${state}`}>
                <span className="dot" />
                {STAGE_TEXT[key]}
              </div>
            )
          })}
          <span className="stage-label">{stage.label}</span>
        </div>
      )}

      {research && (
        <main className="grid">
          <section className="col-evidence">
            <div className="col-head">
              <h2>证据卡片</h2>
              <small>
                {sources.length} 个候选来源 · 每源最多取 2 句 · 勾选后进入输出
              </small>
            </div>

            {activeSentences.map((s, i) => {
              const src = sourceMap.get(s.source_id)
              const originalIdx = research.section.sentences.indexOf(s)
              return (
                <article key={i} className={`card ${selected.includes(originalIdx) ? 'on' : ''}`}>
                  <label className="card-check">
                    <input
                      type="checkbox"
                      checked={selected.includes(originalIdx)}
                      onChange={(e) =>
                        setSelected((prev) =>
                          e.target.checked ? [...prev, originalIdx] : prev.filter((x) => x !== originalIdx)
                        )
                      }
                    />
                    <span className="quote">“{s.text}”</span>
                  </label>
                  <div className="card-meta">
                    {src ? (
                      <>
                        <span className={`trust ${src.trust}`}>{TRUST_LABEL[src.trust]}</span>
                        <span className="site">{src.domain}</span>
                        <span className="date">{src.publish_date || '无日期'}</span>
                        {src.lang === 'zh' && <span className="tag-zh">中文</span>}
                        <a href={src.url} target="_blank" rel="noreferrer">
                          看原文
                        </a>
                      </>
                    ) : (
                      <span className="no-source">无来源句（不会进入 Works Cited）</span>
                    )}
                  </div>
                </article>
              )
            })}

            {research.warnings.length > 0 && (
              <div className="warnbox">
                <b>校验提示</b>
                <ul>
                  {research.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="col-output" ref={outputRef}>
            <div className="col-head">
              <h2>{mode === 'bullet' ? '要点' : 'PEEL 段落草稿'}</h2>
              <div className="actions">
                <button className="ghost" onClick={buildPeel} disabled={mode === 'peel'}>
                  转成 PEEL
                </button>
                {mode === 'peel' && (
                  <button className="ghost" onClick={() => setMode('bullet')}>
                    回到要点
                  </button>
                )}
                <button className="ghost" onClick={copyAll}>
                  复制
                </button>
                <button className="ghost" onClick={downloadTxt}>
                  下载 .txt
                </button>
              </div>
            </div>

            {mode === 'bullet' && (
              <ul className="bullets">
                {activeSentences.map((s, i) => (
                  <BulletSentence
                    key={i}
                    sentence={s}
                    source={sourceMap.get(s.source_id)}
                    inline={inlineMap.get(s.source_id)}
                    onHover={setHover}
                  />
                ))}
                {!activeSentences.length && <li className="empty">先在上方勾选要点</li>}
              </ul>
            )}

            {mode === 'peel' && peel && (
              <div className="peel">
                <p className="peel-p">
                  <span className="red">{peel.point}</span>
                </p>
                {peel.evidence.map((s, i) => (
                  <p key={i}>
                    <BulletSentence
                      sentence={s}
                      source={sourceMap.get(s.source_id)}
                      inline={inlineMap.get(s.source_id)}
                      onHover={setHover}
                      as="span"
                    />
                  </p>
                ))}
                <p className="placeholder">Explanation：用自己的话解释这两条证据如何支持论点 —— 待你补写（本地演示不生成观点）</p>
                <p className="placeholder">Link：把论点收束回主题句，说明它为什么重要 —— 待你补写</p>
                <p className="hint">红色 = 中心句（topic_sentence_index=0，显式标注，不用正则猜）；蓝色 = 可溯源句，悬停看原文。</p>
              </div>
            )}

            {hover && (
              <div className="tooltip" style={{ top: hover.y + 14, left: Math.min(hover.x + 8, window.innerWidth - 400) }}>
                <b>{hover.sourceTitle}</b>
                <p>“{hover.original}”</p>
                <span className="tip-inline">{hover.inline}</span>
                <a href={hover.url} target="_blank" rel="noreferrer">
                  {hover.url}
                </a>
              </div>
            )}

            <div className="cite-preview">
              <div className="col-head">
                <h3>引用预览窗</h3>
                <small className={missingCount ? 'warn' : ''}>
                  {missingCount ? `${missingCount} 条来源缺作者或日期（黄色可手改）` : '字段齐全'}
                </small>
              </div>
              {sources
                .filter((s) => usedIds.includes(s.id))
                .map((s) => (
                  <div key={s.id} className="cite-row">
                    <div className="cite-fields">
                      <label className={!s.author ? 'missing' : ''}>
                        作者
                        <input value={s.author || ''} onChange={(e) => updateSource(s.id, 'author', e.target.value)} placeholder="缺失，可手填" />
                      </label>
                      <label>
                        标题
                        <input value={s.title} onChange={(e) => updateSource(s.id, 'title', e.target.value)} />
                      </label>
                      <label className={!s.publish_date ? 'missing' : ''}>
                        日期
                        <input value={s.publish_date || ''} onChange={(e) => updateSource(s.id, 'publish_date', e.target.value)} placeholder="YYYY-MM-DD" />
                      </label>
                    </div>
                    <div className="cite-render" dangerouslySetInnerHTML={{ __html: sanitizeCiteHtml(worksCited.entries.find((e) => e.id === s.id)?.html || '') }} />
                  </div>
                ))}
              {!usedIds.length && <p className="empty">勾选要点后，这里出现对应的 Works Cited 条目</p>}
            </div>

            <div className="works-cited">
              <h3>Works Cited</h3>
              {worksCited.entries.map((e) => (
                <div key={e.id} className="wc-entry">
                  <div className="cite-render" dangerouslySetInnerHTML={{ __html: sanitizeCiteHtml(e.html) }} />
                </div>
              ))}
            </div>
          </section>
        </main>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

function BulletSentence({ sentence, source, inline, onHover, as = 'li' }) {
  const Tag = as
  if (!source) return <Tag className="plain-sentence">{sentence.text}</Tag>
  return (
    <Tag
      className="traceable"
      onMouseEnter={(e) =>
        onHover({
          x: e.clientX,
          y: e.clientY,
          original: source.sentences[sentence.sent_idx],
          url: source.url,
          sourceTitle: source.title,
          inline
        })
      }
      onMouseLeave={() => onHover(null)}
    >
      {sentence.text}
      <span className="inline-cite"> {inline}</span>
    </Tag>
  )
}
