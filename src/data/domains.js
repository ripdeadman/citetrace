// F14 来源可信度分级 + F13 中文来源白/黑名单（M1 先硬编码，M2 再做评分）
// 原则：域名分层是通用机制，不只为中文来源服务。

export const TRUST_HIGH = [
  'pmc.ncbi.nlm.nih.gov',
  'ncbi.nlm.nih.gov',
  'nih.gov',
  'noaa.gov',
  'oceanservice.noaa.gov',
  'marinedebris.noaa.gov',
  'europa.eu',
  'environment.ec.europa.eu',
  'unep.org',
  'un.org',
  'who.int',
  'nature.com',
  'science.org',
  'sciencedirect.com',
  'springer.com',
  'wiley.com',
  'tandfonline.com',
  'oxfordacademic.com',
  'cambridge.org',
  'gov.uk',
  'gov.cn',
  'edu',
  'edu.sg'
]

export const TRUST_MEDIUM = [
  'oceanconservancy.org',
  'nationalgeographic.com',
  'bbc.com',
  'bbc.co.uk',
  'reuters.com',
  'apnews.com',
  'theguardian.com',
  'economist.com',
  'scientificamerican.com',
  'newscientist.com',
  'ourworldindata.org',
  'statista.com',
  'xinhuanet.com',
  'chinadaily.com.cn',
  'cgtn.com'
]

// 内容农场 / 聚合转载 / 无署名聚合页：直接降为 low，卡片上明确标黄
export const TRUST_LOW = [
  'baijiahao.baidu.com',
  'sohu.com',
  '163.com',
  'toutiao.com',
  'zhihu.com',
  'shturl.cc',
  'wenku.baidu.com',
  'docin.com',
  '360doc.com',
  'literature.wolkersdorfer.info',
  'researchgate.net',
  'medium.com'
]

// F13 开启中文来源时：优先放行，其余中文站按 low 处理并标注
export const ZH_ALLOW = [
  'gov.cn',
  'cas.cn',
  'nsfc.gov.cn',
  'cnki.net',
  'wanfangdata.com.cn',
  'xinhuanet.com',
  'people.com.cn',
  'chinadaily.com.cn',
  'cgtn.com',
  'unep.org',
  'un.org'
]

export function trustForDomain(domain = '') {
  const d = domain.toLowerCase()
  if (TRUST_LOW.some((x) => d === x || d.endsWith('.' + x))) return 'low'
  if (TRUST_HIGH.some((x) => d === x || d.endsWith('.' + x) || d.includes(x))) return 'high'
  if (TRUST_MEDIUM.some((x) => d === x || d.endsWith('.' + x))) return 'medium'
  return 'medium'
}

export function isZhDomainAllowed(domain = '') {
  const d = domain.toLowerCase()
  return ZH_ALLOW.some((x) => d === x || d.endsWith('.' + x))
}

export const TRUST_LABEL = {
  high: '可信度高',
  medium: '可信度中',
  low: '可信度低'
}
