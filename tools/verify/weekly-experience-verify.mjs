/**
 * 周报体验 API 验收：项目卡片不再逐篇 GET 笔记正文，字段来自 /api/weekly/week/{week}。
 * 用法：node tools/verify/weekly-experience-verify.mjs [baseUrl]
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
  const requests = []
  const armed = []
  let armedOn = false
  page.cdp.on((msg) => {
    if (msg.method === 'Network.requestWillBeSent') {
      requests.push(msg.params.request.url)
      if (armedOn) armed.push(msg.params.request.url)
    }
  })
  await page.send('Network.enable')
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await page.eval(`(async () => fetch('/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ username: ${JSON.stringify(USER)}, password: ${JSON.stringify(PASS)} }) }).then(r => r.status))()`)
  await page.send('Page.reload', { ignoreCache: true })
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await page.eval('location.hash = "#/weekly"')
  await sleep(1200)          // 先让默认路由的遗留请求发完，再开始计数
  armedOn = true
  await sleep(2500)

  const facts = await page.eval(`(() => ({
    cards: document.querySelectorAll('.vw-weekly__card').length,
    sections: document.querySelectorAll('.vw-weekly__section').length,
    week: document.querySelector('.vw-weekly__week')?.textContent.trim(),
    text: document.body.innerText.slice(0, 160)
  }))()`)
  const noteDetails = armed.filter((url) => /\/api\/notes\/\d+(\?|$)/.test(url))
  const weekDetails = requests.filter((url) => /\/api\/weekly\/week\//.test(url))
  check('周报页已渲染', facts.sections >= 1, JSON.stringify(facts))
  check('项目卡片来自体验 API', weekDetails.length >= 1, JSON.stringify({ weekDetails, facts }))
  check('不再逐篇请求笔记正文', noteDetails.length === 0, JSON.stringify(noteDetails.slice(0, 5)))
  check('无 console 错误', page.consoleErrors.length === 0, page.consoleErrors.slice(0, 3).join(' | '))
  const failed = results.filter((r) => !r.ok)
  console.log(`RESULT ${results.length - failed.length}/${results.length}`)
  if (failed.length) process.exitCode = 1
} finally {
  await browser.close()
}
