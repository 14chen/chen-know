# 任务清单：内容保真与人味优化 V1

对应 `tasks/plan.md`、`spec/SPEC-content-fidelity-voice.md`。

## Phase 1: 底座

- [x] Task 1: FidelityGuard 事实锚点保真
  - Acceptance: 抽取原文 URL/数字/技术词/否定与限定词；改写后丢失则回退原文
  - Verify: `cd backend; .\mvnw.cmd -q "-Dtest=FidelityGuardTest" test`
  - Files: `backend/src/main/java/com/kb/common/FidelityGuard.java`, `backend/src/test/java/com/kb/common/FidelityGuardTest.java`

## Phase 2: 改写

- [x] Task 2: ProseHumanizer 中文 AI 痕迹规则
  - Acceptance: ≥6 类痕迹（夸大、假分析尾巴、二元对比、三段式、AI 词表、套话）有样例；拿不准回退原文
  - Verify: `.\mvnw.cmd -q "-Dtest=ProseHumanizerTest" test`
  - Files: `ProseHumanizer.java`, `ProseHumanizerTest.java`

- [x] Task 3: 接入生成链路
  - Acceptance: 简报译文/摘要、周报教程散文/推荐理由经过 humanize；AI 提示词含保真+风格约束；provider=none 生效
  - Verify: `.\mvnw.cmd -q test` 全量；样例文案断言
  - Files: `BriefingEnricher.java`, `RepoTutorial.java`, `WeeklyNoteContent.java`, `OpenAiCompatibleAnalysisClient.java`

## Phase 3: 视图与补充

- [x] Task 4: essence 优先 + 来源可追溯
  - Acceptance: 卡片/Top3 先显示一句话，细节后置；抽屉可看原文/来源；CDP console 0
  - Verify: `npx tsc -b; npm run build; npm run lint`; CDP 脚本
  - Files: `frontend/src/views/briefing/ItemsPanel.tsx`, `frontend/src/views/weekly/WeeklyOverview.tsx`, `tools/verify/*`

### Checkpoint: Complete
- [x] 全量测试 + 前端门禁 + CDP + 代码审查
