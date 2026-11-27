// Prompt 约束：短、无寒暄、只回 JSON（第 7 节 B5/B6）
export const SYSTEM = 'You are a research retrieval engine. Reply with JSON only. No prose, no apology, no explanation.'

export function searchPrompt(topic, { includeZh }) {
  return `Use the web_search tool for this topic: "${topic}".
Pick 6 candidate sources from different websites. Prefer official, academic, government, established-media pages.
${includeZh ? 'Chinese sources are allowed, but skip content farms, reposts, and undated anonymous blogs.' : 'English sources only. Skip content farms, reposts, and undated anonymous blogs.'}
Return JSON:
{"sources":[{"url":"https://...","title":"...","snippet":"<=60 words from the page","publish_date":"YYYY-MM-DD or null"}]}
Exactly 6 objects, no duplicates by domain, real URLs only. No text outside JSON.`
}

export function generatePrompt(topic, sources) {
  const blocks = sources
    .map((s) => {
      const lines = s.sentences.map((x) => `[${x.idx}] ${x.text}`).join('\n')
      return `SOURCE ${s.id} | ${s.title} | ${s.domain}\n${lines}`
    })
    .join('\n\n')

  return `Topic: "${topic}"

You get numbered sentences from ${sources.length} sources. Write 4 to 6 bullet points that answer the topic.
Rules:
- Each bullet: <= 25 words, plain declarative sentence.
- Never copy a sentence word for word. Synthesize across sources.
- For every bullet give the (source_id, sent_idx) that supports it, from the numbered list below.
- If a bullet is your own reasoning with no source, set source_id to null and sent_idx to null.
- First bullet must be the direct claim about the topic.
Return JSON only:
{"section_type":"bullet","topic_sentence_index":0,"sentences":[{"text":"...","source_id":"s1","sent_idx":3}]}

Text you may use:
${blocks}`
}
