# Spec: 面向马斯克团队的「专业编辑整理稿」查阅体验 — V1

Status: implemented (2026-12-13) — SourceHighlights / EditorialVoice / API 字段 / 三类视图均已落地并验证

来源：已确认意图（2026-12-13，`interview-me`）。目标读者为马斯克团队，中文界面/正文，只读查阅，不引入真人协作。

## 1. Objective

把橙知从「个人笔记式展示」升级成「专业编辑整理稿」的观感与信息密度，让团队打开简报/周报/笔记就能：

1. 一眼看到**一句话重点**（编辑按语），
2. 看到**原文圈点**（关键数字、专名、原句、来源），
3. 随时核对**出处**（打开原文）。

成功标准：
- 简报/周报/笔记三类视图都有统一的「编辑按语 + 原文圈点」体验，中文表达专业但不端着。
- 按语内容由系统规则生成，**不编造事实**，数字/URL/专名/否定与原文字段一致。
- 批语**只在网页视图展示**，不写进笔记正文；note 段落结构与标题冻结。
- 不使用 `kb.ai.provider`，不新增依赖、不新增表、不做权限/登录协作。

## 2. Tech Stack

Java 21 / Spring Boot 4.1.1 / SQLite；React 19 + TypeScript + Vite + CodeMirror 6；无新增依赖。

## 3. Commands

```bat
cd backend
.\mvnw.cmd -q "-Dtest=EditorialVoiceTest,FidelityGuardTest,ProseHumanizerTest" test
.\mvnw.cmd -q test

cd frontend
npx tsc -b
npm run build
npm run lint
```

真机验收（隔离数据目录 + 临时 jar）：

```bat
node tools\verify\editorial-review-verify.mjs http://127.0.0.1:8105
```

## 4. Project Structure

新增/改动落点：

- `backend/src/main/java/com/kb/common/EditorialVoice.java` — 系统编辑按语生成器（规则，纯函数）
- `backend/src/main/java/com/kb/common/SourceHighlights.java` — 原文圈点抽取（数字/专名/URL/关键句）
- `backend/src/test/java/com/kb/common/EditorialVoiceTest.java`、`SourceHighlightsTest.java`
- `frontend/src/components/EditorialBrief.tsx` — 统一「按语 + 圈点 + 来源」展示组件
- `frontend/src/components/SourceMark.tsx` — 原文圈点高亮/定位
- `frontend/src/views/briefing/ItemsPanel.tsx` — 简报卡片/抽屉接入
- `frontend/src/views/weekly/WeeklyOverview.tsx`、`frontend/src/views/weekly/index.tsx` — 周报 Top3/卡片/抽屉接入
- 笔记阅读区（`AppShell` / `MarkdownEditor` 阅读态外壳）— 顶部按语条，不写正文
- `frontend/src/styles/views-admin.css`、`views-weekly.css`、`views-core.css`
- `tools/verify/editorial-review-verify.mjs`

## 5. Code Style

按语与圈点都必须是结构化数据，视图只渲染；拿不准就留空，不猜：

```java
public record EditorialNote(String essence, List<String> citedFacts,
        List<String> sourceLinks, boolean fromSource) {}

/** 输入已经是结构化字段，只做整理与保真校验，不发明事实。 */
public static EditorialNote compose(String summary, List<String> keyPoints,
        String why, List<String> sourceLinks)
```

前端组件保持组合式、无配置巨参：

```tsx
<EditorialBrief essence={...} facts={...} sources={...} onOpenSource={...} />
```

## 6. Testing Strategy

- **单测**：`EditorialVoiceTest` 覆盖「数字/URL/专名保真」「无原文时留空」「不生成编造句」；`SourceHighlightsTest` 覆盖数字、英文专名、URL、中文关键句抽取。
- **契约**：复用 `FidelityGuardTest`、`ProseHumanizerTest`，确保新增按语仍走事实闸门。
- **CDP**：`editorial-review-verify.mjs` 检查简报/周报/笔记三类页面均出现按语与圈点、来源链接可点、console 0；320/375/768/1440 四断点无横向溢出。
- **变异实验**：删掉按语的保真校验后，对应单测必须失败。

## 7. Boundaries

- Always: RED→GREEN；按语只读展示；事实锚点用 `FidelityGuard`；每步原子提交。
- Ask first: 新增表/字段、启用 AI provider、改 CI、写进 note 正文。
- Never: 编造数字、来源、引语；把"可能"写成确定；改 note 段落结构；做登录/权限/真人评论。

## 8. Implementation Outline（按依赖顺序）

1. **基础层**：`SourceHighlights` 从原文/结构字段抽数字、专名、URL、关键句；`EditorialVoice` 组合按语（一句话 + 2–4 条圈点 + 来源），经 `FidelityGuard` 校验。
2. **简报接入**：卡片/抽屉展示按语与圈点；来源链接沿用 `sourceLinks` 与原文 URL；要点仍可折叠。
3. **周报接入**：Top3 解读改为编辑按语格式；项目卡片按语来自 `weeklyStars/rank/theme`；教程保留 README 原文命令，圈点标注来源。
4. **笔记接入**：阅读态顶部按语条由 `excerpt` + `backlinks` + `tags` 生成；正文中数字/URL/专名做轻量高亮（Decoration 层，不改文档字节）。
5. **统一组件与响应式**：抽 `EditorialBrief` / `SourceMark`，四断点验证，键盘可达。

## 9. Success Criteria

- [x] 三类视图均有按语与圈点，中文表达专业、无 AI 套话。
- [x] 按语中的数字/URL/专名与源字段一致；变异实验证明校验有效。
- [x] note 正文字节与段落结构未变；不新增表/依赖；provider 保持 none。
- [x] 后端全量测试、前端门禁、CDP 四断点验收通过。

## 10. Out of Scope (Deferred)

- 英文/中英对照界面（用户已确认中文）。
- 真人登录、权限、协作评论/批语。
- 按语写进笔记正文或导出文件。
- 新增数据库表/字段与 AI provider 启用。

## 11. Open Questions

- 无。意图已逐条确认（Outcome / User / Why now / Success / Constraint / Out of scope）。
