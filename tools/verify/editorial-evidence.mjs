/**
 * 证据导出：打印真实 API 的 editorial 字段与三类页面的实际展示文本。
 * 用法：node tools/verify/editorial-evidence.mjs [baseUrl]
 */
import { Browser, sleep } from '../../frontend/src/editor/lab/cdp.mjs'

const BASE = process.argv[2] ?? 'http://127.0.0.1:8105'
const USER = process.env.KB_VERIFY_USER ?? '14chen'
const PASS = process.env.KB_VERIFY_PASS ?? 'verify-pass-2026'

const browser = await Browser.launch({})
try {
  const page = await browser.newPage(BASE)
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await page.eval(`(async () => fetch('/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ username: ${JSON.stringify(USER)}, password: ${JSON.stringify(PASS)} }) }).then(r => r.status))()`)
  await page.send('Page.reload', { ignoreCache: true })
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })

  const api = await page.eval(`(async () => {
    const r = await fetch('/api/briefing/items?size=2');
    const data = await r.json();
    return { status: r.status, total: data.total,
      editorial: data.items?.[0]?.editorial ?? null };
  })()`)
  console.log('API /api/briefing/items →', JSON.stringify(api, null, 2))

  const visit = async (hash, selector) => {
    await page.eval(`location.hash = ${JSON.stringify(hash)}`)
    await page.waitFor(`document.querySelector(${JSON.stringify(selector)}) !== null`, { timeout: 20000 })
    await sleep(700)
    return page.eval(`(() => {
      const b = document.querySelector(${JSON.stringify(selector)});
      return { text: b?.innerText.slice(0, 500), marks: document.querySelectorAll('.kb-editorial__mark').length,
        sources: [...document.querySelectorAll('.kb-editorial__sources a')].map(a => a.href).slice(0, 3) };
    })()`)
  }
  for (const [name, hash, selector] of [
    ['简报', '#/briefing', '.kb-editorial'],
    ['周报', '#/weekly', '.kb-editorial'],
    ['笔记', '#/notes/1', '.kb-editorial'],
  ]) {
    console.log(`${name}页面 →`, JSON.stringify(await visit(hash, selector), null, 2))
  }
  console.log('consoleErrors =', JSON.stringify(page.consoleErrors))
} finally {
  await browser.close()
}
