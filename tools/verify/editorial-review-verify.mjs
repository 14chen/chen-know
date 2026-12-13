/**
 * 编辑按语验收：简报/周报/笔记三类视图均展示只读按语、圈点与来源。
 * 用法：node tools/verify/editorial-review-verify.mjs [baseUrl]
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

  const visit = async (hash, waitFor) => {
    await page.eval(`location.hash = ${JSON.stringify(hash)}`)
    await page.waitFor(waitFor, { timeout: 20000 })
    await sleep(800)
  }

  await visit('#/briefing', 'document.querySelectorAll(".vw-brief__pick-card").length > 0')
  const brief = await page.eval(`({ blocks: document.querySelectorAll('.kb-editorial').length,
    marks: document.querySelectorAll('.kb-editorial__mark').length,
    facts: document.querySelectorAll('.kb-editorial__facts li').length,
    sources: document.querySelectorAll('.kb-editorial__sources a').length })`)
  check('简报卡片显示按语与圈点', brief.blocks > 0 && brief.marks > 0, JSON.stringify(brief))
  check('简报按语带来源链接', brief.sources > 0, JSON.stringify(brief))

  await visit('#/weekly', 'document.querySelectorAll(".vw-weekly__card").length > 0')
  const weekly = await page.eval(`({ blocks: document.querySelectorAll('.kb-editorial').length,
    marks: document.querySelectorAll('.kb-editorial__mark').length })`)
  check('周报卡片显示按语与圈点', weekly.blocks > 0 && weekly.marks > 0, JSON.stringify(weekly))

  await visit('#/notes/1', '!!document.querySelector(".kb-read-surface")')
  const note = await page.eval(`({ blocks: document.querySelectorAll('.kb-editorial').length,
    marks: document.querySelectorAll('.kb-editorial__mark').length })`)
  check('笔记阅读态显示按语与圈点', note.blocks > 0 && note.marks > 0, JSON.stringify(note))
  check('无 console 错误', page.consoleErrors.length === 0, page.consoleErrors.slice(0, 3).join(' | '))
  const failed = results.filter((r) => !r.ok)
  console.log(`RESULT ${results.length - failed.length}/${results.length}`)
  if (failed.length) process.exitCode = 1
} finally {
  await browser.close()
}
