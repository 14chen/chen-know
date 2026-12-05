# 任务清单：简报 / 周报模块优化 V1

对应 `tasks/plan.md`、规格 `spec/SPEC-*.md`。

## Phase 1: run-lifecycle

- [x] Task 1: 后端进度终态归一 + 成功路径集成测试
  - Acceptance: `RunProgressRepository.finish()` 把 `success`/`partial` 归一为 `done`；`failed`/`cancelled` 保持；run 明细业务状态不变
  - Verify: `cd backend; .\mvnw.cmd -q "-Dtest=RunLifecycleApiTest" test` 新增用例红灯→绿灯；全量 `.\mvnw.cmd -q test`
  - Files: `RunProgressRepository.java`, `backend/src/test/java/com/kb/briefing/RunLifecycleApiTest.java`

- [x] Task 2: 前端共享轮询函数 + 简报/周报视图接入
  - Acceptance: `api/run.ts` 导出 `pollRunProgress`；两视图不再各自手写 600 次循环；成功 run 正常进入结果区
  - Verify: `cd frontend; npx tsc -b; npm run build; npm run lint`; CDP 验收
  - Files: `frontend/src/api/run.ts`, `frontend/src/views/briefing/index.tsx`, `frontend/src/views/weekly/index.tsx`

### Checkpoint: Foundation
- [x] 全量后端测试通过，前端门禁通过，成功 run 不再假超时

## Phase 2: 模块优化

- [x] Task 3: briefing 列表/计数过滤构造器单一化
  - Acceptance: `list()` 与 `count()` 共用同一过滤追加逻辑；筛选/分页行为不变
  - Verify: `.\mvnw.cmd -q "-Dtest=BriefingApiTest,BriefingItemRepositoryTest" test`
  - Files: `BriefingItemRepository.java`, `BriefingApiTest.java`

- [x] Task 4: weekly 卡片改消费体验 API
  - Acceptance: 不再调用 `getNote` / `extractValueLine` / `extractRepoMeta`；卡片字段来自 `projects`；请求数不随项目数增长
  - Verify: tsc/build/lint；`node tools\verify\weekly-drawer-verify.mjs <baseUrl>`
  - Files: `frontend/src/views/weekly/index.tsx`, `frontend/src/styles/views-weekly.css`（如需）

### Checkpoint: Complete
- [x] 全量测试 + 前端门禁 + CDP 验收；最终代码审查
