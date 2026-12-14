# Implementation Plan: 开源周报内容模板 V2

Source spec: `spec/SPEC-weekly-template-v2.md`（已确认 2026-12-14）。

## Overview

把开源周报项目内容改为按普通人疑问排序的 8 节模板。先做字段抽取与术语词典纯函数，再改 note 正文渲染、教程降级，最后调整视图文案并验收。

## Architecture Decisions

- `WeeklyTemplateFields` 为无状态纯函数，输入 WeeklyRepo + 结构化文本，输出 8 节数据；拿不到写明确兜底句。
- 术语词典放 classpath 资源，按「术语|大白话」逐行解析；未命中保留术语并加一句解释。
- `RepoTutorial` 不再产出主叙事章节，只产出第 7 节折叠内容。
- 视图层保留现有按语组件，仅把周报标签改为「一句话场景」。

## Task List

### Phase 1: 字段层
- [ ] Task 1: `WeeklyTemplateFields` + 术语词典 + RED→GREEN 单测
### Checkpoint: Fields
- [ ] 演示链接/前置知识/术语解释三字段可测；兜底明确

### Phase 2: 模板
- [ ] Task 2: `WeeklyNoteContent` 改 8 节渲染（go-view fixture 验收）
- [ ] Task 3: `RepoTutorial` 降级为第 7 节折叠内容
### Checkpoint: Template
- [ ] 8 节顺序与标题断言通过；旧主叙事章节不再出现

### Phase 3: 视图与验收
- [ ] Task 4: 周报视图标签改「一句话场景」+ 折叠区展示
- [ ] Task 5: 全量测试、CDP、代码审查
### Checkpoint: Complete
- [ ] 全绿并审查通过

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| 生成句子编造场景 | High | 只用输入文本；无信息写兜底句；测试断言不编造 |
| 术语解释不准确 | Med | 词典人工维护；未命中不硬编 |
| 旧测试大面积失效 | Med | 先跑 focused test，逐条更新 |

## Open Questions

- 无（用户已确认写进 note 正文，历史不回填）。
