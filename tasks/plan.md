# Implementation Plan: 面向马斯克团队的专业编辑整理稿查阅体验 V1

Source spec: `spec/SPEC-musk-team-editorial-review.md`（已确认 2026-12-13）。

## Overview

在现有 `FidelityGuard` / `ProseHumanizer` 之上，新增「系统编辑按语 + 原文圈点」的纯函数基础层，再分别接入简报、周报、笔记的网页视图。所有按语只读展示、不写正文；不新增表、依赖、权限或 AI provider。

## Architecture Decisions

- `EditorialVoice` / `SourceHighlights` 为 `com.kb.common` 无状态纯函数（先是数据，再是渲染），与 Spring 无关，单测可独立运行。
- 按语结构化成 `EditorialNote(essence, citedFacts, sourceLinks, fromSource)`；字段缺失返回空，禁止编造。
- 视图层用同一 `EditorialBrief` 组件渲染三类内容；`SourceMark` 只做圈点高亮与来源跳转，不改 CodeMirror 文档字节。
- 复用已有 `details` 折叠模式与 `safeExternalUrl`，不引入新 UI 依赖。

## Task List

### Phase 1: 基础层
- [ ] Task 1: `SourceHighlights` + `EditorialVoice` 纯函数与 RED→GREEN 单测

### Checkpoint: Foundation
- [ ] 保真单测全绿；无事实则按语留空

### Phase 2: 简报与周报
- [ ] Task 2: 简报卡片/抽屉接入按语与圈点
- [ ] Task 3: 周报 Top3/卡片/抽屉接入按语与圈点

### Checkpoint: Generation
- [ ] 前端 tsc/build/lint 通过；CDP 检查按语与来源链接

### Phase 3: 笔记与收尾
- [ ] Task 4: 笔记阅读态按语条 + 正文轻量圈点（不改文档字节）
- [ ] Task 5: 统一 EditorialBrief/SourceMark 组件 + 四断点响应式 + CDP 验收

### Checkpoint: Complete
- [ ] 全量测试、前端门禁、CDP 与代码审查通过

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| 按语编造事实 | High | 只用结构字段；过 `FidelityGuard`；缺失留空 |
| 圈点误伤编辑态 | High | 只在阅读态 decoration；不改文档字节 |
| 视图组件重复逻辑 | Med | 统一 `EditorialBrief`，三类视图只传数据 |

## Open Questions

- 无。
