# Implementation Plan: 简报 / 周报模块优化 V1

Source specs: `spec/SPEC-run-lifecycle.md`, `spec/SPEC-briefing.md`, `spec/SPEC-weekly.md`；能力地图：`spec/capability-map.md`（均已确认）。

## Overview

按依赖顺序先修共享运行生命周期（成功 run 假超时），再分别优化简报与周报模块。每步 RED→GREEN→验证→原子提交；不改 note 正文、不改 schema、不新增依赖、不回填历史数据。

## Architecture Decisions

- 终态归一只发生在 `run_progress` 写入层：`success`/`partial` → `done`；`briefing_runs` / `weekly_runs` 的业务状态保持原值，UI 展示语义不变。
- 前端轮询收敛到 `frontend/src/api/run.ts` 的 `pollRunProgress`，视图只处理结果；保留 `cancelled` 标志与 AbortSignal 语义。
- 周报卡片消费已有 `/api/weekly/week/{isoWeek}` 的 `projects`，不新增 API 路径。

## Task List

### Phase 1: run-lifecycle（基础）
- [ ] Task 1: 后端进度终态归一 + 成功路径集成测试
- [ ] Task 2: 前端共享轮询函数 + 两个视图接入

### Checkpoint: Foundation
- [ ] 后端全量测试通过；前端 tsc/lint/build 通过；成功 run 不再空转

### Phase 2: 模块优化
- [ ] Task 3: briefing 列表/计数过滤构造器单一化 + 回归测试
- [ ] Task 4: weekly 卡片改消费体验 API，移除逐篇详情请求与正文解析

### Checkpoint: Complete
- [ ] 全量测试与门禁通过；CDP 验收通过；最后统一代码审查

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| 进度终态归一影响既有「done」判断 | Med | 只在写入层归一，补成功路径测试；失败/取消路径保持 |
| 周报卡片字段与旧解析不一致 | Med | `ProjectWeek` 字段直接映射，缺值显示「—」，CDP 对照抽屉/Top3 |
| 轮询改动引入无限循环 | High | 共享函数固定最大尝试次数与退避，abort 时立即退出 |

## Open Questions

- 无。
