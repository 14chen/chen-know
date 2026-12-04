/**
 * N-05 验收：最近搜索词以常驻 chips 展示，点击即重新搜索。
 * 用法：node tools/verify/search-history-chips-verify.mjs [baseUrl]
 */
import { Browser, sleep } from '../../frontend/src/editor/lab/cdp.mjs'

const BASE = process.argv[2] ?? 'http://127.0.0.1:8105'
const USER = process.env.KB_VERIFY_USER ?? '14chen'
const PASS = process.env.KB_VERIFY_PASS ?? 'verify-pass-2026'
const WORD = 'verify-chip-2026'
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
  await sleep(500)
  await page.eval(`location.hash = "#/search?q=${encodeURIComponent(WORD)}"`)
  await sleep(1200)
  await page.eval('location.hash = "#/search"')
  await sleep(600)

  const facts = await page.eval(`(() => {
    const box = document.querySelector('.vw-search-chips')
    return { exists: !!box, text: box?.innerText.trim() || '',
      buttons: [...(box?.querySelectorAll('button') || [])].map(b => b.textContent.trim()),
      stored: localStorage.getItem('kb.search.history') }
  })()`)
  check('搜索后有常驻 chips 容器', facts.exists, JSON.stringify(facts))
  check('最近搜索词出现在 chips 中', facts.buttons.includes(WORD), JSON.stringify(facts))
  check('历史写入 localStorage', (facts.stored || '').includes(WORD), JSON.stringify(facts))

  if (facts.exists) {
    const index = facts.buttons.indexOf(WORD)
    if (index >= 0) {
      const rect = await page.rectOf('.vw-search-chips button:nth-of-type(' + (index + 1) + ')')
      await page.clickRect(rect)
      await sleep(900)
      const url = await page.eval('location.hash')
      check('点击 chip 触发搜索', decodeURIComponent(url).includes(WORD), url)
    }
  }
  check('无 console 错误', page.consoleErrors.length === 0, page.consoleErrors.slice(0, 3).join(' | '))
  const failed = results.filter((r) => !r.ok)
  console.log(`RESULT ${results.length - failed.length}/${results.length}`)
  if (failed.length) process.exitCode = 1
} finally {
  await browser.close()
}
