# Spec: 简报 / 周报内容「保真 + 人味 + 易懂」优化 — V1

Status: proposed

## 0. GitHub 检索结论（先搜后方案）

### 0.1 可借鉴的 Agent Skills（未安装，需你批准后才引入）

| 来源 | 许可证 | 可借鉴点 | 不适合直接照搬的原因 |
|---|---|---|---|
| `n-eriksson/humanize-writing`（[SKILL.md](https://github.com/n-eriksson/humanize-writing/blob/main/skills/humanize-writing/SKILL.md)） | MIT | 9 类 AI 痕迹：意义 inflation、`-ing` 假分析、模糊归因、`not just X but Y`、三段式、AI 词表、avoid "is"、格式痕迹、chatbot 套话；含 11 点自检 | 面向英文散文；中文需本地化词表与句式 |
| `Growthr/no-ai-writing-slop`（[SKILL.md](https://github.com/Growthr/no-ai-writing-slop/blob/main/skills/no-ai-writing-slop/SKILL.md)） | MIT | **事实锁**：名字/数字/日期/URL/引语/不确定性原样保留；edit/detect 双模式；「改前先锁事实」 | 同上，且是 agent 指令而非可运行库；本项目要的是 Java 纯函数 |
| `CometWeb-io/agent-skills` → `ai-humanize` | 见仓库 | **保真清单**：来源提供事实、风格样本只提供声音；保留否定、不确定、义务、范围、归属、时间、因果与例外 | 无中文词表 |
| `Ryuketsukami/progressive-disclosure`（[SKILL.md](https://github.com/Ryuketsukami/progressive-disclosure/blob/main/SKILL.md)） | 见仓库 | **三层表达**：一句话 essence → 机制 → 细节/边界；保留全部事实，只做分层；交互场景用折叠 | 需与本项目已有折叠/抽屉模式结合 |
| `forjd/better-writing`、`shir-danishyar/humanize`（带确定性 linter）、`ccf/humanize` | MIT 等 | 可量化的「AI 痕迹密度」与 CI 门禁思路 | 引入 Python 依赖需先确认；V1 先做 Java 纯函数 + 单测 |
| `anthropics/skills`（官方） | 多为 Apache-2.0 | `skill-creator` / `doc-coauthoring` 用于流程与评审，不含中文去 AI 味规则 | 不直接解决本需求 |

结论：**不安装第三方 skill**（项目规则：加依赖/改 CI 需先确认）。把上述规则本地化为 Java 纯函数 + 中文词表 + 测试，效果可回归、无新依赖。

### 0.2 橙知已有的「模型」能力

- 翻译：`kb.briefing.translate-provider=auto`（DeepL → MyMemory 兜底），当前默认是机翻整段摘要。
- AI 分析：`kb.ai.provider=none`（可切 OpenAI-compatible / Ollama），`SYSTEM_PROMPT` 只要求输出 JSON，没有任何「人话/保真」风格约束，默认关闭时全部走规则兜底。
- 因此 V1 必须同时覆盖 **provider=none 的规则路径** 和 **启用 AI 的提示词路径**，否则大多数用户看不到变化。

## 1. Objective

如何让 AI 简报和开源周报的文案**更像人写的、更容易读懂，同时不偏离原文**？

用户：橙知的主人，每天扫读简报/周报，希望「一眼看懂这件事是什么、跟我有什么关系」，而不是读到机翻腔或 AI 套话。

成功标准：
1. 每条文案的核心事实（数字、专名、URL、否定/不确定、因果）与原文一致，保真检查可自动化。
2. 一句话价值/推荐理由/教程散文不再出现典型 AI 痕迹（意义 inflation、`-ing` 尾巴、`not just X but Y`、三段式、AI 词表、chatbot 套话）。
3. 读者先看到一句人话 essence，想深究再看机制与细节；不丢事实。
4. provider=none 时同样生效；不改 note 的段落结构。

## 2. Tech Stack

Java 21 / Spring Boot 4.1.1 / SQLite；React 19 + TypeScript；无新增依赖。

## 3. Commands

```bat
cd backend
.\mvnw.cmd -q "-Dtest=ProseHumanizerTest,FidelityGuardTest" test
.\mvnw.cmd -q test

cd frontend
npx tsc -b
npm run build
npm run lint
```

## 4. Project Structure

- `backend/src/main/java/com/kb/common/ProseHumanizer.java`（新增，纯函数：中文 AI 痕迹清理 + 节奏调整）
- `backend/src/main/java/com/kb/common/FidelityGuard.java`（新增，纯函数：事实锚点保真校验/回退）
- `backend/src/main/java/com/kb/briefing/BriefingEnricher.java`（翻译后接入 humanizer/保真校验）
- `backend/src/main/java/com/kb/briefing/BriefingRenderer.java`（链接/摘要文案接入）
- `backend/src/main/java/com/kb/weekly/RepoTutorial.java`、`WeeklyNoteContent.java`（模板散文化为人话、三层表达）
- `backend/src/main/java/com/kb/analysis/OpenAiCompatibleAnalysisClient.java`（SYSTEM_PROMPT 追加风格与保真约束）
- `frontend/src/views/briefing/ItemsPanel.tsx`、`frontend/src/views/weekly/WeeklyOverview.tsx`（essence 优先展示，深度折叠）
- `backend/src/test/java/...`、`tools/verify/`（样例库与 CDP 验收）

## 5. Code Style

```java
/** 只改说法，不改事实；拿不准就保留原文。 */
public static String humanize(String text, String original) {
    String cleaned = stripAiTells(text);
    return FidelityGuard.preserves(cleaned, original) ? cleaned : original;
}
```

中文词表与规则放 `references/ai-tells-zh.txt`（随包资源），不写死在业务代码里。

## 6. Testing Strategy

- **样例库**：每类 AI 痕迹 2–3 组「坏文案 + 原文 + 期望人话」，纯单测。
- **保真测试**：数字/URL/专名/否定/因果被改写时，断言回退原文。
- **端到端**：CDP 检查 Top3/卡片/抽屉展示 essence 与来源，console 0 错误。
- **变异实验**：反转 humanizer 的一条规则、删除保真校验，对应测试必须失败。

## 7. Boundaries

- Always: 先 RED→GREEN；不改数据 schema；不新增依赖；每步原子提交。
- Ask first: 安装 GitHub 上的第三方 skill、改 CI、启用外部 AI provider、改变 note 段落结构。
- Never: 编造事实/数字/引语为了让文案「像人」；删掉不确定性或限定词；把警告当成功。

## 8. Workstreams（本轮 V1）

1. **W1 保真底座** `FidelityGuard`：从原文抽取数字/URL/专名/否定与限定词，改写后若丢失则回退原文。先做，供 W2/W3 调用。
2. **W2 人味改写** `ProseHumanizer`：中文 AI 痕迹词表 + 句式规则；接入简报摘要/理由、周报教程散文/推荐理由；AI 提示词同步加风格约束。
3. **W3 三层表达**：一句话 essence 先行；机制/细节折叠或放后段；前端 Top3/卡片优先展示 essence。
4. **W4 额外方向（我补充，见 §9）**：按价值/成本排序，V1 只选其中标记「进 V1」的项。

## 9. 我额外总结的方向（除你三条要求外）

| 方向 | 价值 | 成本 | V1? |
|---|---|---|---|
| **来源可追溯**：每条文案可展开「原文片段/来源 URL」，AI 辅助字段明确标注 `aiGenerated` | 高：读者能核对，避免把 AI 总结当原文 | 中：复用已有 sourceLinks/new table 字段 | ✅ 进 V1 |
| **术语大白话词典**：可配置「推理模型→更会一步步想的模型」等映射，只解释不改写事实 | 中高：降低阅读门槛 | 低：纯函数 + 资源文件 | ✅ 进 V1 |
| **机翻腔治理**：英文摘要先抽关键句再翻译，不整段机翻；中文原文直接跳过翻译 | 高：直接改善「接近原意」 | 中：改 `translatePhase` 策略 | ✅ 进 V1 |
| **跨天「变化点」提示**：同一项目再次上榜时只写本周变化，不重复昨天的话 | 中：信息密度更高 | 中：用已有快照/去重台账 | ⏸ V2 |
| **读者质量反馈**：周报卡片加「没看懂」按钮（简报已有有用/不感兴趣），积累坏文案样例 | 中：长期优化有数据 | 中：新表/字段需确认 | ⏸ V2（Ask first） |
| **风格评分门禁**：把 humanize linter 接入 CI，量化 AI 痕迹密度 | 中：防回归 | 中：改 CI 需确认 | ⏸ V2（Ask first） |
| **多语气档位**：简洁/通俗/技术三档可配 | 中：不同读者 | 中高：配置 + 多套词表 | ⏸ V2 |

## 10. Success Criteria

- [ ] `FidelityGuard` 保真测试通过；数字/URL/否定/因果丢失时回退原文。
- [ ] `ProseHumanizer` 样例库覆盖 ≥ 6 类 AI 痕迹，全部 RED→GREEN 通过。
- [ ] 周报教程散文与推荐理由通过人味样例；AI provider 提示词含保真+风格约束。
- [ ] 前端 essence 优先展示、深度可展开；CDP 验收通过。
- [ ] 全量后端测试与前端门禁通过。

## 11. Open Questions（需你确认）

1. **note 正文格式冻结**：历史上约定「正文格式冻结、只在视图和新表增强」。本轮要求优化正文文案措辞。我的假设是：**段落结构与标题冻结，文案措辞允许改写**；若仍需字节级冻结，则只能把改写放在视图层/新表，不写回笔记正文。请确认。
2. 是否允许把 GitHub 上某款 skill（推荐 `Growthr/no-ai-writing-slop` 或 `n-eriksson/humanize-writing`）作为本地 skill 安装到 `~/.config/opencode/skills/`？不装也能做，只是少了 agent 协同提示。
3. 是否需要启用 `kb.ai.provider`（OpenAI/Ollama）配合风格提示词？默认 `none` 下也能做规则改写。

## 12. Out of Scope (Deferred)

- 跨天变化点、读者反馈新表、CI 风格门禁、多语气档位（见 §9，均为 V2）。
- 重写 note 的段落结构、改数据库 schema、引入第三方运行时依赖。
