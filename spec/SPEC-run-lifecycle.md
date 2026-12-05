# Spec: 运行生命周期 — V1

Status: implemented (2026-12-06) — `63344fb` 进度终态归一，`920123c` 共享轮询

## Objective

异步运行的进度接口必须与前端轮询使用同一套终态语义。当前后端 `RunProgressRepository.finish()` 保存的是业务状态 `success` / `partial` / `failed` / `cancelled`，而前端 `isTerminal()` 只认 `done` / `failed` / `cancelled`：**成功或部分成功的 run 不会被判定为完成**，轮询会跑满 600 次（约 5 分钟）后误报超时。该缺陷同时存在于 AI 简报与开源周报。

同时，两处视图各自复制了 30 行轮询循环，退避、超时、取消处理的口径容易漂移。

成功标准：
1. 后端进度接口在 run 成功/部分成功时返回可判定的终态。
2. 前端两处视图共用同一个轮询函数，成功 run 在预期时间内结束，不再出现假超时。
3. run 明细里的业务状态仍为 `success` / `partial`（UI 展示语义不变）。

## Tech Stack

- Java 21 / Spring Boot 4.1.1 / SQLite（不变）
- React 19 / TypeScript / Vite（不变）
- 现有 `@Service` / `@RestController`，无新增依赖

## Commands

```bat
cd backend
.\mvnw.cmd -q "-Dtest=RunLifecycleApiTest" test
.\mvnw.cmd -q test

cd frontend
npx tsc -b
npm run build
npm run lint
```

真机验收（需本地 jar 与临时库）：

```bat
node tools\verify\review-fixes-verify.mjs http://127.0.0.1:8105
```

## Project Structure

- `backend/src/main/java/com/kb/run/RunProgressRepository.java` — 进度状态写入/读取（改动点）
- `backend/src/test/java/com/kb/briefing/RunLifecycleApiTest.java` — 异步 run 进度契约测试
- `frontend/src/api/run.ts` — 共享进度接口与轮询函数（改动点）
- `frontend/src/views/briefing/index.tsx`、`frontend/src/views/weekly/index.tsx` — 消费方

## Code Style

同包内用静态常量收敛魔法值；前端异步工具集中在 `api/`，视图只负责 UI 状态：

```ts
export async function pollRunProgress(
  module: RunModule, runId: number, isAlive: () => boolean,
  onProgress: (p: RunProgress) => void,
): Promise<RunProgress | null>
```

## Testing Strategy

- 后端集成测试：异步 run 成功后轮询进度到终态，断言终态值；失败/取消路径保持。
- 前端无单测框架，用 `tsc -b` + CDP 验收脚本确认真实 run 不再假超时。
- 变异实验：把终态归一条件反转，后端测试必须失败。

## Boundaries

- Always: 先写失败测试；行为变更不改 note 正文与 run 明细业务状态；每步原子提交。
- Ask first: 改数据库 schema、加依赖、改 CI；本轮不需要。
- Never: 删除失败测试、放宽超时掩盖问题、把 `success` 改成 `done` 存进 run 明细表。

## Success Criteria

- [x] `RunProgressRepository.finish()` 将 `success` / `partial` 归一为 `done`，`failed` / `cancelled` 原样保存。
- [x] `RunLifecycleApiTest` 新增成功路径用例并通过；全量后端测试 0 失败。
- [x] `frontend/src/api/run.ts` 提供共享轮询函数，两处视图不再各自手写 600 次循环。
- [x] CDP 验收显示成功 run 在预期时间内进入结果区，不出现「进度轮询超时」。

## Out of Scope (Deferred)

- SSE / WebSocket 推送进度（改动大，当前轮询够用）。
- 跨设备查看他人 run 进度（涉及权限模型）。

## Open Questions

- 无。终态归一放在后端、业务状态保留在 run 明细，是最小且一致的方案。
