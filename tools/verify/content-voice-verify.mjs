/**
 * 内容体验验收：一句话先行、要点可展开、来源可核对。
 * 用法：node tools/verify/content-voice-verify.mjs [baseUrl]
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

  await page.eval('location.hash = "#/briefing"')
  await page.waitFor('document.querySelectorAll(".vw-brief__pick-card").length > 0', { timeout: 20000 })
  await sleep(600)
  const brief = await page.eval(`(() => ({
    cards: document.querySelectorAll('.vw-brief__pick-card').length,
    sample: document.querySelector('.vw-brief__pick-card')?.innerText.slice(0, 120),
    why: document.querySelectorAll('.vw-brief__pick-why').length,
    details: document.querySelectorAll('.vw-brief__pick-details').length,
    open: [...document.querySelectorAll('.vw-brief__pick-details')].filter(d => d.open).length
  }))()`)
  check('简报卡片有一句话且要点默认折叠', brief.why > 0 && brief.details > 0 && brief.open === 0, JSON.stringify(brief))

  await page.eval('location.hash = "#/weekly"')
  await sleep(1800)
  const weekly = await page.eval(`(() => ({
    cards: document.querySelectorAll('.vw-weekly__card').length,
    essence: [...document.querySelectorAll('.vw-weekly__card-value')]
      .map(e => e.textContent.trim()).filter(t => /本周新增|首次进榜/.test(t)).length,
    sources: document.querySelectorAll('.vw-weekly__card-source').length
  }))()`)
  check('周报卡片先显示一句话', weekly.cards > 0 && weekly.essence === weekly.cards, JSON.stringify(weekly))
  check('周报卡片有可核对的来源链接', weekly.sources > 0, JSON.stringify(weekly))
  check('无 console 错误', page.consoleErrors.length === 0, page.consoleErrors.slice(0, 3).join(' | '))
  const failed = results.filter((r) => !r.ok)
  console.log(`RESULT ${results.length - failed.length}/${results.length}`)
  if (failed.length) process.exitCode = 1
} finally {
  await browser.close()
}
