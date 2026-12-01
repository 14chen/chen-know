/**
 * N-02 验收：周报项目详情抽屉与 Top3 展示一致的星增 sparkline。
 * 用法：node tools/verify/weekly-drawer-verify.mjs [baseUrl]
 */
import { Browser, sleep } from '../../frontend/src/editor/lab/cdp.mjs'

const BASE = process.argv[2] ?? 'http://127.0.0.1:8104'
const USER = process.env.KB_VERIFY_USER ?? '14chen'
const PASS = process.env.KB_VERIFY_PASS ?? 'verify-pass-2026'
const results = []
const check = (name, ok, extra = '') => {
  results.push({ name, ok: !!ok })
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok ? '' : '   >> ' + String(extra).slice(0, 240)))
}

const browser = await Browser.launch({})
try {
  const page = await browser.newPage(BASE)
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await page.eval(`(async () => fetch('/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ username: ${JSON.stringify(USER)}, password: ${JSON.stringify(PASS)} }) }).then(r => r.status))()`)
  await page.send('Page.reload', { ignoreCache: true })
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await sleep(600)
  await page.send('Page.navigate', { url: `${BASE}/#/weekly?week=2026-W48` })
  await page.waitFor('document.querySelectorAll(".vw-weekly__projlist button").length > 0', { timeout: 15000 })
  await sleep(600)

  const rect = await page.rectOf('.vw-weekly__projlist button')
  await page.clickRect(rect)
  await page.waitFor('document.querySelector(".vw-weekly__drawer")?.open === true', { timeout: 10000 })
  await sleep(900)
  const facts = await page.eval(`(() => {
    const d = document.querySelector('.vw-weekly__drawer')
    return { open: d?.open, sparks: d?.querySelectorAll('svg.vw-weekly__spark').length,
      hasLink: !!d?.querySelector('.vw-brief__link'), text: d?.innerText.slice(0, 160) }
  })()`)
  check('抽屉已打开', facts.open === true, JSON.stringify(facts))
  check('抽屉内含 star 趋势 sparkline', facts.sparks === 1, JSON.stringify(facts))
  check('抽屉内仍有打开仓库链接', facts.hasLink === true, JSON.stringify(facts))
  check('无 console 错误', page.consoleErrors.length === 0, page.consoleErrors.slice(0, 3).join(' | '))
  const failed = results.filter((r) => !r.ok)
  console.log(`RESULT ${results.length - failed.length}/${results.length}`)
  if (failed.length) process.exitCode = 1
} finally {
  await browser.close()
}
