# Capability Map: 简报 / 周报模块优化 V1

| Module id | Responsibility | Depends on |
|---|---|---|
| `run-lifecycle` | 异步运行进度终态归一、共享轮询与取消语义 | — |
| `briefing` | AI 简报：条目列表、源状态、运行历史、反馈与去重展示 | `run-lifecycle` |
| `weekly` | 开源周报：周总览、项目卡片、星增趋势、生成与取消 | `run-lifecycle` |

依赖方向：`run-lifecycle → briefing / weekly`，无环。共享契约（进度终态、轮询接口）归在 `run-lifecycle` 的 spec 中。

Build order：`run-lifecycle` → `briefing`、`weekly`（后两者可并行实施，但分别验证与提交）。

> 本轮只优化现有模块，不改 note 正文格式、不改数据库 schema、不新增依赖。历史周/历史简报不回填。
