# 任务清单：开源周报内容模板 V2

对应 `tasks/plan.md`、`spec/SPEC-weekly-template-v2.md`。

## Phase 1: 字段层

- [ ] Task 1: WeeklyTemplateFields + 术语词典
  - Acceptance: 8 节字段输出；演示链接兜底、前置知识三档、术语大白话；go-view fixture 通过
  - Verify: `cd backend; .\mvnw.cmd -q "-Dtest=WeeklyTemplateFieldsTest" test`
  - Files: `WeeklyTemplateFields.java`, `weekly-glossary.txt`, `WeeklyTemplateFieldsTest.java`

## Phase 2: 模板

- [ ] Task 2: WeeklyNoteContent 改 8 节
  - Acceptance: 标题严格按 8 节顺序；旧主叙事章节不再出现；go-view 示范关键句存在
  - Verify: `.\mvnw.cmd -q "-Dtest=WeeklyNoteContentTest" test`
  - Files: `WeeklyNoteContent.java`, `WeeklyNoteContentTest.java`

- [ ] Task 3: RepoTutorial 降级
  - Acceptance: 教程作为第 7 节折叠内容；命令仍摘自 README；标注仅给部署者
  - Verify: `.\mvnw.cmd -q "-Dtest=RepoTutorialTest" test`
  - Files: `RepoTutorial.java`, `RepoTutorialTest.java`

## Phase 3: 视图与验收

- [ ] Task 4: 视图标签改「一句话场景」
  - Acceptance: 周报视图按语标签为「一句话场景」；折叠区默认关闭；无 console 错误
  - Verify: `npx tsc -b; npm run build; npm run lint`; CDP
  - Files: `frontend/src/components/EditorialBrief.tsx`, `frontend/src/views/weekly/*`

- [ ] Task 5: 全量验收
  - Acceptance: 501+ 测试通过；CDP 模板脚本通过；代码审查无 Critical/Required
  - Verify: `.\mvnw.cmd -q test`; `node tools\verify\weekly-template-verify.mjs`
  - Files: `tools/verify/weekly-template-verify.mjs`

### Checkpoint: Complete
- [ ] 全量测试 + 前端门禁 + CDP + 代码审查
