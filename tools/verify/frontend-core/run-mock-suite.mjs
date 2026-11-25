/**
 * run-mock-suite.mjs —— A/B/C 三套 mock 验收 runner
 *
 * 重要：本 runner 采用「失败闭合」——子进程退出码、结果块完成标记、PASS 项数
 * 三者都必须达标才计为通过。任何缺失都按失败处理，杜绝「0 条断言却报 0 失败」的假绿。
 *
 * 当前状态：A/B/C 的夹具文件（assert-dom.mjs / harness-views.js / harness-login.js）
 * 针对已被 React 取代的旧零构建前端，现仅剩残缺片段。本套件会如实报失败，
 * 不再产生任何「92/92」之类的通过证据。现行验收请使用：
 *   - frontend-admin/briefing/verify.mjs（真 DOM 断言）
 *   - favorite-ui-verify.mjs（收藏 UI 回归）
 *   - capture-engagement.mjs（真实应用截图）
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { SCRIPT_DIR, ensureArtifactDir, findBrowser } from "./repo.mjs";

const PORT = Number(process.env.PORT || 8099);
const BASE = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dir = ensureArtifactDir();
const decode = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

const EXPECTED = { a: 92, b: 72, c: 7 };
const fail = (msg) => { console.log("FAIL  " + msg); return 1; };

const browser = findBrowser();
if (!browser) {
  console.error("未找到 Edge/Chrome，请设置环境变量：EDGE=\"C:\\path\\to\\msedge.exe\"");
  process.exit(2);
}
console.log(`浏览器：${browser}`);
console.log(`产物目录：${dir}`);

const mock = spawn(process.execPath, [path.join(SCRIPT_DIR, "mock-server.mjs"), "--port", String(PORT)], { stdio: ["ignore", "pipe", "pipe"] });
mock.stdout.on("data", (d) => process.stdout.write("[mock] " + d));
mock.stderr.on("data", (d) => process.stderr.write("[mock] " + d));

const dumpDom = (url, profileName, budget) => {
  const profile = path.join(dir, profileName);
  fs.rmSync(profile, { recursive: true, force: true });
  return spawnSync(browser, [
    "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    `--user-data-dir=${profile}`, `--virtual-time-budget=${budget}`, "--dump-dom", url,
  ], { encoding: "utf8", maxBuffer: 512 * 1024 * 1024 });
};

/** 统计 PASS 条数；任何断言脚本都必须显式打印 PASS 才能算数。 */
const countPass = (text) => (String(text || "").match(/^PASS/gm) || []).length;
const countFail = (text) => (String(text || "").match(/^FAIL/gm) || []).length;

let failures = 0;
try {
  let up = false;
  for (let i = 0; i < 40 && !up; i++) {
    try { up = (await fetch(BASE + "/index.html")).ok; } catch { /* 未就绪 */ }
    if (!up) await sleep(250);
  }
  if (!up) throw new Error("mock 未就绪（端口被占用？）");

  /* ---------- A) 断言脚本 ---------- */
  console.log(`\n########## A) DOM/资源断言（期望 ${EXPECTED.a}/${EXPECTED.a}） ##########`);
  const domPath = path.join(dir, "dom.html");
  const dump = dumpDom(`${BASE}/#/notes?note=1`, "profile-a", 20000);
  if (!dump.stdout) { failures += fail("Edge --dump-dom 失败：" + String(dump.stderr || "").slice(0, 200)); }
  fs.writeFileSync(domPath, dump.stdout || "", "utf8");
  const a = spawnSync(process.execPath, [path.join(SCRIPT_DIR, "assert-dom.mjs")], {
    encoding: "utf8", maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, BASE, RUNTIME_DOM: domPath },
  });
  process.stdout.write(a.stdout || "");
  if (a.status !== 0) failures += fail(`A 段断言脚本退出码 ${a.status}（非 0 不可计为通过）`);
  if (countPass(a.stdout) < EXPECTED.a) {
    failures += fail(`A 段 PASS 仅 ${countPass(a.stdout)} 条，少于期望 ${EXPECTED.a}`);
  }
  failures += countFail(a.stdout);

  /* ---------- B) 浏览器内验收台 ---------- */
  console.log(`\n########## B) 视图验收台（期望 ${EXPECTED.b}/${EXPECTED.b}） ##########`);
  const run = dumpDom(`${BASE}/__harness.html`, "profile-b", 80000);
  const m = /<pre id="selftest">([\s\S]*?)<\/pre>/.exec(run.stdout || "");
  if (!m) {
    failures += fail("B 段未取到验收台结果块");
  } else {
    const text = decode(m[1]);
    console.log(text.trim());
    if (/^RUNNING\s*$/m.test(text)) failures += fail("B 段结果块停留在 RUNNING（脚本未完成或崩溃）");
    if (!/===\s*.*通过\s*===\s*$/m.test(text.trim())) failures += fail("B 段结果块缺少完成标记");
    if (countPass(text) < EXPECTED.b) failures += fail(`B 段 PASS 仅 ${countPass(text)} 条，少于期望 ${EXPECTED.b}`);
    failures += countFail(text);
  }

  /* ---------- C) 注册自动登录失败分支 ---------- */
  console.log(`\n########## C) 注册自动登录失败分支（期望 ${EXPECTED.c}/${EXPECTED.c}） ##########`);
  const loginRun = dumpDom(`${BASE}/__harness-login.html`, "profile-c", 40000);
  const m2 = /<pre id="selftest">([\s\S]*?)<\/pre>/.exec(loginRun.stdout || "");
  if (!m2) {
    failures += fail("C 段未取到结果块");
  } else {
    const text2 = decode(m2[1]);
    console.log(text2.trim());
    if (/^RUNNING\s*$/m.test(text2)) failures += fail("C 段结果块停留在 RUNNING（脚本未完成或崩溃）");
    if (!/===\s*.*通过\s*===\s*$/m.test(text2.trim())) failures += fail("C 段结果块缺少完成标记");
    if (countPass(text2) < EXPECTED.c) failures += fail(`C 段 PASS 仅 ${countPass(text2)} 条，少于期望 ${EXPECTED.c}`);
    failures += countFail(text2);
  }
} catch (e) {
  console.error("验收套件异常：" + e.message);
  failures += 1;
} finally {
  try { mock.kill(); } catch { /* 已退出 */ }
}

console.log(`\n=== 合计失败 ${failures} 项 ===`);
process.exit(failures ? 1 : 0);
