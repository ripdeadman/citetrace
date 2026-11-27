# CiteTrace · M0

输入一个 topic，得到**带逐句溯源**的要点，并在页面底部生成 MLA 9 的 Works Cited。本仓库是 M0 阶段的本地闭环，产品边界、数据契约、成本红线全部按项目文档 `PROJECT.md` v1.0 执行。

## 现在能跑什么

| 能力 | 状态 | 说明 |
|---|---|---|
| 检索 → 证据卡片 → 要点 → 悬停看原文 | ✅ 本地可跑 | 默认走离线语料（`src/data/demoCorpus.js`），句子是真实网页原文，可点开 URL 核对 |
| 红色中心句 | ✅ | `topic_sentence_index=0` 显式标注，不用正则猜 |
| MLA 9 Works Cited + 行内引用 | ✅ | `citation-js` + CSL 文件确定性渲染，模型不碰引用字符串 |
| 复制纯文本（悬挂缩进）/ 下载 .txt | ✅ | 续行缩进 3 空格，按 78 字符换行 |
| 缺字段标黄手改 | ✅ | 作者/日期缺失时输入框标黄，改完 Works Cited 实时重排 |
| 中文来源开关（F13） | ✅ | 默认关；打开后只放行白名单域名，卡片标「中文」 |
| 四道限流护栏 | ✅ 代码就绪 | 3 次/天/IP、10 次/天邀请码、60 秒单并发、全局 30 次/天 |
| 真实 Ark 检索 | ⏳ 待填模型 ID | Worker 代码已写好，缺方舟模型 ID 和 API Key |
| PEEL 段落 | ⚠️ 只给骨架 | 本地演示不生成观点，只锚定 P/E，E2/L 留给你补写 |

```bash
cd citetrace
npm install
npm run dev      # http://localhost:5173
npm run smoke    # 不开浏览器，直接验收「检索→锚点→MLA」
```

`npm run smoke` 的验收标准就是 M0 的验收标准：一个 topic → ≥4 条带出处的要点，且每条 `sent_idx` 取回的原句与证据库逐字一致。

## 目录

```
src/
  App.jsx                 证据卡片 / 蓝红高亮 / 引用预览 / 复制下载
  lib/pipeline.js         本地演示检索（排序 → 切句 → 选证据）
  lib/mla.js              citation-js + MLA 9 CSL，行内引用、悬挂缩进
  lib/validate.js         第 6 节四条硬规则（前后端共用）
  lib/api.js              有 VITE_API_BASE 走 Worker，没有走本地语料
  data/domains.js         F14 可信度分层 + F13 中文白名单
  assets/…csl             MLA 9 样式文件（离线可用）
worker/
  index.js                代理：限流、缓存、抓正文、双档模型
  ark.js                  Ark Chat Completions 封装（Key 只在 Secret 里）
  extract.js              meta / JSON-LD 正则抽取、切句、相关度取块
  prompts.js              两个短 Prompt（搜索 / 生成），只回 JSON
scripts/smoke.mjs         M0 验收脚本
wrangler.toml             Worker 配置（模型 ID、KV id 待填）
```

## 下一步：线上四步（M0 交接目标）

每一步都是在网页上点按钮，不需要写代码。密钥只在 Cloudflare 后台填，**不要发给我，也不要写进任何文件**。

1. **火山方舟**（`console.volcengine.com/ark`）
   注册 → 实名认证 → 左侧「开通管理」开通模型服务（让账号有模型可用）→ 左侧「在线推理」创建推理接入点，复制模型 ID（一串字母数字，代表你买的那档模型）→ 左侧「API Key 管理」新建 Key（复制后只存到下一步的 Cloudflare Secret 里）→ 开通「联网搜索」能力（否则模型查不到网页）。
2. **GitHub**（`github.com/new`）
   仓库名 `citetrace`，可见性选 **Public**（免费版只有公开仓库能用 Pages）→ 上传本目录（`.github/workflows/deploy-pages.yml` 已备好）→ 仓库 Settings → Pages → Source 选 **GitHub Actions**（让每次 push 自动发布）→ Settings → Variables 新建 `VITE_API_BASE`，值填第 3 步的 Worker 地址。
3. **Cloudflare**（`dash.cloudflare.com`）
   Workers & Pages → Create → **KV** 建一个命名空间（存缓存和限流计数，免费额度够）→ 把 KV id 填进 `wrangler.toml` → 本机 `npx wrangler login` 后 `npx wrangler deploy` → Worker 的 Settings → Variables and Secrets 加四个：`ARK_API_KEY`（选 Secret）、`ARK_SEARCH_MODEL`、`ARK_GEN_MODEL`、`ARK_TOOLS_JSON`（默认 `[{"type":"web_search"}]`）→ 在 Worker 的 Settings → Domains 绑一个自定义域名（`*.workers.dev` 在境内访问不稳定，必须绑）。
4. **验收**（本机终端）

```bash
curl -s https://<你的 Worker 域名>/api/health
curl -s -X POST https://<你的 Worker 域名>/api/research \
  -H 'content-type: application/json' \
  -d '{"topic":"ocean plastic pollution harms marine life","includeZh":false}' | head -c 2000
```

返回里 `section.sentences` 每条都带 `source_id` + `sent_idx`，就说明 M0 打通了。把 Worker 地址写进前端 `.env.local` 的 `VITE_API_BASE` 后，页面右上角会从「M0 本地演示」变成「实时模式」。

## 与 PROJECT.md 的差异（已记入第 9 节）

1. M0 默认走**离线语料**演示，不调模型：还没 Key，验收只证明「锚点 → 渲染 → 校验」这条链路。
2. 结果缓存先用 **topic 归一化后的精确 hash**；文档里「embedding 相似度 > 0.9」留到 M1（省一次 embedding 调用，先不烧钱）。
3. Ark 的 `web_search` 工具声明格式在不同控制台版本会变，所以留了 `ARK_TOOLS_JSON` 整段覆盖，避免把猜测写死。

## 红线（不要做）

- 不做「输入题目直接出成品作文」，产出粒度上限是「要点 + 可选段落草稿」。
- M1 之前不做账号、docx 导出、APA/Chicago、移动端专门适配。
- 任何需求或架构改动，先往 `PROJECT.md` 第 9 节加一行日志再动手。
