# Spec: 开源周报内容模板 V2（按普通人疑问排序）

Status: implemented (2026-12-16) — 字段抽取 / 8 节模板 / 教程降级 / 视图标签均已落地并验证

## 1. Objective

把开源周报项目内容从「技术说明/安装指南」改为「普通人按疑问顺序阅读」的 8 节模板。读者是不一定写代码的人：运营、行政、小老板、想省时间的人。

成功标准：
- 每个项目笔记和周报视图都按下面 8 节顺序呈现，标题与语义严格一致。
- 每节只回答一个疑问，不把安装教程顶到主叙事前面。
- 三个 README 里没有、必须靠额外判断的字段自动生成：成品演示、前置知识、术语大白话。
- go-view 作为示范 fixture，输出与用户给的示例结构一致。

## 2. 新模板（唯一真源）

1. **一句话场景**（不是一句话价值）：谁，在什么情况下，用它解决什么具体麻烦。
2. **成品长什么样**：截图 / GIF / 在线 demo 链接；没有就写「暂无演示，仅有代码」。
3. **它替你省掉什么**：用「不用它你会怎么做」对比，而不是罗列功能。
4. **你需要付出什么**：前置知识（要不要会编程）｜预计上手时间｜花钱吗｜要自己跑命令吗。
5. **不适合谁**：反向筛选，不是「适合谁」。
6. **同类替代**：不想用它还能看哪两个。
7. **想动手再看（折叠区）**：安装、跑通、踩坑。现模板的「傻瓜教程」整体降级到这里，并标注「本节仅给打算自己部署的人」。
8. **技术栈与仓库信息（折叠区）**：Vue3/TS4/Vite2 这类信息放最后。

旧模板的 `## 0. 这是什么东西`…`## 5. 想继续深入` 不再作为主叙事；其命令与踩坑内容整体迁移到第 7 节。

## 3. go-view 示范（验收基准）

- 一句话场景：不会写代码的运营/行政/小老板，需要做一张「销售数据大屏」放进周会 PPT 或挂在办公室电视，Excel 做不出那种效果，找外包要几千块；GoView 像搭积木一样拖拽图表，不写代码拼出来。
- 成品长什么样：在线 demo `https://www.mtruning.club/`；README 有文档与演示入口；SaaS 是否免费/需注册标【待核实】。
- 替你省掉什么：不用它 → Excel 画图→截图→贴 PPT，改数字重来，或找前端外包按「大屏」报价；用它 → 图表是组件，拖进去连数据改样式，改数字实时刷新。对比对象是「几千块和那几天」。
- 你需要付出什么：前端基础（Vue3 项目需自己部署）；纯拖拽零代码，但跑起来要命令行；开源版免费，SaaS 收费待核实；下载源码自己部署，不是点开即用。
- 不适合谁：完全不想碰命令行的人；需要复杂交互、非标准图表的人。
- 同类替代：DataV、积木报表、FineReport，各自免费版边界【待核实】。
- 折叠区：安装/跑通/踩坑；保留「README 没给命令」「先跑示例再改」「报错搜 Issues」三条。
- 技术栈：Vue3 + TypeScript4 + Vite2 + NaiveUI + ECharts5；16.5k 星；`https://gitee.com/dromara/go-view`。

## 4. 三个新增生成字段

| 字段 | 抽取来源 | 兜底 |
|---|---|---|
| 成品演示链接/截图 | 仓库 homepage、demo 字段、README 首屏图片 | 显式写「暂无演示，仅有代码」；禁止用技术描述填空 |
| 前置知识判定 | package.json / 构建步骤 / README 是否有「需 Node 环境」字样 | 自动打标签：零代码可用 / 需部署 / 需开发；判不出写「需自行确认」 |
| 术语大白话 | README/技术栈中的跨专业术语 | 用项目术语词典解释；词典没有就保留术语并加一句话解释，不编造能力 |

## 5. Tech Stack

Java 21 / Spring Boot 4.1.1；React 19 + TypeScript；SQLite；无新增依赖。

## 6. Commands

```bat
cd backend
.\mvnw.cmd -q "-Dtest=WeeklyNoteContentTest,RepoTutorialTest,WeeklyTemplateFieldsTest" test
.\mvnw.cmd -q test

cd frontend
npx tsc -b
npm run build
npm run lint
```

真机验收：`node tools\verify\weekly-template-verify.mjs http://127.0.0.1:8105`

## 7. Project Structure

- `backend/src/main/java/com/kb/weekly/WeeklyNoteContent.java` — 新 8 节渲染（改动点）
- `backend/src/main/java/com/kb/weekly/RepoTutorial.java` — 教程降级为第 7 节折叠内容（改动点）
- `backend/src/main/java/com/kb/weekly/WeeklyTemplateFields.java`（新增）— 演示链接、前置知识、术语解释的抽取纯函数
- `backend/src/main/resources/weekly-glossary.txt`（新增）— 术语大白话词典
- `backend/src/test/java/com/kb/weekly/WeeklyTemplateFieldsTest.java`（新增）
- `frontend/src/views/weekly/WeeklyOverview.tsx` / `index.tsx` — 视图文案从「一句话价值」改为「一句话场景」，折叠区保持
- `tools/verify/weekly-template-verify.mjs`（新增）

## 8. Code Style

每节都是结构化数据，视图只渲染；拿不到就写明确兜底句，不留空、不编造。

```java
public record WeeklyTemplate(String scene, String demo, String saved, String cost,
        String notFor, List<String> alternatives, String handsOn, String tech) {}
```

折叠区用原生 `<details>`；术语解释用 `<abbr title="大白话">`，不拼 HTML。

## 9. Testing Strategy

- `WeeklyTemplateFieldsTest`：演示链接抽取/兜底、前置知识三档判定、术语解释命中与未命中。
- `WeeklyNoteContentTest`：8 节顺序与标题断言；旧 0–5 节不再作为主标题。
- `RepoTutorialTest`：教程内容进入第 7 节折叠，命令仍摘自 README，不编造。
- go-view fixture：用用户给的示范文本断言关键句存在。
- CDP：周报页面 8 节可见、折叠区默认关闭、console 0。

## 10. Boundaries

- Always: RED→GREEN；无事实写兜底句；每步原子提交。
- Ask first: 历史周报回填、新依赖、外部 AI provider。
- Never: 编造演示链接/价格/收费状态；把安装命令放到主叙事前；把「待核实」写成确定结论。

## 11. Success Criteria

- [x] 8 节顺序、标题、语义与本文一致，go-view 示范输出符合用户示例。
- [x] 三个新字段有单测与真实数据验证，抽不到时兜底明确。
- [x] 术语有大白话解释，跨专业读者能读懂。
- [x] 后端全量测试、前端门禁、CDP 验收通过。

## 12. Out of Scope (Deferred)

- 历史周报笔记回填（需要批量重写，单独确认）。
- SaaS 收费状态实时探测（只标【待核实】）。
- 英文模板。

## 13. V2 后续 7 项优化（2026-12-16 实施）

1. 阅读态 `<details>` 用 CodeMirror StateField 渲染为原生可折叠组件，编辑态仍保留原文；解决「折叠区只是源码标签」的问题。
2. 网页卡片的「一句话场景」改用 API 的 `scene` 字段（来自项目结构化字段），不再复用旧 `editorial.essence`。
3. `scene` / `saved` / `notFor` 优先从 README 的「使用场景 / 替代 / 不适合」段落抽取；抽不到写「README 未提供具体场景」，不再用模板句伪装项目洞察。
4. 术语词典未命中时输出「术语（释义待补）」，明确缺口而非编造解释。
5. 演示链接支持 README 的 `homepage` / 官网 / 项目主页 / 首屏图片；**GitHub/Gitee API 的 homepage 字段仍未接入**（WeeklyRepo 没有该字段，改动面较大，留作后续）。
6. 同类替代优先抽 README 的 Alternatives 段；无证据时静态候选加【待核实】。
7. 上手时间从 README 命令推断（docker → 5–10 分钟，npm → 10–20 分钟），并标注「推断」。

视觉对照：`docs/images/weekly-template-before/` 与 `docs/images/weekly-template-after/`（由 `tools/verify/weekly-visual-capture.mjs` 生成）。

## 14. Open Questions / Assumptions

1. 假设新模板**写进周报笔记正文**（你明确要求“内容格式更改”，覆盖之前“正文格式冻结”的约定）；段落标题将按新 8 节定义。若仍需保留旧正文结构，请纠正，改为只改视图。
2. 假设历史周报不回填，仅新生成内容用 V2。
3. go-view 示范作为单元测试 fixture，并用于真机验收。
