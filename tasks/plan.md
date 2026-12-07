# Implementation Plan: 简报 / 周报内容保真与人味优化 V1

Source spec: `spec/SPEC-content-fidelity-voice.md`（已批准 2026-12-07）。

## Overview

先做保真底座，再做中文去 AI 味改写，接入简报/周报生成链路，最后做视图层 essence 与来源可追溯。全程保持 note 段落结构与标题冻结、措辞可改写；不启用 AI provider；不新增依赖。

## Architecture Decisions

- `FidelityGuard` 与 `ProseHumanizer` 都是 `com.kb.common` 下的无状态纯函数，无 Spring 依赖，便于单测；拿不准时**返回原文**。
- 改写只发生在内容写入前（翻译后、渲染前），不改 schema；缓存命中内容不重复改写（幂等）。
- AI 提示词只补风格约束，不改变 JSON 契约；provider=none 时规则路径独立生效。

## Task List

### Phase 1: 底座
- [ ] Task 1: `FidelityGuard` 事实锚点保真 + RED→GREEN 单测
### Checkpoint: Foundation
- [ ] 保真单测全绿；数字/URL/否定丢失时回退原文

### Phase 2: 改写
- [ ] Task 2: `ProseHumanizer` 中文 AI 痕迹规则 + 样例库单测
- [ ] Task 3: 接入简报/周报生成链路 + AI 提示词风格约束
### Checkpoint: Generation
- [ ] 全量后端测试通过；真实生成文案不再含典型 AI 痕迹

### Phase 3: 视图与补充
- [ ] Task 4: essence 优先展示 + 来源可追溯入口 + CDP 验收
### Checkpoint: Complete
- [ ] 全量测试 + 前端门禁 + CDP + 代码审查

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| 规则误伤技术术语 | High | 事实锚点校验失败即回退原文；样例库覆盖技术文案 |
| 改写破坏 note 格式冻结 | High | 只改段落内文本，不改标题/表格/换行结构 |
| 缓存导致新旧文案混杂 | Med | 改写放在缓存读取之后、写回之前；hash 包含原文 |

## Open Questions

- 无（用户已确认 3 项决策）。
