# VERIFY.md — 端到端验收规格与证据

> ⚠️ **本文件为恢复期历史记录，以下结论可能过时**（2026-10-28 加注）。
>
> 本文记录的是 2026-10-16 ~ 10-25 恢复期各轮验收的**当时**结论。已知至少以下三类已与当前代码不符，**不得直接引用为当前事实**：
>
> 1. **测试数量**：文中出现 159（21 个测试类）/ 233 / 242 等多种口径；当前实测为 **54 个测试类 / 331 个 @Test**。
> 2. **启动 DDL 条数**：文中写「29 条（原 26 + 简报表 3）」；当前 `SchemaMigrator` 追加 **6** 张表，合计 **32** 条（见 `SCHEMA.md` §5.5）。
> 3. **手册截图存缺**：第七轮称「9 张截图丢失且不可恢复」；当前 `docs/使用手册.md` 引用的 19 张图片**全部存在**（含 `20-关系图.png`）。
>
> 需要当前事实时，以**代码 + 本轮实测**为准；本文件只用于回溯「当时为什么这么改」。

> 验收由 Lead 主导。执行者可以是验证 teammate，但**结论必须由 Lead 复核**。
> 每条都必须留下「真实命令 + 真实输出」，禁止只写「已验证通过」。

## 0. 环境与代号

| 项 | 值 |
|---|---|
| 服务地址 | `http://127.0.0.1:8080` |
| 数据目录 | `data/kb.db`、`data/uploads/` |
| 用户 A | 首个注册用户，应为 `admin` |
| 用户 B | A 创建或邀请注册的第二个用户，`member` |
| Cookie | `KB_SESSION` |

**证据纪律**：每条用 `[PASS]` / `[FAIL]` 标注，FAIL 必须附原始报错。禁止把「代码看起来对」当作通过。

---

## A. 构建与启动

| # | 步骤 | 预期 |
|---|---|---|
| A1 | `cd backend; .\mvnw.cmd -B -DskipTests package` | BUILD SUCCESS，产出可执行 jar |
| A2 | `.\mvnw.cmd -B test` | 全部通过，0 failures / 0 errors |
| A3 | 启动服务 | 日志无 ERROR，监听 8080 |
| A4 | `GET /api/health` | 200，`{"status":"ok","db":"ok"}` |

## B. 认证与授权

| # | 步骤 | 预期 |
|---|---|---|
| B1 | 空库首次注册 | 201，`role=admin`，免邀请码 |
| B2 | 错误密码登录 ×5 后再试 | 第 6 次 429 |
| B3 | 正确密码登录 | 200 + `Set-Cookie: KB_SESSION`，Cookie 带 `HttpOnly` 与 `SameSite=Lax` |
| B4 | 带 cookie `GET /api/auth/me` | 200，返回本人信息 |
| B5 | 不带 cookie `GET /api/notes` | 401 |
| B6 | B 用户访问 `/api/admin/users` | 403 |
| B7 | 登出后再 `me` | 401 |

## C. 目录树

| # | 步骤 | 预期 |
|---|---|---|
| C1 | 建根目录「技术」「生活」 | 201，`GET /api/folders` 树里出现 |
| C2 | 在「技术」下建子目录「Java」 | 嵌套结构正确，`parentId` 正确 |
| C3 | 重命名「生活」→「日常」 | 200，树里更新 |
| C4 | 把「技术」移进自己的子目录「Java」 | **400**（禁止成环） |
| C5 | 删除「技术」 | 该目录 + 子目录「Java」+ 其中笔记全部进入回收站 |

## D. 笔记 CRUD 与版本

| # | 步骤 | 预期 |
|---|---|---|
| D1 | 新建笔记（含 Markdown 正文） | 201，`version=1` |
| D2 | 再次 `PATCH` 修改正文 | `version` 自增为 2；`GET /versions` 能查到 v1 的**旧内容** |
| D3 | 修改后回滚到 v1 | 正文恢复为 v1 内容，且**产生一个新版本**（当前内容不丢） |
| D4 | 仅改 `isFavorite` | `version` **不变**（收藏不入版本） |
| D5 | `excerpt` 自动生成 | 非空，且已剥离 Markdown 语法 |
| D6 | `GET /api/notes` 列表 | 不返回 `content` 字段（省流量） |

## E. 中文全文搜索（本项目的核心技术点）

| # | 步骤 | 预期 |
|---|---|---|
| E1 | 正文写入「今天天气很好，适合出去散步」，搜 `天气`（**2 字**） | 命中该笔记 |
| E2 | 搜 `散步` | 命中 |
| E3 | 搜 `气很`（跨词子串） | 命中 |
| E4 | 搜 `今天天气` | 命中 |
| E5 | 中英混合：正文含「Spring Boot 学习笔记」，搜 `Boot` / `spring`（大小写） | 均命中 |
| E6 | 搜一个不存在的词 | 0 条，不报错 |
| E7 | 含 `"` 等特殊字符的查询（如 `天气"`） | 不报 500（FTS5 语法注入被正确转义） |
| E8 | 改正文后搜**旧词** | 不再命中（说明 `search_blob` 与索引同步更新） |
| E9 | 搜**新词** | 命中 |
| E10 | `highlight` 字段 | 含 `<em>` 标记，且是**原始中文**（汉字之间没有多余空格 —— 不得用 `snippet()`） |
| E11 | 删除笔记后搜该词 | 不再命中（软删除必须被过滤） |
| E12 | 索引健康用 **MATCH** 判定：**硬删**一篇笔记后，搜其独有词 0 命中；且 `INSERT INTO notes_fts(notes_fts) VALUES('integrity-check')` 不报错 | 通过。⚠️ **不得用 `COUNT(*) FROM notes_fts` 判定** —— external content 表返回的是内容表行数，索引被抹掉后依然不变（见 SCHEMA §2 陷阱说明） |

## F. 标签

| # | 步骤 | 预期 |
|---|---|---|
| F1 | 建标签「Java」「笔记」 | 201 |
| F2 | 同名标签重复创建 | 409 |
| F3 | `PUT /api/notes/{id}/tags` 设置 `["Java","新标签"]` | 「新标签」自动创建并关联 |
| F4 | `GET /api/tags` | `count` 正确反映未删除笔记数 |
| F5 | 按标签筛选笔记列表 | 结果正确 |
| F6 | 删标签 | 关联解除，笔记仍在 |

## G. 附件上传（公网场景，安全项必查）

| # | 步骤 | 预期 |
|---|---|---|
| G1 | 上传 PNG | 201，返回 `url`；`GET` 该 url 能取回**字节一致**的文件 |
| G2 | 上传 25 MB 文件 | 413 |
| G3 | 上传 `.exe` | 415 |
| G4 | 上传名为 `../../evil.png` 的文件 | 落盘在 `data/uploads/{spaceId}/` 内，**没有逃逸**；磁盘上无 `evil` 越界写入 |
| G5 | 上传含 `<script>` 的 SVG | 返回时 `Content-Disposition: attachment`（不被浏览器当页面渲染） |
| G6 | 用户 B 用 A 的附件 id 请求 | 404 或 403，**不得返回字节** |

## H. 双向链接

| # | 步骤 | 预期 |
|---|---|---|
| H1 | 笔记 X 正文写 `[[笔记 Y]]`，Y 已存在 | `GET /api/notes/X/links` 的 `resolved` 含 Y |
| H2 | X 写 `[[还不存在的笔记]]` | 出现在 `dangling` |
| H3 | `GET /api/notes/Y/backlinks` | 含 X |
| H4 | 把 X 正文里的链接删掉 | 反链消失（`links` 行被正确重建） |
| H5 | 把链接重命名为 `[[笔记 Z]]` | 反链从 Y 转到 Z |

## I. 回收站

| # | 步骤 | 预期 |
|---|---|---|
| I1 | 删笔记 | 出现在 `GET /api/trash`；`GET /api/notes` 与搜索里**都消失** |
| I2 | 恢复 | 笔记回来，**标签仍在** |
| I3 | 彻底删除 | 从回收站消失；`note_versions`/`note_tags` 级联清掉 |
| I4 | 清空回收站 | 返回删除计数，回收站变空 |

## J. 导入导出

| # | 步骤 | 预期 |
|---|---|---|
| J1 | `GET /api/export/notes/{id}.md` | 返回 Markdown，文件名与标题一致，中文文件名不乱码 |
| J2 | `GET /api/export/all` | 返回可打开的 ZIP，含 `notes/**.md`、`attachments/`、`manifest.json` |
| J3 | 导入 3 个 `.md` | `imported=3`，标题取自文件名或 front matter |
| J4 | 导入含 `title`/`tags` front matter 的 md | 标题与标签被正确采用 |
| J5 | 导入一个 ZIP | 全部条目导入 |
| J6 | 导入**恶意 ZIP**（含 `../../evil.md` 条目） | 被拒绝或安全落在目标目录内，**无越界写入**（Zip Slip） |
| J7 | 导入 1 个语法损坏的 md | 计入 `errors`，**不影响其余文件导入** |

## K. 统计与最近

| # | 步骤 | 预期 |
|---|---|---|
| K1 | `POST /api/notes/{id}/view` 后 `GET /api/recent` | 含该笔记 |
| K2 | `GET /api/stats` | 各计数与库中实际行数一致；`dailyCreated` 恰为 14 天且无数据日补 0 |

## L. 多用户空间隔离（安全核心）

| # | 步骤 | 预期 |
|---|---|---|
| L1 | B 用 A 的笔记 id `GET /api/notes/{id}` | 404（**不得返回内容，也不得泄露"存在"**） |
| L2 | B `PATCH`/`DELETE` A 的笔记 | 404 |
| L3 | B 读 A 的目录树 | 看不到 A 的目录 |
| L4 | B 搜 A 笔记里的**独有词** | 0 条 |
| L5 | B 的 `GET /api/trash` | 看不到 A 的回收站 |
| L6 | 直接查库：所有业务表都有 `space_id` 且查询均带该条件（代码走查） | 无裸查询 |

## M. 公网暴露加固

| # | 步骤 | 预期 |
|---|---|---|
| M1 | 未登录访问任意 `/api/**`（除 health/login/register） | 401 |
| M2 | 笔记正文写 `<script>alert(1)</script>`，前端渲染 | 被 DOMPurify 净化，不执行 |
| M3 | 笔记正文写 `<img src=x onerror=alert(1)>` | 不执行 |
| M4 | 登录接口对不存在 / 存在用户名的响应时间 | 差异不显著（防枚举） |
| M5 | 5xx 响应体 | 不含 Java 堆栈或 SQL 语句 |
| M6 | 静态资源与 API 的路径穿越（`/api/../`、`%2e%2e`） | 400/404，不泄露文件 |

## N. 持久化

| # | 步骤 | 预期 |
|---|---|---|
| N1 | 建笔记 → 停服务 → 起服务 | 笔记、标签、目录、附件都在 |
| N2 | 重启后搜索仍工作 | 命中一致 |
| N3 | 上传的文件在 `data/uploads/` 磁盘上真实存在 | 是 |

## O. 公网访问

| # | 步骤 | 预期 |
|---|---|---|
| O1 | `cloudflared` 隧道起来 | 输出一个 `https://*.trycloudflare.com` 地址 |
| O2 | 从该公网地址访问登录页 | 200，页面正常 |
| O3 | 从公网地址登录并建一条笔记 | 成功 |
| O4 | 公网地址登录失败限流 | 429 生效（说明防护在隧道后依然作用） |

---

## 技术债与已接受的已知限制

> 这些是**有意识接受的**，不是遗漏。每条都写了「为什么不现在做」。

| # | 项 | 影响 | 为什么不修 |
|---|---|---|---|
| 1 | 标签写入有两份 SQL（`ioport.ImportRepository` vs `tag.TagRepository`） | 无 —— 已逐条核对语义等价（同默认色 `#6b7280`、同 NOCASE 唯一约束） | 为消除这点重复去改已被 138 个测试覆盖的写入路径，收益不抵回归风险 |
| 2 | 笔记写入有两份 SQL（`ImportRepository.insertNote` vs `NoteRepository.insert`） | 无 | 导入需要 note 模块没有的能力：目录按需创建、**per-file 事务边界**、单文件失败不影响其余。硬合会把容错语义耦合进正常写入路径 |
| 3 | `excerpt`、标题上限、标签名约束曾与 note 模块漂移 | **曾是真缺陷，已修**（改为复用 `com.kb.note.Excerpt.of`，上限对齐 512，标签名补 ≤64 与去重） | —— |
| 4 | 首个用户判定是 count-then-insert | 空库上**并发**注册理论上可能都成为 admin | 触发窗口只有首次启动的毫秒级；修它要 `BEGIN IMMEDIATE`，复杂度不划算 |
| 5 | 登录限流状态在内存 | 重启清零 | 单实例部署可接受；多实例需新表，SCHEMA 未定义 |
| 6 | 未启用 CSRF token | 靠 `SameSite=Lax` + 变更操作全用 POST/PATCH/DELETE 缓解 | 零构建 SPA 要拿 token 需补契约；跨站最多触发一次 `export` 审计日志，不改用户数据 |
| 7 | 上传无真实百分比进度条 | 只有不确定进度条 | 需把 `api.js` 从 fetch 换成 XHR 并改共享文件 |
| 8 | `favorites.js`/`recent.js` 与 `notes.js` 约 30 行列表渲染重复 | 无 | 抽取需改动已验收的 1196 行 `notes.js`，YAGNI |
| 9 | `versions` 的 diff 是自写 LCS，>40 万格降级为逐行对齐 | 超长文档 diff 精度下降 | 不引第三方 diff 库以保持零构建 |
| 10 | 预览滚动同步是单向（textarea → 预览）且按比例 | 长代码块处有偏差 | 双向同步需光标映射，复杂度高、收益低 |
| 11 | 代码高亮是自写轻量规则 | 未知语言不着色，>60KB 跳过 | 可换本地 highlight.js，暂不需要 |
| 12 | `SearchText.isHan` 不含日文假名与谚文 | 日/韩文检索会退化为整串 token | 本知识库定位是中文个人库；扩展只需改一个方法 |
| 13 | `/api/health` DB 探测失败返回 200 + `degraded` | 监控需读 body 而非状态码 | 保持 200 便于探活，已写入 API.md |
| 14 | 无视觉回归（无截图比对） | 观感问题不会被自动发现 | 全部验收是行为级断言；观感需人工看一眼（见下） |

**需要人眼确认的一项**：深色主题、窄屏折叠、左栏拖拽调宽的观感未经自动断言覆盖，建议使用者首次启动时确认一下。

---

## 最终结论

**执行时间**：2026-10-16 01:45–02:00（+08:00）
**执行者**：Lead（调度 Agent）。所有结果均由 Lead 在**代码冻结后**独立复跑，不采信子代理的自我陈述。

### 结果总览

| 层 | 检查项 | 结果 |
|---|---|---|
| 后端单元/集成测试 | 159（21 个测试类） | **159 / 0 失败 / 0 错误** |
| A 构建与启动 | `clean package` + health | **PASS** |
| B 认证与授权 | 11 | **11 / 0** |
| C 目录树 | 8 | **8 / 0** |
| D 笔记 CRUD 与版本 | 13 | **13 / 0** |
| E 中文全文搜索 | 16 | **16 / 0** |
| F 标签 | 7 | **7 / 0** |
| G 附件与上传安全 | 8 | **8 / 0** |
| H 双向链接与反链 | 6 | **6 / 0** |
| I 回收站 | 7 | **7 / 0** |
| J 导入导出 | 9 | **9 / 0** |
| K 统计与最近 | 5 | **5 / 0** |
| L 多用户空间隔离 | 6 | **6 / 0** |
| M 公网暴露加固 | 7 | **7 / 0** |
| N 重启持久化 | 10 | **10 / 0** |
| O 公网隧道端到端 | 11 | **11 / 0** |
| 前端核心视图（真浏览器） | 92 + 72 + 7 | **171 / 0** |
| 前端管理视图（真浏览器） | 134（mock）+ 36（真后端） | **170 / 0** |
| **合计** | **624 项** | **失败 0** |

复现命令：

```powershell
# 后端：构建 + 全量测试
cd backend; .\mvnw.cmd -B clean package
# 起服务（空库）
java -jar target\knowledge-base-0.0.1-SNAPSHOT.jar
# 端到端 A~M（--fresh 表示空库，会验证「首个用户即管理员」）
<python> -X utf8 tools\verify\e2e-acceptance.py http://127.0.0.1:8080 --fresh
# 持久化 N（先重启服务）
<python> -X utf8 tools\verify\n_state.py data\kb.db
<python> -X utf8 tools\verify\n_api.py http://127.0.0.1:8080 <user> <pass>
# 公网 O（先运行 scripts\start-public.cmd -SkipApp 并取出地址）
<python> -X utf8 tools\verify\o_public.py <https://xxx.trycloudflare.com> <user> <pass>
# 前端两套真浏览器验收
node tools\verify\frontend-core\run-mock-suite.mjs
powershell -File tools\verify\frontend-admin\verify.ps1
powershell -File tools\verify\frontend-admin\verify.ps1 -Backend http://127.0.0.1:8080 -User <u> -Password <p>
```

### 验收中发现并修复的真实缺陷

| # | 缺陷 | 后果 | 如何发现 |
|---|---|---|---|
| 1 | **导入的笔记 `[[链接]]` 全部丢失** —— `ImportService` 直接用 SQL 写 `notes`，未调用 `LinkService.rebuild` / `backfillDangling` | 导入内容的**反链功能静默失效**，其它笔记也引用不到它们 | Lead 跨模块审查（grep 发现 ioport 从不引用 LinkService）。**mock 测试永远抓不到这类跨模块缺口** |
| 2 | **`is_pinned` 是死功能** —— schema 有列、PATCH 接受、前端有入口，但列表排序完全无视它 | 用户点「置顶」看不到任何效果 | 子代理回报「契约未定义所以不做」，被 Lead 判定为死功能而非可选项 |
| 3 | **JSON 请求体无大小上限** —— Tomcat 的 `maxPostSize` 只管表单编码 | 公网暴露下带超大 body 的请求可打满内存（DoS） | Lead 从「公网暴露」需求反向推导出的缺口 |
| 4 | **chunked 传输绕过体积限制** —— 计数分支抛出的异常被 MVC 通用处理器当成「坏 JSON」回 400 | 413 防护对**未知长度**请求失效 | **只有真机 `curl` chunked 能暴露**：MockMvc 会补 Content-Length，测试一直走声明长度分支，计数分支从未被覆盖 |
| 5 | **`register` 不下发会话** 与前端「注册即登录」的假设冲突 | 注册后进主界面立即被 401 踢回登录页 | 前端子代理的真后端联调（21/21 中抓到） |
| 6 | **恢复子目录会留下「存活目录挂在已删父目录下」** | 该子树不可见，且对已删父目录执行清空回收站时 `ON DELETE CASCADE` 会**连带删掉存活数据** | 实现者推导出的数据丢失路径，已固化进 SCHEMA §3 |
| 7 | **契约缺口 6 处**（`ErrorCode` 缺 405、`/links` 与 `/recent` 结构未定义、`folderId` 无「未分类」语义、导入标题优先级描述与实现不符、`skipped`/`errors` 口径未定） | 前后端各自发明字段名 → 集成失败 | Lead 逐条裁定并固化进 `docs/API.md`（共 10 处 v1 修订） |

### Lead 自身的失误（记录在案）

验收脚本第一版有 **3 处误判**，全部由 Lead 在核对证据时发现并修正：

1. **E8 误判**：测试笔记**标题**里含「天气」，改正文后搜「天气」仍命中 —— FTS 索引的是 `title + content`，这是**正确行为**；是断言写错。
2. **J7 误判**：用 `\xff\xfe` 开头构造「非法 UTF-8」文件，结果被服务端 **BOM 感知地按 UTF-16LE 正确解码**并成功导入；服务端比测试预期更聪明。
3. **O5 误判**：把随机用户名写在循环**内部**，6 次尝试用了 6 个不同用户名；而限流是**按用户名**计数的（这正是防「拿别人用户名锁账号」的设计）。

三条均在修正测试后复测通过。**教训：验收脚本本身也需要被怀疑** —— 它与被测代码出自同一批作者，会共享同样的错误假设。

### 遗留风险

1. **无视觉回归**：全部为行为级断言（DOM + HTTP + 数据库）。深色主题、窄屏折叠、拖拽调宽的**观感未经自动验证**，建议首次启动时人眼确认。
2. **`cloudflared` 临时地址每次重启都会变**，不是固定域名；要固定域名需 Cloudflare 账号 + 自有域名。
3. **登录限流状态在内存**，重启清零；多实例部署需新表。
4. **未启用 CSRF token**，靠 `SameSite=Lax` + 变更操作全用 POST/PATCH/DELETE 缓解（详见 API.md §0.2）。
5. **`excerpt` 曾有两份实现**，已统一为 `com.kb.note.Excerpt.of`；但 `ioport` 仍自行写 `notes` 行（架构耦合见技术债 §2）。
6. **首次注册的并发竞态**：空库上两个并发注册理论上都可能成为 admin（窗口为毫秒级）。
7. **限流按用户名而非按 IP**：攻击者仍可对大量不同用户名尝试（受 BCrypt 成本限制）。单用户场景可接受。
8. 其余见上方「技术债与已接受的已知限制」14 条。

---

# 第二轮验收：前端 React 全量重构（2026-10-16 18:xx）

**背景**：用户要求把原型扩成完整应用 —— 11 个视图、Typora 式单栏编辑、四断点响应式、图文手册。
**执行者**：Lead。所有结果均在**代码冻结后**由 Lead 独立复跑，不采信子代理自述。

## 结果总览

| 层 | 检查项 | 结果 |
|---|---|---|
| 后端测试（21 个类） | 162（+3 并发回归） | **162 / 0 失败** |
| A–M 全量 API 契约（对全新空库） | 103 | **103 / 0** |
| 核心编辑器 + 外壳（真浏览器，根路径） | 29 | **29 / 0** |
| 逐视图内容（11 个视图，真外壳） | 13 | **13 / 0** |
| 响应式四断点 × 11 视图 | 95 | **95 / 0** |
| 并发写（20 / 30 / 50 并发） | 3 轮 | **全 201，无 500** |
| **合计** | **405 项** | **失败 0** |

## 第二轮修掉的两个真实缺陷

| # | 缺陷 | 后果 | 如何发现 |
|---|---|---|---|
| 1 | **并发写 500**：WAL 下 `BEGIN`（DEFERRED）让事务「先读快照再升级写锁」，撞 `SQLITE_BUSY_SNAPSHOT`，而该错误**规范要求立即返回、`busy_timeout` 无效** | 20 并发写 → **15 个 500**（75% 失败率）。公网多用户同时保存必然命中 | 子代理实测发现 → Lead 用自写探针独立复现 `{201:5, 500:15}` → 定位到 `SqliteDataSource` 的事务起始模式 → 改 `transaction_mode=IMMEDIATE` 后 20/30/50 并发全绿 |
| 2 | **搜索高亮 XSS**：服务端转义过的 `&lt;img onerror=…&gt;` 经 DOMParser 解码成文本、再拼回 `innerHTML` 会**复活成真标签** | `onerror` 真的执行（实测 `window.__xssTitle=1`） | 实现者自查发现 → Lead 裁定**从结构上消除该类别**（改为构建 React 元素，全仓不再有任何 `innerHTML` 用法），而非继续修补净化器 |

## 响应式验收细节（新增的硬要求）

在 **真实触摸模拟**（`Emulation.setTouchEmulationEnabled` + `mobile:true`，并在测量前断言 `matchMedia('(pointer: coarse)').matches === true`）下实测：

| 断点 | 侧栏行为 | 横向溢出 | 触摸目标 |
|---|---|---|---|
| 桌面 1440×900 | 常驻 288px，可收起为窄轨 | 0px | — |
| 笔记本 1180×800 | 常驻 240px，可收起 | 0px | — |
| 平板 900×700 | **抽屉**（`left -240 → 0`，带遮罩） | 0px | — |
| 手机 390×844 | **抽屉全宽**（`left -390 → 0`） | 0px | **34 个全部 ≥44×44** |

## 第二轮 Lead 自身的失误（记录在案）

这轮我犯了 **7 次测试误判**，全部由自己在核对证据时发现并修正：

1. **触摸模拟用错 API**：`Emulation.setEmulatedMedia` **模拟不了 `pointer`/`hover` 特性**，`matches` 恒为 false → 量到的是桌面尺寸，报出「18/34 偏小」的假缺陷。改用真实触摸模拟后全部达标。
2. **侧栏开关点错按钮**：正则在**离屏抽屉内部**先匹配到「收起左栏」（`left: -46`），点了个不在屏幕上的按钮 → 误报「开关无效」。加 `left >= 0` 过滤后抽屉行为完全正确。
3. **触摸检查漏掉整个侧栏**：只测了抽屉**关闭**时视口内的 3 个按钮，侧栏内部从未被测到 —— 修好后才发现折叠箭头只有 32×44（**这个是真缺陷**，已由实现者修复）。
4. **版本视图期望错误**：全新播种的笔记没有历史版本，却断言有「回滚」按钮；且「回滚」要**先选中某个版本**才出现，我没点。
5. **搜索脚本报错被吞**：`probe_concurrency.py` 的清理用裸 `urlopen`（无 cookie）发 DELETE 必然 401，被 `except: pass` 吞掉后仍照报「已清理 N 篇」—— 实测自报清 140 篇、实际残留 140 篇。已改为带会话 + **回读复验**。
6. **CDP 固定端口冲突**：残留的 headless 实例占着调试端口，新进程绑定失败后 `/json/version` 返回旧实例信息，`navigate` 挂在陈旧页面上。改为随机端口。
7. **`Ctrl+A + Backspace` 清掉了整篇演示笔记**（想清 2 个字符的污染，结果全选删除并被自动保存）。已恢复，并把危险操作改成「用完临时笔记后经 API 删除 + 结尾自查种子数据」。

**教训累计**：验收脚本与被验收代码出自同一批作者，会共享同样的错误假设；**脚本必须断言自己的前置条件**（这轮两次假 FAIL 都源于此）。

## 第二轮遗留风险

1. **`oxlint` 10 条 warning**（`react(set-state-in-effect)` 类），0 error；未纳入验收口径。
2. **`views/search/__lab__/`** 开发夹具保留（不进生产 bundle，且已从 tsconfig 排除）。
3. **触摸设备的目录树行内按钮常驻**，手机下目录名可用宽度约 193px（顶层）—— 长目录名走省略号，实测不溢出。
4. **115 个代码语言 chunk**：`@codemirror/language-data` 内部 143 个动态 import，运行时按需加载；入口 bundle 579 KB（gzip 195 KB）。要收敛需加直接依赖并手写语言列表 —— 记为技术债。
5. **浏览器前进/后退不触发落盘**（仅 `#/notes/:id` 变化时触发）；800ms 自动保存兜底。

---

# 第三轮验收：导入图片 + 完整流程端到端（2026-10-16 23:xx）

## 结果总览

| 层 | 检查项 | 结果 |
|---|---|---|
| 后端测试（21 个类） | 185 | **185 / 0 失败** |
| **完整流程端到端**（真实浏览器，A–P 全流程） | **66** | **66 / 0** |
| 核心编辑器 + 外壳 | 29 | 29 / 0 |
| 逐视图内容（11 视图） | 13 | 13 / 0 |
| 导入界面（图片/文件夹） | 8 | 8 / 0 |
| 响应式四断点 × 11 视图 | 95 | 95 / 0 |
| 导入图片 + 导出往返（Lead 独立脚本） | 19 | 19 / 0 |
| A–M 全量 API 契约 | 103 | 103 / 0 |
| **合计** | **518 项** | **失败 0** |

**完整流程脚本**：`node tools\verify\e2e-flow.mjs http://127.0.0.1:8090`（**必须在全新空库上跑** —— A 段要验证「第一个账号成为管理员」）。
覆盖：注册①空库首人→admin ②建目录树 ③写 Markdown（标题/列表/待办/引用/代码块/表格实时渲染）④Ctrl+S 与刷新持久化 ⑤**真实 paste 事件**插入图片→上传→引用重写→可取回 ⑥`[[` 补全（键盘选中）→chip→落库 ⑦中文搜索（「天气」与单字「天」）⑧标签 ⑨反链/出链 ⑩历史版本+回滚入口 ⑪收藏/置顶/最近 ⑫删除→回收站→恢复 ⑬导出单篇+整库 ZIP ⑭导入带图文件夹 ⑮统计 ⑯四个断点无横向溢出 + 抽屉开合 + 触摸目标 ≥44px。

## 本轮修掉的缺陷

| # | 缺陷 | 后果 | 根因 |
|---|---|---|---|
| 1 | **导入不带上图片** | 导入的 md 图片全部 404，编辑器降级显示原文 | `ImportService.readZip()` 只处理 `.md` 条目，ZIP 里的图片被当「跳过」静默丢弃；正文引用也不重写。**而且这是被 API.md 正式固化的行为**（原文写「`skipped` = ZIP 内的非 .md 条目」） |
| 2 | **导出包在外部工具里看不到图** | 「数据不被锁死」的承诺在图片上是假的；导出→再导入丢图 | `ExportService.markdown()` 原样拼接 `note.content()`，引用是 `/api/attachments/{id}`，在包外无意义 |
| 3 | **登录页完全没有注册入口**（能力回退） | **全新安装无法从界面创建第一个账号**；邀请码功能整条链路断掉（管理端能生成、前端无处填写） | 第二轮 React 重构漏掉了注册 UI —— 旧零构建版 `main.js` 有 29 处「注册」。**契约 FULL.md 没把注册列进验收，Lead 有责任** |
| 4 | **容器上传上限与文档承诺矛盾** | 任何超过 20 MB 的导出 ZIP 根本导不回来 | `max-file-size=20MB` vs `ImportService` 声称支持解压后 200 MB |
| 5 | **启动器不校验 jar 可运行性** | 一次失败的构建会留下一个 1 MB 的「假 jar」（无 `BOOT-INF/`），启动器会当成「已就绪」拿去启动，报一个与真实原因无关的错 | `Get-KbJarPath` 只按文件名判断存在性 |
| 6 | **所有 `.cmd` 是 LF 换行** | `打开橙知.cmd` 直接崩（报 `'o' is not recognized`，实为 `@echo off` 被拆开） | `cmd.exe` 需要 CRLF；实测 LF-only + BOM/无 BOM 都会崩 |

## 本轮 Lead 自身的失误（记录在案）

1. **把用户的 jar 弄坏了**：在用户实例正持有 `backend\target\knowledge-base-0.0.1-SNAPSHOT.jar` 时执行 `package` —— `jar:jar` 先把它覆盖成 1 MB 普通 jar，`repackage` 改名时被锁拒绝并中断。用户当时**关掉应用后 `start.cmd` 自动重建成功**（第 5 条修好后的自愈生效），`data/kb.db` 全程未受影响。
   **正确做法**：构建前确认无实例在跑，或用 `-Dkb.finalName=xxx` 产出到另一个文件（本轮已把 `pom.xml` 的 `finalName` 改成可覆盖的 `${kb.finalName}`）。
   > 中间还踩了一次：`<finalName>${maven.build.finalName}</finalName>` —— 该属性**默认未定义**，求值得到空串，会让默认构建产出 `.jar`。已改为自定义属性 `${kb.finalName}`，默认值 `${project.artifactId}-${project.version}`。
2. **一度准备报告一个不存在的缺陷**：看到编辑器从未引入 `completionKeymap`，差点判定「`[[` 补全无法用键盘选中」。**去读 `@codemirror/autocomplete` 源码后推翻了**：`autocompletion()` 的返回值已包含 `completionKeymapExt`，且 `defaultKeymap` 默认开启，`Enter/ArrowDown` 由 `acceptCompletion` 处理。真正的失败原因是**测试在笔记 A 里试图链接 A**（补全源会排除当前笔记自己的标题）。
3. **测试脚本的「假失败」共 9 处**（全部逐一取证后修正）：等待 `.cm-content` 立即满足导致**输入落到上一篇笔记**；新建笔记未重载列表 → 路由找不到而回退；`Input.insertText` 一次性插入不触发 CodeMirror 补全（需逐字符真实按键，因为补全只在事务被标记为 `input.type` 时激活）；按 Enter 后光标仍在目标行 → 按 Typora 行为该行显示源码而非 chip/图片（改为先移开光标）；抽屉状态跨断点未重置；`api()` 助手对 `.md` 导出做 `JSON.parse`；导入确认按钮文案是「导入 N 篇」而非「确认导入」；`#/io input` 不是合法 CSS 选择器；`../` 层级算法差一层、`with` 外读 `r.status`、附件上传返回 201 而非 200。

## 本轮新增的验收工具

| 脚本 | 用途 |
|---|---|
| `tools/verify/e2e-flow.mjs` | **完整流程端到端**（真实浏览器，A–P 66 项） |
| `tools/verify/verify_import_images_lead.py` | 导入图片 + **导出包外部可渲染性**（按 Markdown 渲染器规则解析引用） |
| `tools/verify/verify-import-ui.mjs` | 导入界面（文件夹入口、accept、缺图 UI） |
| `tools/verify/reset_demo_env.py` | 重置演示环境（含**清理同名重复副本** —— seed 被重复执行会产生副本） |
| `tools/verify/repro_import_image.py` | 导入丢图的复现脚本 |
| `tools/verify/probe-*.mjs` | 一次性取证探针（补全、侧栏、登录页、抽屉） |

## 第三轮遗留风险

1. **拖拽文件夹无法自动验证**：`DataTransferItem.webkitGetAsEntry()` 需要真实 `FileSystemDirectoryEntry`，CDP 只能合成 `DataTransfer.files`。**「选择文件夹」按钮这条路径已验证**，即使拖拽有问题功能也不缺。
2. **导入是全量读进内存**：抬限到 256 MB/件后，峰值堆约同量级。这是抬限后的主要资源变化点。
3. **`preview` 的 `imagesImported` 是预期值**（实际不上传），语义已在 API.md 写明。
4. **tiff/heic 不支持**（浏览器渲染不了），会明确报「不支持的图片类型」。
5. **导入是新增不覆盖**，重复导入会产生重复笔记（已在手册中说明）。
6. **`.cmd` 需 CRLF**：本机无 `.gitattributes` 强制，若日后被编辑器改成 LF 会再次崩。

---

# 第四轮验收：用户使用反馈 4 条（2026-10-17）

## 用户反馈 → 取证结论

| # | 用户描述 | 取证结论 | 性质 |
|---|---|---|---|
| 1 | 无法对选中文字操作 | **复制/粘贴/删除/剪切/撤销/重做全部正常**（实测：选中 `ABCDE`→Ctrl+C→Ctrl+V 粘贴成功；Ctrl+X 48→45；Ctrl+Z/Y 正确）。**真正缺的是「选中后的格式工具栏」** | 功能缺失（从未实现） |
| 2 | 找不到删除按钮 | `deleteNote()` 定义了但**全仓 0 处调用**；列表项连悬停都没有按钮 | **真缺陷**（未接线） |
| 3 | 笔记两侧大片空白 | `.kb-editor-pane { max-width: var(--editor-max); margin: 0 auto }`，700px 居中 | 可调项，非 bug |
| 4 | 导入带图仍不显示 | 用户只选中了 `.md`（弹窗写着「来自 1 个文件」），图片没被选中。**功能正常，引导不足** | UX 缺陷 |

**附带发现**：`recordNoteView()` 同样 0 处调用 → 「最近浏览」在真实使用中永远为空。
（系统性排查脚本：`tools/verify/sweep-unwired-api.mjs` —— 33 个 API 导出中真正未接线的只有这 2 个。）

## 用户决策（访谈结论）

1. **格式范围**：Markdown 原生 + **内联 HTML**（`<mark>` / `<u>` / `<span style>`）—— 用户接受「导出到纯 Markdown 工具会看到标签」的代价
2. **编辑器宽度**：**860px + 提供宽屏/窄栏切换**

## 结果

| 层 | 检查项 | 结果 |
|---|---|---|
| 用户反馈修复验收（Lead 独立脚本） | 27 | **27 / 0** |
| 完整流程端到端（空库，A–P） | 66 | **66 / 0** |
| 核心编辑器 + 外壳 | 29 | 29 / 0 |
| 逐视图内容 | 13 | 13 / 0 |
| 导入界面 | 8 | 8 / 0 |
| 响应式四断点 | 95 | 95 / 0 |
| 导入图片 + 导出往返 | 19 | 19 / 0 |
| 搜索剥离内联 HTML | 18 | 18 / 0 |
| 后端测试 | 187 | **187 / 0** |
| **合计** | **462 项 + 187 测试** | **失败 0** |

## 交付的能力

**① 选区格式工具栏**（`editor/FormatToolbar.tsx`，新）
- 10 个按钮：加粗·斜体·删除线·下划线·高亮·文字颜色▾·背景颜色▾·行内代码·链接·清除格式
- 出现在选区上方（实测 `toolbar.bottom=104` < `selection.top=112`），近顶翻转、水平夹紧
- 点击不丢选区（`mousedown` + `preventDefault`）
- 快捷键 `Ctrl+B/I/U/E/K`
- 触摸设备固定底部、10 个按钮全部 44×44（390px 下换行两排）
- **边界**：代码块内不弹；跨块级（标题/列表/表格）不弹 —— 因为按行包裹会毁结构

**② 内联 HTML 渲染**（`editor/livePreview.ts` 接线 `format.ts`）
- `<mark>` → 真实 `<mark>` 元素（bg `rgb(254,240,138)`）
- `<u>` → 真实 `<u>` 元素（`text-decoration: underline`）
- `<span style="color|background-color">` → 对应色值
- 沿用 Typora 行为：光标所在行显示源码
- **安全**：全仓 `dangerouslySetInnerHTML` = 0；只认 `color` / `background-color`，值必须匹配 `^#[0-9a-f]{6}$`，样式串由校验后的枚举值重新拼出，**从不切片用户原文**

**③ 删除笔记入口**（`shell/NoteList.tsx`）
- 列表项悬停出「⋯」→ 删除 → 二次确认 → 真进回收站（实测 HTTP 404 + 回收站可见）
- 删的是当前笔记会自动切到下一篇；失败时列表不回滚

**④ 最近浏览接线**（`shell/useNotes.ts`）
- 打开笔记即调 `recordNoteView`；同一篇连开 5 次只记 1 条

**⑤ 编辑器宽度 + 宽屏切换**（`shell/Topbar.tsx`、`styles/*.css`）
- 窄栏 860px（实测 `.cm-editor` = 860）；宽屏切到 1240；持久化；≤1023px 隐藏按钮

**⑥ 导入缺图引导**（`views/io/index.tsx`）
- 文案说清「图在你电脑上是有的，只是这次没被选中」+「浏览器无法自己去磁盘找」
- 新增「改用选择文件夹」按钮，点了清空已有选择并打开文件夹选择器

**⑦ 搜索索引剥离内联 HTML**（`com.kb.note.Excerpt.stripTags`）
- 摘要与 `search_blob` 共用同一份剥离实现
- 实测：搜「高亮词」命中，搜 `color`/`span`/`style`/`mark`/`rgb` **全部不命中**

## 本轮 Lead 自身的失误

1. **测试脚本 6 处假失败**（取证后逐一修正）：格式测试未重置正文导致标记叠加（`**ABCD**`→`***ABCD***`）；`/api/recent` 有上限却用「条数增长」判定（应为「刚打开的排第一」）；等待 `.cm-content` 立即满足导致输入落到上一篇（第三轮记过，本轮又踩变体）；`api()` 助手对 `.md` 导出做 `JSON.parse`；工具栏选择器匹配不到带快捷键后缀的 `aria-label`；`#/io input` 非法选择器。
2. **一度以为 p-editor 未交付**：第一轮验收 16/10，实为它只交了引擎（`format.ts` + `commands.ts`）未接过渲染与 UI。带**逐条代码级证据**重新派发后一次补齐（49/0 + 真应用 20/0）。
3. **误报手册图片缺失**：我的检查正则没排除行内代码与围栏代码块，把示例文本 `![](images/照片.png)` 当成真实引用。

## 第四轮遗留风险

1. **`Ctrl+U` 在个别浏览器可能被「查看源代码」抢占**（已 `preventDefault` 且 CDP 实测生效，但工具栏按钮是主路径）。
2. **高亮/底色的色值是固定的内容色**，不走主题 token；浅底 span 强制深色文字（否则深色主题下白字压浅黄底不可读）。
3. **调色板固定 7/9 色**，不支持自由取色（保证产出 HTML 干净可预期）。
4. **跨行包裹后选区内含中间标记**（`**第一行**\n**第二行**`），这是「永不产出跨行标记」的必然结果。
5. **导出到纯 Markdown 工具会看到内联 HTML 标签** —— 用户已知情并接受。

---

# 第五轮验收：用户反馈 3 条（2026-10-17/18）

## 用户反馈 → 取证结论

| # | 用户描述 | 取证结论 | 性质 |
|---|---|---|---|
| 1 | 选中文字效果不明显 | `--accent-soft: rgba(79,70,229,0.1)` —— **只有 10% 不透明度** | 参数不当 |
| 2 | 创建时文字输入有问题 | **每输入 1 个字符焦点就被抢走** → 只能输 1 个字。实测：不点输入框打字 → `value=""`；点一下再打 `abc` → `value="a"` 且焦点又回到 `DIV.kb-modal` | **严重缺陷**（全局，影响 9 处弹窗） |
| 2b | （截图副产物）标签颜色像条大紫带 | 原生 `<input type="color">` 被 `.vw-color { width:100% }` 撑成满宽色带 | UI 缺陷 |
| 3 | 导入导出要内容完整 | **整库导出 ZIP 已完整**；**单篇导出只给 .md，图片带不走** ← 真缺口 | 功能缺口 |

**根因（第 2 条）**：`components/Modal.tsx` 的 `useEffect(..., [open, onClose])`，而**全部 9 处调用方传的都是内联箭头函数** `onClose={() => ...}` → 每次渲染引用都变 → effect 每次渲染都重跑 → `panelRef.current?.focus()` **每按一键抢一次焦点**。叠加问题：`FolderTree.tsx:414`、`tags/index.tsx:267` 已写 `autoFocus`，被 Modal 的 effect 覆盖。

## 用户决策（访谈结论）

1. **单篇导出改成 ZIP**（md + 该篇引用到的附件）
2. **保证我们自己的 ZIP 能完整往返**（标签/目录/双链一并锁定）

## 结果

| 层 | 检查项 | 结果 |
|---|---|---|
| 导出往返完整性六项（Lead 独立脚本） | 15 | **15 / 0** |
| 本轮 UI 三项（选区/弹窗输入/色块） | 15 | **15 / 0** |
| 完整流程端到端（空库，A–P） | 66 | **66 / 0** |
| 核心编辑器 + 外壳 | 29 | 29 / 0 |
| 逐视图内容 | 13 | 13 / 0 |
| 导入界面 | 8 | 8 / 0 |
| 响应式四断点 | 95 | 95 / 0 |
| 导入图片 + 导出往返 | 19 | 19 / 0 |
| 搜索剥离内联 HTML | 18 | 18 / 0 |
| 上轮反馈修复回归 | 27 | 27 / 0 |
| 后端测试 | 193 | **193 / 0** |
| **合计** | **305 项 + 193 测试** | **失败 0** |

## 交付的能力

**① 选区明显可见**
- `tokens.css` 新增 `--selection-bg`：浅色 `rgba(79,70,229,0.3)`、深色 `rgba(139,147,248,0.4)`（原 0.1）
- `base.css` 的 `::selection` 与 `editor/theme.ts` 的 `.cm-selectionBackground` 都改用它
- 实测 computed `backgroundColor` 浅色 `rgba(79,70,229,0.3)`、深色 `rgba(139,147,248,0.4)`；截图确认与未选中区有明显色差
- **未动 `--accent-soft`**（导航悬停等仍在用）

**② 模态框输入修复（严重缺陷）**
- effect 不再依赖 `onClose`（改用 ref），**只在打开那一刻聚焦一次**
- 优先聚焦弹窗内第一个输入框，没有才退回面板
- 补了**焦点陷阱**（Tab 在弹窗内循环）
- 实测：打开即焦点在输入框；**不点输入框直接键入 `abcdefghij` → value 恰好 `abcdefghij`**；标签弹窗键入 10 个汉字全保留；Tab 不出弹窗；Escape 仍能关

**③ 标签颜色改成调色板**
- 7 个色块（`#4f46e5 #e11d48 #ea580c #16a34a #0ea5e9 #7c3aed #64748b`），`aria-checked` + `vw-swatch--active`
- 实测点 `#16a34a` → 选中态转移 → 保存后 API 返回 `color: "#16a34a"`

**④ 单篇导出改 ZIP + 往返完整性**
- 新增 `GET /api/export/notes/{id}.zip`：`{标题}.md`（包根）+ `attachments/`（**只含正文实际引用到的**）+ `manifest.json`
- **顺带修的真缺陷**：`MarkdownFrontMatter` 让 front matter 后的空行被算进正文 → 往返后正文会多一个前导换行（被本轮往返验收逼出来的）
- 往返六项实测全过：①正文逐字一致 ②图片字节一致且可取回 ③标签一致 ④folderId 相同且树中路径正确 ⑤`[[双链]]` 保留 ⑥front matter 含 title/tags/folder

## 本轮 Lead 自身的失误

1. **断言写错**：往返第 4 项我用了 `folderName`，但 `NoteDetail` **没有这个字段**（只有 `folderId`；`folderName` 仅存在于回收站响应）。改成按 folderId 比对 + 从目录树解析路径。
2. **E2E 假失败一次**：8091 实例健康检查已过但**静态资源尚未就绪**就跑浏览器，导致「登录页无注册入口」+ register 404 的假象。加「等主 JS 200 且 >100KB」的门槛后 66/0。
3. **子代理因内存压力中断**：4 个并发 + 多次构建把可用内存压到 3 GB 左右，`f-shell`/`p-editor`/`kb-web-shell`/`kb-web-admin` 都没能交回报告（代码改动都已落盘）。由 Lead 自行完成验收与收尾。

## 第五轮遗留风险

1. **`--selection-bg` 只在编辑器和全局 `::selection` 生效**；其他组件若有自定义选区样式需各自引用该 token。
2. **单篇导出不再提供「纯 .md」入口**（API 仍保留 `notes/{id}.md`，但界面只用 ZIP）—— 想要单个 .md 需自行解压 ZIP。
3. **未引用附件不会打包**：导出前若正文里删掉了图片引用但附件记录还在，那个文件不会进包。
4. **`kb-verify.jar` 是验证用产物**，交付的正式 jar 需在用户停止应用后重建。
---

# 第六轮：工作区数据恢复 + 项目稳定化（2026-10-25）

## 起因

子代理报告 `backend/src/test/java/com/kb/db/SchemaMigrationTest.java` 内容变成了 pandas 的 Python 源码。
排查后确认：**这不是代码问题，这个工作区是从一块故障磁盘用 MFT 记录恢复出来的**。

证据（仓库根）：

```
manifest.csv               2570 行，列头 rel_path,orig_path,dest_path,bytes,content_status,is_resident,mft_record,sha1,priority
_damaged_manifest.csv       756 行
_repaired-originals/         12 个「修复前原件」
_suspect/ _heuristic/ _partial/
orig_path = deepseekhums.old\work\知识库\...
dest_path = F:\dsh-recover\final\知识库\...
backend/pom.xml 的来源说明已移到 README.md（pom 内不再保留 [RECONSTRUCTED-POM] 注释）
```

恢复是有损的：**部分文件被灌入了别的文件的内容**（MFT 记录与实际内容错配）。
manifest 里 `content_status` 只有 `verified-ok`(1063) 与 `no-validator`(1507) 两种，
**所以 `verified-ok` 并不可信** —— `SchemaMigrationTest.java` 就在其中却被判为 ok。

## 发现并修复的损坏

| 文件 | 损坏形态 | 处理 |
|---|---|---|
| `backend/src/test/java/com/kb/db/SchemaMigrationTest.java` | pandas 的 Python 源码 | **从 `F:\dsh-recover\from-sessions\` 取回真品**（8,578 B，`package com.kb.db;`，5 个 `@Test`，括号 18/18 平衡）。按内容特征校验后原样恢复，未重写 |
| `backend/mvnw.cmd` | 阿拉伯语本地化的 webpack JS | 恢复区三份副本全是同一段损坏内容 → 改取**官方 maven-wrapper 3.3.4 脚本**（版本取自完好的 `maven-wrapper.properties`） |
| `backend/mvnw` | Windows PE 可执行文件 | 同上，取官方 3.3.4 POSIX 脚本 |
| `frontend/tsconfig.app.json` | 从 `"moduleDetection": "force",` 开始（丢了 `{` 与 `"compilerOptions": {`），内嵌两处 `/* --- next edit fragment --- */` | **从 `F:\dsh-recover\ntfs-damaged\` 取回真品**（1,183 B，完整 compilerOptions，含 noEmit/paths/exclude） |
| `frontend/src/**` 下 63 个 `.js/.jsx/.map` | tsc 误 emit（tsconfig 损坏导致 noEmit 失效） | 移入 `%TEMP%\kb-stray-js-quarantine`（可回滚，未删除）。这 63 个是**本会话我自己跑 `tsc -b --force` 造成的** |
| `frontend/vite.config.js` | 同上，且会**抢在 `vite.config.ts` 之前**被 Vite 加载 | 已移走 |
| `frontend/node_modules` | 与 lockfile 不一致 | `pnpm install --no-frozen-lockfile` 重建 |
| `@lezer/common`、`@lezer/highlight` | 被 `livePreview.ts` / `theme.ts` **直接 import**，但只是 codemirror 的传递依赖，pnpm 严格隔离下不提升 | 提为直接依赖（`^1.5.3` / `^1.2.5`） |
| `frontend/src/vite-env.d.ts` | 缺失 | 重建（`/// <reference types="vite/client" />`） |
| `backend/target/` | 残留不完整 class（缺 `AssetIndex`/`FileNames`/`NoteQuery$Sort` 等）→ 68 个测试错误 | `mvn clean` 重建 |

## 用户数据：无法挽回的损失

```
10-17 12:34   data/kb.db  675,840 B  7 篇笔记   ← 当时的真实状态
10-22 18:39   data/kb.db  258,048 B  3 篇笔记   ← 恢复后的状态
```

找回尝试（全部失败）：

- `F:\dsh-recover\ntfs-damaged\知识库\data\kb.db`（716,800 B）→ **`file is not a database`**（NTFS 碎片，大小具有误导性）
- 全盘扫描 11 个 `kb.db` 副本，最大有效的一份就是 258,048 B
- **没有任何 `kb.db-wal` / `kb.db-shm`** → 无额外未合并提交
- 我 10-16 建的自备份 `backups/user-data-20261016-160036/kb.db` 也是 258,048 B

**结论：10-17 新增的 4 篇笔记没有可恢复副本。**
用户在知情后选择「先不管笔记，优先恢复项目可稳定跑通全量测试」。

## 构建入口的韧性改造（`scripts/lib/kb-common.ps1`）

`mvnw.cmd` 即使换成官方脚本，它下载 Maven 发行包时仍 404（.NET `WebClient` 侧问题，curl 同一 URL 是 200）。
与其和它纠缠，改为**构建入口自动回落**：

1. `backend\mvnw.cmd`（若存在）
2. `~/.m2/wrapper/dists/**/bin/mvn.cmd`（本机已下载的 Maven 发行版）
3. PATH 上的 `mvn.cmd`

新增 `Get-KbMavenCandidates` / `Invoke-KbMaven`，逐个尝试，第一个成功的即为结果。
实测：`mvnw.cmd` 失败 → 自动切到本机 Maven 3.10.0 → 返回干净退出码 `Int32 0`。

**踩到的坑**：最初写成 `& $exe @MavenArgs`，子进程 stdout 混进函数返回值，
调用方拿到的 `$buildExit` 变成「输出字符串数组」而不是退出码 → 必须 `| Out-Host`。

## 稳定化结果

```
后端全量测试（第一次）  Tests run: 233, Failures: 0, Errors: 0, Skipped: 0   BUILD SUCCESS
后端全量测试（第二次）  Tests run: 233, Failures: 0, Errors: 0, Skipped: 0   BUILD SUCCESS   ← 稳定性
前端构建              pnpm run build → exit 0，1.12s，129 个 JS chunk
打包                  knowledge-base-0.0.1-SNAPSHOT.jar  38.00 MB  含 BOOT-INF/
```

起点对照：`218 用例 / 21 失败 / 67 错误` → `233 用例 / 0 / 0`。

## 端到端验证（临时库，未触碰用户数据）

```
实例启动    SQLite 数据库: %TEMP%\kb-stab-verify\kb.db   ← 日志确认用的是临时库
           SchemaMigrator: 执行 29 条 DDL（原 26 条 + 简报表 3 条）
前端资源    /assets/index-BDihgUy5.js
注册/登录   201 / 200
GET /api/briefing/sources  → 200，10 个源
POST /api/briefing/run     → 200，15.3s，status=partial，total=31，new=31，noteId=1
                          笔记「AI 简报 2026-10-25」8064 字，31 条全部带原始链接
第二次 run                 → total=31，new=0  ← 跨天去重生效
```

## 遗留问题（已派回后端）

10 个源里 3 个抓取失败，**curl 同一时刻全部 200**，属 Java 客户端侧问题：

| 源 | 失败 | 判断 |
|---|---|---|
| deepmind | 超时 15s（curl 1.4s） | 大概率 JDK 优先 IPv6，而该站 IPv6 不通 |
| huggingface | `PKIX path building failed` | Java 证书链校验失败（curl 走 Windows schannel 能过） |
| importai | HTTP 403（curl 带 UA 是 200） | 缺别的请求头（Accept / Accept-Encoding） |

## 第六轮 Lead 自身的失误

1. **我自己制造了 63 个 `.js` 污染**：`tsconfig.app.json` 已损坏（无 `compilerOptions` 根），我还跑了 `npx tsc -b --force`，`noEmit` 没生效 → tsc 把 JS 写到了每个 `.tsx` 旁边，还生成了 `vite.config.js`（会抢在 `.ts` 前面被 Vite 加载）。**教训：构建/类型检查前先验证 tsconfig 能解析。**
2. **一次错误的括大报告**：我先报「168 个 stray 文件」，实际精确计数是 63 —— 我的 `Get-ChildItem -Include` 过滤不准，把 `.css/.mjs/.png` 也算了进去。
3. **一度轻信子代理的数字**：kb-web-admin 报告 `data/kb.db` 是 675,840 B / 7 篇，我实测是 258,048 B / 3 篇。**验收必须以自己的实测为准。**
---

# 第七轮：内容全量复核 + 宿主崩溃诊断（2026-10-25 晚）

## 一、内容复核（用户要求「复核一遍」）

### 方法

**不看文件名和大小，只看内容特征是否与扩展名匹配** —— 因为本次损坏的本质是「内容张冠李戴」，
而且 `SchemaMigrationTest.java` 在 manifest 里被标成 `verified-ok` 却装着 pandas 源码，**manifest 的状态列不可信**。

### 结论分三层

**① manifest 里 1507 个 `no-validator` —— 没有项目源码**

~~~
1047 个 无扩展名    336 个 .bcmap(PDF 字体)   40 个 .binarypb
  28 个 .old         10 个 .db-journal          5 个 .pyc / .log / .db-wal ...
~~~

全是旧盘杂物（node_modules 碎片、浏览器缓存、PDF 内部文件、SQLite 旁文件）。

**② 实际项目文件扫描：406 个，1 处不一致**

| 文件 | 问题 | 处理 |
|---|---|---|
| `docs/images/03-主界面-标注.png` | 扩展名 PNG，实际是 JPEG（魔数 `ffd8ffdb`） | 重命名为 `.jpg`，手册引用同步更新 |

> 第一版脚本报了 56 个，全是误报：Vite 压缩产物 `import{`（无空格）、CSS 以注释开头、
> 以及**审计脚本自身**含有指纹字符串被自己命中。修正判定规则后才是 1 个。

**③ 挖出新问题：手册 9 张截图丢失且不可恢复**

`docs/使用手册.md` 引用 19 张，磁盘只剩 10 张有效。缺失的 9 张在**所有恢复副本里都无有效版本**：

~~~
ntfs-damaged\  10 张 —— 文件头全坏（魔数 52d54dd1 / 446f4e6f …，不是 PNG）
final\         10 张 —— 另一套「-标注」命名，与手册引用的名字对不上
ntfs\work\      9 张 —— 同上
~~~

→ 只能重新截。

### 最有力的证据不是脚本

**Java 全部编译通过 + 242 个测试全绿；TypeScript 全量类型检查通过 + 构建成功。**
内容错配的文件不可能同时满足这两条 —— **源码层面可信**。
脚本只能证明「格式对」，编译+测试才能证明「语义自洽」。

### 累计发现的恢复损坏：10 处

| # | 文件 | 形态 | 状态 |
|---|---|---|---|
| 1 | `SchemaMigrationTest.java` | pandas Python 源码 | 已取回真品 |
| 2 | `mvnw.cmd` | 阿拉伯语 webpack JS | 已换官方 3.3.4 + 构建自动回落 |
| 3 | `mvnw` | Windows PE 二进制 | 同上 |
| 4 | `tsconfig.app.json` | 开头被截断 | 已取回真品 |
| 5 | `tools/verify/cdp.mjs` | TypeScript 声明文件 | 已取回真品 |
| 6 | `tools/verify/verify-views.mjs` | 同上 | 已取回真品 |
| 7 | `tools/verify/verify-import-ui.mjs` | 同上 | 已取回真品 |
| 8 | `docs/images/03-主界面-标注.png` | JPEG 冒充 PNG | 已重命名 |
| 9 | 手册 9 张截图 | 损坏/丢失，无有效副本 | 待重拍 |
| 10 | `frontend/src/**` 63 个 `.js` + `vite.config.js` | tsc 误产物（**Lead 自己造成的**） | 已清理 |

---

## 二、DSH 宿主进程崩溃诊断

### 现象

~~~
应用   @deepseek-ai/dsh-desktop 0.2.1-rc.3  (Electron 44.7 / Node 24.21)
错误   dsh desktop host exited with 3758096392   ( = 0xE0000008，非标准 Windows 退出码 )
stderr 只有「模型列表已加载」这类正常日志 + 一条 ExperimentalWarning
       无 JS 异常堆栈、无 OOM 字样、无渲染进程报错
发生   2026-10-25 20:40:47 与 21:24:43 两次，都在负载最重时
~~~

### 判断

**不是应用代码抛错** —— 没有任何 JS 堆栈，更像**进程被外部终止**。环境证据：

~~~
物理可用   4.6 GB / 15.8 GB
虚拟可用   1.3 GB / 30.3 GB      ← 提交额度接近耗尽
Memory Compression  1.4 GB      ← 系统在拼命压缩内存
DSH 自身 8 个进程 1.8 GB；msedge 13 个 802 MB（用户真实浏览器，不可杀）
~~~

### 处置（Lead 权限内）

1. **不再并行派多个子代理**，改串行
2. 测试堆 `-Xmx768m` → **`-Xmx640m`**
3. 临时实例用完立即停
4. 不同时跑 JVM + 浏览器验收

### 明确做不到

**无法修补** —— 崩溃在 Electron 宿主 `D:\Apps\deepseekhums\resources\app.asar` 内，
是安装的应用本体，不是本仓库代码。可行手段是降低触发条件，并使用重启对话框里的
「禁用第三方插件、备份 profile 并重启」。

### 待用户确认的可疑进程

~~~
5Lb7W7JT   PID 10220   私有内存 2,390 MB   工作集 仅 2 MB
~~~

名称是随机串、几乎不驻留内存却占着 2.4 GB 提交额度，建议自查来源。
---

# 第八轮：全面优化 + 文档同步（2026-10-27）

用户要求「除不建议做的以外，其他都做了」。不建议做的（换数据库 / Redis / 微服务 / 向量库 / 自写渲染器）已明确排除。

## 做了什么

### P0 风险类

| # | 项目 | 落地 |
|---|---|---|
| 1 | **自动备份** | `KB-Daily-Backup` 计划任务每天 12:30；`backup.ps1` 加轮转（默认保留 30 天，只清 `kb-*`，绝不动手工/取证备份），`KB_BACKUP_KEEP_DAYS` 可调 |
| 2 | **附件体检** | `GET /api/attachments/health` + 导入导出页「检查附件」；用户库里那条 `技能测试1.png` 断链现在可见 |
| 3 | **恢复残留归档** | 仓库根 25 项 → 11 项；`_recovery-archive/` 收纳 461 个文件 53.5 MB，附 README，已进 .gitignore |

### P1 长期维护

| # | 项目 | 落地 |
|---|---|---|
| 4 | **膨胀治理** | `com.kb.archive`：周报超 8 周的周目录移到 `开源周报/归档/`，简报超 90 天移到 `AI简报归档/YYYY-MM/`。**只搬家不删除**；事务内数量校验、失败回滚、幂等 |
| 5 | **搜索增强** | 目录（含子目录，递归 CTE）/ 标签 / 日期范围（含起止当天）/ 排序 + `snippet`（markdown 粗体、无 HTML）；前端筛选条 + URL 同步 |
| 6 | **自动打标签** | `com.kb.autotag`，保守规则（≥2 个不同关键词、只处理无标签、一篇最多 2 个）。**默认关闭** |

### P2 能力扩展

| # | 项目 | 落地 |
|---|---|---|
| 7 | **长文速览** | `digest` 计算字段（正文 ≥800 字才有），编辑器上方可折叠条。**抽取式，不是 AI 生成**，正文零改动 |
| 8 | **双链图谱** | `#/graph`「关系图」：手写 SVG + 自研力导向（零新增依赖），拖动/缩放/平移/悬停高亮/点节点跳转 |
| 9 | **PWA** | manifest + 手写 SW（`/api/**` 完全不缓存、`/assets/*` cache-first、导航 network-first）+ 3 个真 PNG 图标 + 离线页 |

## 顺手修的真 bug

**Spring Boot 把 `.webmanifest` 当 `application/octet-stream` 返回** —— Chrome 拒绝这种 MIME，PWA 直接失效。
实测确认后新增 `com.kb.config.PwaManifestController` 精确接管该路径，现在返回 `application/manifest+json`，
用 CDP `Page.getAppManifest` 让 Chrome 自己判定：**0 错误**。

## 验收（每项都由 Lead 独立复跑）

~~~
后端全量测试        328 / 0    BUILD SUCCESS（基线 279 → 328）
核心编辑器           29 / 0
逐视图               13 / 0
导入界面              8 / 0
四断点响应式         95 / 0
PWA + 图谱           13 / 0
关系图终验            4 / 0
完整流程端到端       66 / 0    （空库全流程）
~~~

## 本轮 Lead 自己的失误（比上几轮多，值得记）

1. **测试选择器抓错元素**：关系图页有 27 个 `<svg>`（侧栏图标都是 SVG），我用 `document.querySelector('svg')` 抓到「搜索」图标，
   于是报出「关系图 0 个节点」「点节点跳到 #/search」两个假失败。真实容器是 `.vw-graph__svg`。
2. **断言写死数字**：「摘要应为 4 篇笔记」—— demo 库当时是 6 篇。改成匹配 `数字 篇笔记 · 数字 条引用`。
3. **把「服务已死」误判成「SW 缓存污染」**：三个脚本同时报「找不到登录框」，第一反应怀疑 Service Worker，
   实际是 8090 实例已退出（`ERR_CONNECTION_REFUSED`）。**先确认服务活着，再怀疑代码。**
4. **演示数据缺夹具**：`verify-views` 报 4 个失败（标签/收藏/版本），查下来 `seed_demo.py` 只造笔记不造这些。
   已补强：现在会挂 3 个标签、收藏 2 篇、打 2 次版本探针，回归可重复。
5. **又一次拿旧 jar 验证新代码**（第二次犯）：先怀疑 Spring 配置读不到 key，实际是 jar 里没有 `DeepLTranslationClient`。

**共同教训**：假失败全部来自「没有先确认前置条件」—— 服务在不在、抓到的是哪个元素、数据有没有、jar 里有没有这个类。

## 本轮文档同步

| 文档 | 变化 |
|---|---|
| `使用手册.md` | 23 KB → 28.9 KB；新增「速览」「关系图」「附件体检」「添加到主屏幕」「离线」「自动备份」；搜索章节补筛选条；一页速查加 5 行 |
| `API.md` | 新增 §12：搜索增强参数与 snippet 约定、附件体检、归档、自动打标签、开源周报、digest 计算字段、manifest MIME 要求 |
| `SCHEMA.md` | 新增 §6：briefing_cache / weekly_runs / repo_star_snapshots / archive_runs，表清单共 24 张 |
| `VERIFY.md` | 本节 |

## 本轮遗留风险

1. **`kb.autotag.enabled` 默认关闭**且没挂定时。要日更需要显式打开并加 `@Scheduled`。
2. **`POST /api/notes` 会静默忽略 `tags` 字段**（创建请求本来就没有 tags），想带标签必须先建再 `PUT /notes/{id}/tags`。
3. **Gitee 的「周增星」不是官方数据**：首轮用「最新推荐」榜，从第二次运行起才有个体周增（快照差值）。
4. **归档只搬不删**，笔记总数不变 —— 它解决「目录树太长」，不解决「占空间」。
5. **手册部分截图是优化前的界面**（侧栏还没有「关系图」入口），需要重拍。

---

# 第九轮：按《页面优化方案.md》实施（2026-11-01）

方案见 docs/页面优化方案.md。本轮把**高优先级 5 项 + 中优先级 5 项**全部落地。

| 优先级 | 项目 | 落地 |
|---|---|---|
| 高 H1 | 面包屑 | 三层目录可测；从搜索进入显示「搜索 q」并带原参数回跳 |
| 高 H2 | 创建/更新/版本 | 一行灰字，更新用相对时间 + title 精确值；保存后本地自增 |
| 高 H5 | 上一篇/下一篇 | 按当前可见列表顺序；单侧时占满整行；Alt+左右键生效 |
| 高 H3 | 搜索历史 | localStorage 存 8 条，可单删可清空 |
| 高 H4 | 防抖 + 联想词 | 250ms 防抖（连打 5 字符只发 1 次）；联想含 tag/title 两类；中文输入法期间不请求 |
| 高 | 空结果分流 | 没搜到 vs 被筛选挡住；后者静默探测并显示「去掉筛选后能找到 N 条」 |
| 中 M1 | 文章大纲 | 右侧浮层（宽度自适应不压正文）；可收起并记忆；跳过围栏代码块里的 # |
| 中 M2 | 阅读进度条 | 滚动出现，停止 1.5 秒淡出 |
| 中 M3 | 相关推荐 | 每条带推荐理由；空数组整块不渲染；接口 8–12ms |
| 中 M4 | 代码块与表格 | 语言标签 + 复制按钮（悬停才出现）；表格横向滚动 + 首列 sticky |
| 中 M5 | 标签页 | 核查确认本来就按次数降序 + 计数，无需改动 |
| 首页 | 列表摘要 | 用后端 excerpt，剥 Markdown 截 60 字，无 N+1 |
| 状态 | 骨架屏/错误文案 | 骨架屏延迟 500ms；401/403 文案统一 |
| 无障碍 | 移动端点击区 | 补 44×44 下限：树行、图标按钮、面包屑、大纲按钮 |

后端新增两个只读接口：GET /api/notes/{id}/related、GET /api/search/suggest。查询次数恒定，无 N+1，无新表。

## 验收

~~~
后端全量测试        357 / 0
核心编辑器           29 / 0
逐视图               13 / 0
导入界面              8 / 0
四断点响应式         95 / 0
PWA + 图谱           13 / 0
关系图                4 / 0
~~~

## 本轮踩的坑

1. **又把 fat jar 打坏**：8080 在跑时执行 mvn package，repackage 无法重命名，jar 变成 7.23 MB 普通 jar（无 BOOT-INF），用户应用起不来。
   修法：先停所有走 jar 的 java 进程再 package，打包后必须验证 BOOT-INF。
2. **相关推荐让同类元素重复出现，打崩两个旧测试**：openNote 全文档按标题找元素会点到错元素（改成查 API 拿 id 改 hash）；
   clickLine 点最后一行是坐标点击，底部多了卡片后坐标落到卡片上导致跳走（改成只点第一行）。
3. **CSS 权重被覆盖**：与 shell.css 同权重且后者后加载，min-height 不生效；提高选择器权重才生效。
4. **压缩器改写媒体查询**：max-width: 1023px 被压成 width<=1023px，用原字符串搜产物会误判。

**教训**：新增 UI 会改变既有测试的假设（元素唯一性、坐标位置），每次加功能后必须重跑坐标/文本匹配类断言。
