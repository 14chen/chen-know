/**
 * 周报 V2 模板验收：页面标签「一句话场景」+ 笔记正文 8 节顺序。
 * 用法：node tools/verify/weekly-template-verify.mjs [baseUrl]
 */
import { Browser, sleep } from '../../frontend/src/editor/lab/cdp.mjs'

const BASE = process.argv[2] ?? 'http://127.0.0.1:8105'
const USER = process.env.KB_VERIFY_USER ?? '14chen'
const PASS = process.env.KB_VERIFY_PASS ?? 'verify-pass-2026'
const results = []
const check = (name, ok, extra = '') => {
  results.push({ name, ok: !!ok })
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok ? '' : '   >> ' + String(extra).slice(0, 260)))
}

const browser = await Browser.launch({})
try {
  const page = await browser.newPage(BASE)
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await page.eval(`(async () => fetch('/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ username: ${JSON.stringify(USER)}, password: ${JSON.stringify(PASS)} }) }).then(r => r.status))()`)
  await page.send('Page.reload', { ignoreCache: true })
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await page.eval('location.hash = "#/weekly"')
  await page.waitFor('document.querySelectorAll(".vw-weekly__card").length > 0', { timeout: 20000 })
  await sleep(800)

  const view = await page.eval(`({
    labels: document.querySelectorAll('.kb-editorial__label').length,
    scene: [...document.querySelectorAll('.kb-editorial__label')].filter(e => e.textContent.trim() === '一句话场景').length,
    cards: document.querySelectorAll('.vw-weekly__card').length
  })`)
  check('周报卡片标签为「一句话场景」', view.cards > 0 && view.scene === view.labels && view.scene > 0,
    JSON.stringify(view))

  const note = await page.eval(`(async () => {
    const weeks = await (await fetch('/api/weekly/weeks')).json();
    if (!weeks.length) return null;
    const detail = await (await fetch('/api/weekly/week/' + encodeURIComponent(weeks[0].isoWeek))).json();
    const id = detail.projects?.[0]?.noteId;
    if (!id) return null;
    const n = await (await fetch('/api/notes/' + id)).json();
    return { content: n.content || '' };
  })()`)
  const headings = ['## ① 一句话场景', '## ② 成品长什么样', '## ③ 它替你省掉什么',
    '## ④ 你需要付出什么', '## ⑤ 不适合谁', '## ⑥ 同类替代', '⑦ 想动手再看', '⑧ 技术栈与仓库信息']
  const content = note?.content || ''
  let last = -1
  let ordered = true
  for (const heading of headings) {
    const at = content.indexOf(heading)
    if (at <= last) { ordered = false; break }
    last = at
  }
  check('笔记正文按 8 节顺序排列', ordered && content.length > 0, JSON.stringify({ ordered, len: content.length }))
  check('旧「一句话价值」不再出现', !content.includes('**一句话价值**：'))
  check('无 console 错误', page.consoleErrors.length === 0, page.consoleErrors.slice(0, 3).join(' | '))
  const failed = results.filter((r) => !r.ok)
  console.log(`RESULT ${results.length - failed.length}/${results.length}`)
  if (failed.length) process.exitCode = 1
} finally {
  await browser.close()
}
