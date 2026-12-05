/**
 * N-01 验收（CDP，真浏览器）：阅读态 note 正文里的裸 URL 可点击打开新标签。
 * 用法：node tools/verify/note-url-click-verify.mjs [baseUrl] [noteId]
 */
import { Browser, sleep } from '../../frontend/src/editor/lab/cdp.mjs'

const BASE = process.argv[2] ?? 'http://127.0.0.1:8103'
const NOTE_ID = process.argv[3] ?? '115'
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
  await page.eval(`(async () => {
    const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: ${JSON.stringify(USER)}, password: ${JSON.stringify(PASS)} }) })
    localStorage.setItem('kb.read.mode', '1')
    return r.status
  })()`)
  await page.send('Page.reload', { ignoreCache: true })
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await sleep(700)

  await page.send('Page.navigate', { url: `${BASE}/#/notes/${NOTE_ID}` })
  await page.waitFor('document.querySelectorAll(".cm-kb-link").length > 0', { timeout: 20000 })
  await sleep(500)

  const before = await page.eval(`(() => ({
    url: location.href,
    links: document.querySelectorAll('.cm-kb-link').length,
    sample: document.querySelector('.cm-kb-link')?.textContent.trim(),
    editable: document.querySelector('.cm-content')?.getAttribute('contenteditable'),
  }))()`)
  check('阅读态渲染出 URL 装饰且不可编辑', before.links > 0 && before.editable === 'false', JSON.stringify(before))

  await page.eval(`document.querySelector('.cm-kb-link').scrollIntoView({ block: 'center' })`)
  await sleep(350)
  const rect = await page.rectOf('.cm-kb-link')
  const hit = await page.eval(`(() => { const a = document.querySelector('.cm-kb-link'); const r = a.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!e && (e === a || a.contains(e)) })()`)
  await page.clickRect(rect)
  await sleep(1500)

  const targets = await browser.cdp.send('Target.getTargets')
  const opened = targets.targetInfos.filter((t) => t.type === 'page' && /^https?:/.test(t.url) && !t.url.includes(BASE))
  const after = await page.eval('location.href')
  // hit 只作诊断：装饰可能被 CodeMirror 拆成多层 span，elementFromPoint 未必命中同一节点，
  // 真正的行为证据是「新标签 URL 正确 + 原页面没被替换」。
  check('点击正文 URL 在新标签打开且原页面不变',
    opened.length > 0 && after === before.url,
    `hit=${hit} opened=${opened.map((t) => t.url).join(', ')} before=${before.url} after=${after}`)
  for (const t of opened) await browser.cdp.send('Target.closeTarget', { targetId: t.targetId })

  // 键盘可达：聚焦阅读态链接后按 Enter，同样在新标签打开
  await page.eval(`document.querySelector('.cm-kb-link').focus()`)
  const focused = await page.eval(`document.activeElement?.classList.contains('cm-kb-link')`)
  for (const type of ['keyDown', 'keyUp']) {
    await page.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  }
  await sleep(1400)
  const keyboardTargets = await browser.cdp.send('Target.getTargets')
  const keyboardOpened = keyboardTargets.targetInfos.filter((t) => t.type === 'page'
    && /^https?:/.test(t.url) && !t.url.includes(BASE))
  check('阅读态链接 Enter 可打开', focused === true && keyboardOpened.length > 0,
    `focused=${focused} opened=${keyboardOpened.map((t) => t.url).join(', ')}`)
  for (const t of keyboardOpened) await browser.cdp.send('Target.closeTarget', { targetId: t.targetId })

  // 编辑态不应被链接点击抢走：需求只在阅读态跳转，编辑态点击应只放光标
  await page.eval(`localStorage.setItem('kb.read.mode', '0')`)
  await page.send('Page.reload', { ignoreCache: true })
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await sleep(700)
  await page.eval(`document.querySelector('.cm-kb-link').scrollIntoView({ block: 'center' })`)
  await sleep(300)
  const editRect = await page.rectOf('.cm-kb-link')
  if (editRect) {
    await page.clickRect(editRect)
    await sleep(1000)
  }
  const afterEdit = await page.eval('location.href')
  const editTargets = await browser.cdp.send('Target.getTargets')
  const editOpened = editTargets.targetInfos.filter((t) => t.type === 'page' && /^https?:/.test(t.url) && !t.url.includes(BASE))
  check('编辑态点链接不跳转', editOpened.length === 0 && afterEdit === before.url,
    `opened=${editOpened.map((t) => t.url).join(', ')} url=${afterEdit}`)
  for (const t of editOpened) await browser.cdp.send('Target.closeTarget', { targetId: t.targetId })

  // 安全回归：表格单元格里的 Markdown 链接不能把 javascript: 变成可点 href
  const probe = await page.eval(`(async () => {
    const r = await fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '链接协议探针', content: '| 列 |\\n|---|\\n| [点我](javascript:window.__pwned=1) |' }) })
    return await r.json()
  })()`)
  await page.eval(`location.hash = "#/notes/${probe.id}"`)
  await page.send('Page.reload', { ignoreCache: true })
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await sleep(600)
  await page.waitFor('document.querySelector(".cm-content")?.textContent.includes("点我")', { timeout: 15000 })
  await sleep(400)
  const unsafe = await page.eval(`(() => ({
    total: document.querySelectorAll('.cm-content a').length,
    js: document.querySelectorAll('.cm-content a[href^="javascript:"]').length,
    hrefs: [...document.querySelectorAll('.cm-content a')].map(a => a.getAttribute('href')).slice(0, 5),
  }))()`)
  check('正文链接不含 javascript: 协议', unsafe.js === 0, JSON.stringify(unsafe))
  await page.eval(`(async () => { await fetch('/api/notes/${probe.id}', { method: 'DELETE' }) })()`)

  // 真实点击路径：阅读态点 [文字](javascript:…) 不得执行脚本，也不得创建新标签
  const clickProbe = await page.eval(`(async () => {
    const r = await fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '协议点击探针', content: '安全探针' + String.fromCharCode(10) + '[恶意链接](javascript:window.__pwned=1)' }) })
    return await r.json()
  })()`)
  await page.eval(`localStorage.setItem('kb.read.mode', '1')`)
  await page.eval(`location.hash = "#/notes/${clickProbe.id}"`)
  await page.send('Page.reload', { ignoreCache: true })
  await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
  await page.waitFor('document.querySelector(".cm-kb-link")?.textContent.includes("恶意链接")', { timeout: 15000 })
  await sleep(300)
  const linkFacts = await page.eval(`(() => { const a = document.querySelector('.cm-kb-link'); return {
    role: a?.getAttribute('role'), tabindex: a?.getAttribute('tabindex') } })()`)
  check('阅读态链接有可聚焦的 link 语义', linkFacts.role === 'link' && linkFacts.tabindex === '0', JSON.stringify(linkFacts))
  const clickRect2 = await page.rectOf('.cm-kb-link')
  if (clickRect2) await page.clickRect(clickRect2)
  await sleep(700)
  const pwned = await page.eval('window.__pwned === 1')
  const targets2 = await browser.cdp.send('Target.getTargets')
  const opened2 = targets2.targetInfos.filter((t) => t.type === 'page' && /^https?:/.test(t.url) && !t.url.includes(BASE))
  check('阅读态点击 javascript: 链接不执行脚本、不跳转',
    !pwned && opened2.length === 0, `pwned=${pwned} opened=${opened2.map((t) => t.url).join(', ')}`)
  for (const t of opened2) await browser.cdp.send('Target.closeTarget', { targetId: t.targetId })
  await page.eval(`(async () => { await fetch('/api/notes/${clickProbe.id}', { method: 'DELETE' }) })()`)

  check('无 console 错误', page.consoleErrors.length === 0, page.consoleErrors.slice(0, 3).join(' | '))
  const failed = results.filter((r) => !r.ok)
  console.log(`RESULT ${results.length - failed.length}/${results.length}`)
  if (failed.length) process.exitCode = 1
} finally {
  await browser.close()
}
