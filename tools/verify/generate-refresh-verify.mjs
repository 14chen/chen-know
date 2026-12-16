/**
 * 回归：点击「立即生成」后，简报/周报页面必须自动出现新结果，无需手动刷新。
 * 用法：node tools/verify/generate-refresh-verify.mjs [baseUrl] [briefing|weekly]
 */
import { Browser, sleep } from '../../frontend/src/editor/lab/cdp.mjs'

const BASE = process.argv[2] ?? 'http://127.0.0.1:8105'
const MODULE = process.argv[3] ?? 'weekly'
const USER = process.env.KB_VERIFY_USER ?? '14chen'
const PASS = process.env.KB_VERIFY_PASS ?? 'verify-pass-2026'
const results = []
const check = (name, ok, extra = '') => {
  results.push({ name, ok: !!ok })
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok ? '' : '   >> ' + String(extra).slice(0, 300)))
}

const browser = await Browser.launch({})
try {
  const page = await browser.newPage(BASE)
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await page.eval(`(async () => fetch('/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ username: ${JSON.stringify(USER)}, password: ${JSON.stringify(PASS)} }) }).then(r => r.status))()`)
  await page.send('Page.reload', { ignoreCache: true })
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await page.eval(`location.hash = ${JSON.stringify('#/' + MODULE)}`)
  await sleep(1500)

  const selector = MODULE === 'weekly' ? '.vw-weekly__run' : '.vw-brief__actions button:first-child'
  const snapshot = () => page.eval(`(() => ({
    history: document.querySelectorAll('${MODULE === 'weekly' ? '.vw-weekly__table tbody tr' : '.vw-brief__table--runs tbody tr'}').length,
    firstRow: document.querySelector('${MODULE === 'weekly' ? '.vw-weekly__table tbody tr' : '.vw-brief__table--runs tbody tr'}')?.innerText?.slice(0, 120) || '',
    cards: document.querySelectorAll('${MODULE === 'weekly' ? '.vw-weekly__card' : '.vw-brief__pick-card'}').length,
    week: document.querySelector('.vw-weekly__week')?.textContent?.trim() || '',
    result: document.querySelector('${MODULE === 'weekly' ? '.vw-weekly__banner' : '.vw-brief__result'}')?.innerText?.slice(0, 160) || ''
  }))()`)

  const runId = () => page.eval(`(async () => {
    const data = await (await fetch('/api/${MODULE}/runs?limit=1')).json();
    return data.items?.[0]?.id ?? null;
  })()`)
  const before = await snapshot()
  const beforeRunId = await runId()
  await page.eval(`document.querySelector(${JSON.stringify(selector)}).click()`)
  let after = before
  for (let i = 0; i < 150; i += 1) {
    await sleep(1000)
    after = await snapshot()
    if (after.result && after.result !== before.result) break
  }
  check('点击后出现本次生成结果', after.result !== '' && after.result !== before.result,
    JSON.stringify({ before, after }))
  // 结果文案先出现，列表/卡片随后刷新：给最多 20s 等它完成
  for (let i = 0; i < 20; i += 1) {
    await sleep(1000)
    const next = await snapshot()
    const changed = next.history > before.history || next.firstRow !== before.firstRow
      || next.cards !== before.cards || next.week !== before.week
    if (changed) { after = next; break }
    after = next
  }
  const afterRunId = await runId()
  check('历史记录或当前周内容已刷新',
    afterRunId !== beforeRunId || after.history > before.history || after.firstRow !== before.firstRow
      || after.cards !== before.cards || after.week !== before.week,
    JSON.stringify({ beforeRunId, afterRunId,
      before: { history: before.history, firstRow: before.firstRow, cards: before.cards, week: before.week },
      after: { history: after.history, firstRow: after.firstRow, cards: after.cards, week: after.week } }))
  check('无 console 错误', page.consoleErrors.length === 0, page.consoleErrors.slice(0, 3).join(' | '))
  const failed = results.filter((r) => !r.ok)
  console.log(`RESULT ${results.length - failed.length}/${results.length}`)
  if (failed.length) process.exitCode = 1
} finally {
  await browser.close()
}
