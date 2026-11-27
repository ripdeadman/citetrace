// 火山方舟 Ark（OpenAI 兼容 Chat Completions）。Key 只存在 Worker 环境变量里。
const DEFAULT_BASE = 'https://ark.cn-beijing.volces.com/api/v3'

export async function arkChat(env, { model, messages, max_tokens = 900, temperature = 0.2, tools }) {
  if (!env.ARK_API_KEY) throw new Error('ARK_API_KEY 未配置（用 wrangler secret put ARK_API_KEY 写入）')
  const body = { model, messages, temperature, max_tokens, stream: false }
  if (tools && tools.length) body.tools = tools

  const res = await fetch(`${env.ARK_BASE_URL || DEFAULT_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${env.ARK_API_KEY}`
    },
    body: JSON.stringify(body)
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Ark ${res.status}: ${text.slice(0, 300)}`)
  }
  const json = await res.json()
  return json.choices?.[0]?.message?.content || ''
}

/** Ark 的 web_search 工具声明格式随控制台版本会变，允许用 ARK_TOOLS_JSON 整个覆盖 */
export function webSearchTools(env) {
  if (env.ARK_TOOLS_JSON) {
    try {
      return JSON.parse(env.ARK_TOOLS_JSON)
    } catch {
      throw new Error('ARK_TOOLS_JSON 不是合法 JSON')
    }
  }
  return [{ type: 'web_search' }]
}

/** 模型偶尔会包 ```json```，统一剥掉再 parse */
export function parseJsonLoose(text) {
  if (!text) return null
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)
  const candidate = fence ? fence[1] : text
  const start = candidate.search(/[\[{]/)
  if (start < 0) return null
  const end = Math.max(candidate.lastIndexOf('}'), candidate.lastIndexOf(']'))
  if (end <= start) return null
  try {
    return JSON.parse(candidate.slice(start, end + 1))
  } catch {
    return null
  }
}
