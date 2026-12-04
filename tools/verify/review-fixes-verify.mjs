/**
 * 审查修复验收：周报周次切换不被异步反向同步回滚；简报搜索输入不被旧 URL 回声覆盖。
 * 用法：node tools/verify/review-fixes-verify.mjs [baseUrl]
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
  await sleep(600)

  // 周报：选择另一周，URL 与下拉框必须一致且详情跟随
  await page.eval('location.hash = "#/weekly"')
  await page.waitFor('document.querySelectorAll(".vw-weekly__weekpick option").length > 1', { timeout: 20000 })
  await sleep(600)
  const weeks = await page.eval(`[...document.querySelectorAll('.vw-weekly__weekpick option')].map(o => o.value)`)
  const target = weeks[1]
  await page.eval(`(() => { const s = document.querySelector('.vw-weekly__weekpick select'); s.value = ${JSON.stringify(target)};
    s.dispatchEvent(new Event('change', { bubbles: true })); })()`)
  await sleep(1400)
  const weekly = await page.eval(`({ hash: location.hash,
    selected: document.querySelector('.vw-weekly__weekpick select')?.value,
    heading: document.querySelector('.vw-weekly__subhead')?.textContent.trim() })`)
  check('切换周次后 URL 与下拉框一致', weekly.hash.includes('week=' + target) && weekly.selected === target,
    JSON.stringify({ weeks, weekly }))

  // 简报：防抖推送后立即继续输入，旧 URL 回声不能覆盖新草稿
  await page.eval('location.hash = "#/briefing"')
  await sleep(1500)
  const briefState = await page.eval(`({ url: location.href, cards: document.querySelectorAll('.vw-brief__card').length,
    inputs: document.querySelectorAll('.vw-brief__search input').length })`)
  check('简报视图已加载', briefState.inputs > 0, JSON.stringify(briefState))
  if (briefState.inputs === 0) throw new Error('简报视图未渲染搜索框：' + JSON.stringify(briefState))
  await page.eval(`(() => { const i = document.querySelector('.vw-brief__search input');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(i, 'react'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`)
  await sleep(300) // 等防抖把 react 推给 URL
  await page.eval(`(() => { const i = document.querySelector('.vw-brief__search input');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(i, 'reactive'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`)
  await sleep(1200)
  const draft = await page.eval(`document.querySelector('.vw-brief__search input')?.value`)
  check('搜索草稿未被旧 URL 回声覆盖', draft === 'reactive', String(draft))
  check('无 console 错误', page.consoleErrors.length === 0, page.consoleErrors.slice(0, 3).join(' | '))
  const failed = results.filter((r) => !r.ok)
  console.log(`RESULT ${results.length - failed.length}/${results.length}`)
  if (failed.length) process.exitCode = 1
} finally {
  await browser.close()
}
