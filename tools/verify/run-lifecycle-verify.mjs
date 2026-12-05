/**
 * run-lifecycle 验收：异步生成在进度到达终态后回显结果，不出现「轮询超时」假失败。
 * 用法：node tools/verify/run-lifecycle-verify.mjs [baseUrl] [briefing|weekly]
 */
import { Browser, sleep } from '../../frontend/src/editor/lab/cdp.mjs'

const BASE = process.argv[2] ?? 'http://127.0.0.1:8105'
const MODULE = process.argv[3] ?? 'weekly'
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
  await page.eval(`location.hash = "#/${MODULE}"`)
  await sleep(1200)

  const selector = MODULE === 'weekly' ? '.vw-weekly__run' : '.vw-brief__actions button:first-child'
  const clicked = await page.eval(`(() => { const b = document.querySelector(${JSON.stringify(selector)}); if (!b) return false; b.click(); return true })()`)
  check('找到并点击生成按钮', clicked, selector)

  let terminal = null
  for (let i = 0; i < 180; i += 1) {
    await sleep(1000)
    const state = await page.eval(`(() => {
      const banner = document.querySelector('.vw-weekly__banner, .vw-brief__progress')
      return { text: banner?.innerText || '', running: document.querySelector(${JSON.stringify(selector)})?.getAttribute('aria-busy') === 'true' }
    })()`)
    if (/成功|部分完成|已存在|失败|取消|超时|重试/.test(state.text) && !state.running) {
      terminal = state.text
      break
    }
  }
  check('生成进入终态回显', terminal !== null, '等待 180s 内未出现终态文案')
  check('未出现进度轮询超时假失败', terminal !== null && !terminal.includes('轮询超时'), String(terminal))
  check('无 console 错误', page.consoleErrors.length === 0, page.consoleErrors.slice(0, 3).join(' | '))
  const failed = results.filter((r) => !r.ok)
  console.log(`RESULT ${results.length - failed.length}/${results.length}`)
  if (failed.length) process.exitCode = 1
} finally {
  await browser.close()
}
