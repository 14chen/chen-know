# Spec: 开源周报模块优化 — V1

Status: implemented (2026-12-06) — `920123c` 共享轮询，`662e629` 体验 API 卡片，`62e20f3` 错误态修复

## Objective

让周报网页只依赖一套结构化数据源，去掉「目录 → 笔记列表 → 逐篇 GET 正文 → Markdown 正则解析」的旧路径；同时修复异步生成进度终态判定，使成功 run 正常回显。

证据：`frontend/src/views/weekly/index.tsx` 当前为每篇笔记单独调用 `getNote()`（并发 4），并用 `extractValueLine` / `extractRepoMeta` 从正文反解析星数、语言、价值；而 `WeeklyOverview` 已使用 `/api/weekly/week/{isoWeek}` 返回结构化 `projects` / `highlights`。同一实体两套口径，既多打 N 个请求，又会被笔记格式变化打断。

1. **W-1 周报卡片统一到体验 API**：用 `/api/weekly/weeks` + `/api/weekly/week/{isoWeek}` 的 `projects` 渲染项目卡片，移除 `getNote` 循环与正文解析函数；「打开笔记」仍用 `noteId`，保留。
2. **W-2 接入共享运行生命周期**：与简报共用轮询函数，成功/部分成功 run 不再假超时。

成功标准：
- 打开周报页时不再产生「每篇笔记一次详情请求」，网络请求数从 `N` 降到固定数量。
- Top3、项目列表、抽屉的星数/语言/主题来自同一份 `projects`，不再出现两处不一致。
- 成功生成后 banner 正常显示成功/部分成功，不出现超时误报。

## Tech Stack

Spring Boot 4.1.1 / Java 21 / SQLite；React 19 + TypeScript；无新增依赖。

## Commands

```bat
cd backend
.\mvnw.cmd -q "-Dtest=WeeklyApiTest,WeeklyTrendApiTest,WeeklyExperienceServiceTest" test
.\mvnw.cmd -q test

cd frontend
npx tsc -b
npm run build
npm run lint
```

真机验收：

```bat
node tools\verify\weekly-drawer-verify.mjs http://127.0.0.1:8105
node tools\verify\review-fixes-verify.mjs http://127.0.0.1:8105
```

## Project Structure

- `frontend/src/views/weekly/index.tsx` — 移除旧路径与解析函数，改消费体验 API（改动点）
- `frontend/src/views/weekly/WeeklyOverview.tsx` — 已使用体验 API，保持接口不变
- `backend/src/main/java/com/kb/weekly/WeeklyExperienceController.java` — 契约提供方，不改路径
- `backend/src/main/java/com/kb/weekly/WeeklyExperienceRepository.java` — `ProjectWeek` 已含 title/url/stars/language/theme/noteId

## Code Style

视图只做数据映射，不在前端反解析正文；结构化字段缺失时显示「—」，不猜数字：

```ts
type Card = { noteId: number | null; title: string; repo: string; source: string;
  weeklyStars: number | null; totalStars: number | null; language: string | null; theme: string }
```

## Testing Strategy

- 后端：`WeeklyApiTest` / `WeeklyTrendApiTest` 继续守护体验 API 契约。
- 前端：tsc + build + CDP 验收：抽屉 sparkline、打开仓库链接、周次切换、成功 run 回显。
- 验收时记录网络请求数变化（用 CDP `Network` 或页面内计数）作为性能证据。

## Boundaries

- Always: RED→GREEN；不改 note 正文格式；不改 `/api/weekly/**` 路径；不回填历史周。
- Ask first: 新增/修改 schema、加依赖、改 CI。
- Never: 用正则从正文猜数字；把 `null` 周增显示成 0；删除既有验证脚本。

## Success Criteria

- [x] `weekly/index.tsx` 不再引用 `getNote` / `extractValueLine` / `extractRepoMeta`。
- [x] 项目卡片与 Top3/抽屉使用同一 `projects` 数据源，字段一致。
- [x] 周报页详情请求数固定，不随项目数增长。
- [x] 成功 run 正常回显；全量后端测试与前端门禁通过。

## Out of Scope (Deferred)

- `WeeklyService` 按 fetch/enrich/persist 拆分（18 个依赖、约 474 行；改动面大，单独版本做，行为不变优先）。
- 历史周星增回填（需要历史快照，现有数据不足）。
- 新增 GitHub Token 支持（涉及密钥配置与权限，需确认）。

## Open Questions

- 无。体验 API 已覆盖卡片所需字段，映射即可。
