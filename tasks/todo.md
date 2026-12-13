# 任务清单：马斯克团队专业编辑整理稿 V1

对应 `tasks/plan.md`、`spec/SPEC-musk-team-editorial-review.md`。

## Phase 1: 基础层

- [x] Task 1: SourceHighlights + EditorialVoice
  - Acceptance: 从结构字段抽数字/专名/URL/关键句；生成按语经 FidelityGuard；无事实留空
  - Verify: `cd backend; .\mvnw.cmd -q "-Dtest=SourceHighlightsTest,EditorialVoiceTest" test`
  - Files: `backend/src/main/java/com/kb/common/SourceHighlights.java`, `EditorialVoice.java`, 两个测试

## Phase 2: 简报与周报

- [x] Task 2: 简报接入
  - Acceptance: 卡片/抽屉展示按语+圈点+来源；要点仍折叠；无 console 错误
  - Verify: `npx tsc -b; npm run build`; CDP 脚本
  - Files: `frontend/src/views/briefing/ItemsPanel.tsx`, `frontend/src/components/EditorialBrief.tsx`, `SourceMark.tsx`, `views-admin.css`

- [x] Task 3: 周报接入
  - Acceptance: Top3 解读按按语格式展示；卡片按语来自周增/榜位/主题；教程命令仍摘自 README
  - Verify: tsc/build; CDP 脚本
  - Files: `frontend/src/views/weekly/WeeklyOverview.tsx`, `frontend/src/views/weekly/index.tsx`, `views-weekly.css`

## Phase 3: 笔记与收尾

- [x] Task 4: 笔记阅读态按语条 + 正文圈点
  - Acceptance: 阅读态顶部按语来自 excerpt/反链/标签；正文圈点不改文档字节；编辑态无跳转让位
  - Verify: tsc/build; CDP 脚本
  - Files: `frontend/src/shell/AppShell.tsx` 或 `frontend/src/editor/livePreview.ts`, `views-core.css`

- [x] Task 5: 响应式与整体验收
  - Acceptance: 320/375/768/1440 无溢出；键盘可达；全量后端测试与 CDP 通过
  - Verify: `.\mvnw.cmd -q test`; `npm run lint`; CDP
  - Files: `tools/verify/editorial-review-verify.mjs`, CSS

### Checkpoint: Complete
- [x] 全量测试 + 前端门禁 + CDP + 代码审查
