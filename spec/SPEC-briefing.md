# Spec: AI 简报模块优化 — V1

Status: implemented (2026-12-06) — `920123c` 共享轮询，`416bf84` 过滤构造器

## Objective

在保持「note 正文格式冻结」前提下，消除简报视图中的运行生命周期缺陷与筛选契约漂移，让异步生成结果可靠回显、分页总数与筛选结果始终一致。

1. **B-1 接入共享运行生命周期**：用 `run-lifecycle` 的共享轮询与终态语义替换 views 内的手写循环，成功运行不再假超时。
2. **B-2 列表/计数过滤条件单一化**：`BriefingItemRepository.list()` 与 `count()` 逐行复制同一组过滤条件，任一处以后改动都会让分页总数与列表漂移。抽出一个内部过滤构造器，两边共用；补测试确认「筛选 + 分页」下总数与列表口径一致。

成功标准：
- 异步 run 成功后前端正常回显，不出现超时提示。
- `list` / `count` 对同一组参数产出一致口径；输入 `%` / `_` / 空值时行为不变（已回归保护）。

## Tech Stack

Spring Boot 4.1.1 / Java 21 / SQLite / JdbcTemplate；React 19 + TypeScript；无新增依赖。

## Commands

```bat
cd backend
.\mvnw.cmd -q "-Dtest=BriefingApiTest,BriefingItemRepositoryTest,RunLifecycleApiTest" test
.\mvnw.cmd -q test

cd frontend
npx tsc -b
npm run build
npm run lint
```

## Project Structure

- `backend/src/main/java/com/kb/briefing/BriefingItemRepository.java` — 过滤构造器（改动点）
- `backend/src/test/java/com/kb/briefing/BriefingApiTest.java` — 列表/总数与反馈契约
- `frontend/src/views/briefing/index.tsx` — 轮询调用方（改动点）
- `frontend/src/api/run.ts` — 共享轮询（由 `run-lifecycle` 提供）

## Code Style

过滤参数追加使用同一个内部方法，SQL 与参数列表一起构造：

```java
private static void appendFilters(StringBuilder sql, List<Object> args, long spaceId,
        Long runId, String theme, Integer minScore, String query) { ... }
```

## Testing Strategy

- 后端：`BriefingApiTest` 覆盖分页总数 vs 列表长度、LIKE 转义、主题/最低分筛选。
- 前端：tsc + build + CDP（真运行生命周期）验证。
- 变异实验：让 `count` 少追加一个过滤条件，测试必须失败。

## Boundaries

- Always: RED→GREEN；不改 `briefing_items` schema；不改 note 正文格式。
- Ask first: 新增索引/表、改 API 路径、加依赖。
- Never: 用 `SELECT COUNT(*)` 全表替代分页总数、删除既有回归测试。

## Success Criteria

- [x] 简报视图使用共享轮询，成功 run 无假超时。
- [x] `list` / `count` 共用过滤构造器，代码无逐行重复条件。
- [x] 相关测试与全量后端测试通过；前端 tsc/lint/build 通过。

## Out of Scope (Deferred)

- 用 FTS 替换 LIKE 搜索（需要新索引，单独评估）。
- 已读状态持久化（需要新表/字段，独立版本）。

## Open Questions

- 无。
