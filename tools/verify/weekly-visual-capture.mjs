/**
 * 周报模板视觉对照截图。
 * 用法：node tools/verify/weekly-visual-capture.mjs [baseUrl] [before|after]
 * 输出：docs/images/weekly-template-<phase>/{cards,note}.png
 */
import { mkdirSync } from 'node:fs'
import { Browser, sleep } from '../../frontend/src/editor/lab/cdp.mjs'

const BASE = process.argv[2] ?? 'http://127.0.0.1:8106'
const PHASE = process.argv[3] ?? 'after'
const OUT = `docs/images/weekly-template-${PHASE}`
const USER = process.env.KB_VERIFY_USER ?? '14chen'
const PASS = process.env.KB_VERIFY_PASS ?? 'verify-pass-2026'
mkdirSync(OUT, { recursive: true })

const browser = await Browser.launch({})
try {
  const page = await browser.newPage(BASE)
  await page.setViewport(1440, 900)
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await page.eval(`(async () => { await fetch('/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ username: ${JSON.stringify(USER)}, password: ${JSON.stringify(PASS)} }) });
    localStorage.setItem('kb.read.mode', '1'); })()`)
  await page.send('Page.reload', { ignoreCache: true })
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await page.eval('location.hash = "#/weekly"')
  await page.waitFor('document.querySelectorAll(".vw-weekly__card").length > 0', { timeout: 20000 })
  await sleep(900)
  await page.screenshot(`${OUT}/cards.png`)
  console.log('SHOT', `${OUT}/cards.png`)

  const noteId = await page.eval(`(async () => {
    const weeks = await (await fetch('/api/weekly/weeks')).json();
    const detail = await (await fetch('/api/weekly/week/' + encodeURIComponent(weeks[0].isoWeek))).json();
    return detail.projects?.[0]?.noteId;
  })()`)
  console.log('NOTE_ID', noteId)
  await page.send('Page.navigate', { url: `${BASE}/#/notes/${noteId}` })
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await sleep(1500)
  console.log('CONSOLE', page.consoleErrors.slice(0, 3).join(' | '))
  console.log('DOM', await page.eval(`({ editor: document.querySelectorAll('.cm-editor').length,
    content: document.querySelectorAll('.cm-content').length,
    read: document.querySelectorAll('.kb-read-surface').length })`))
  await page.waitFor('!!document.querySelector(".cm-content")', { timeout: 20000 })
  await sleep(900)
  await page.eval(`window.scrollTo(0, document.body.scrollHeight)`)
  await sleep(500)
  const details = await page.eval(`({ count: document.querySelectorAll('.cm-kb-details').length,
    open: [...document.querySelectorAll('.cm-kb-details')].filter(d => d.open).length })`)
  console.log('DETAILS', JSON.stringify(details))
  if (details.count > 0) {
    await page.eval(`document.querySelector('.cm-kb-details summary').scrollIntoView({ block: 'center' })`)
    await sleep(300)
    const summaryRect = await page.rectOf('.cm-kb-details summary')
    await page.clickRect(summaryRect)
    await sleep(300)
    const opened = await page.eval(`document.querySelector('.cm-kb-details')?.open === true`)
    console.log('DETAILS_CLICK', opened)
  }
  await page.screenshot(`${OUT}/note.png`)
  console.log('SHOT', `${OUT}/note.png`)
} finally {
  await browser.close()
}
