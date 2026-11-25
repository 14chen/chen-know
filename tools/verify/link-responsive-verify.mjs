/**
 * 外链 + 响应式验收（CDP，真浏览器）。
 * 用法：node tools/verify/link-responsive-verify.mjs [baseUrl]
 * 证据：tools/verify/link-shots/*.png
 */
import { Browser, sleep } from '../../frontend/src/editor/lab/cdp.mjs'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const BASE = process.argv[2] ?? 'http://127.0.0.1:8102'
const USER = process.env.KB_VERIFY_USER ?? '14chen'
const PASS = process.env.KB_VERIFY_PASS ?? 'verify-pass-2026'
const SHOTS = fileURLToPath(new URL('./link-shots/', import.meta.url))
mkdirSync(SHOTS, { recursive: true })

const results = []
const check = (name, ok, extra = '') => {
  results.push({ name, ok: !!ok, extra: String(extra).slice(0, 240) })
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok ? '' : '   >> ' + String(extra).slice(0, 240)))
}

const VIEWS = [
  { id: 'briefing', url: `${BASE}/#/briefing`, sel: '.vw-brief__pick-link', label: '打开原文' },
  { id: 'weekly', url: `${BASE}/#/weekly?week=2026-W48`, sel: '.vw-weekly__projlink', label: '打开仓库' },
]

async function main() {
  const browser = await Browser.launch({})
  try {
    const page = await browser.newPage(BASE)
    await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
    const login = await page.eval(`(async () => {
      const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: ${JSON.stringify(USER)}, password: ${JSON.stringify(PASS)} }) })
      return r.status
    })()`)
    check('登录测试账号', login === 200, `status=${login}`)
    // 登录后必须整页刷新：hash 导航不会让 React 重新读取会话
    await page.send('Page.reload', { ignoreCache: true })
    await page.waitFor('document.readyState === "complete"', { timeout: 20000 })
    await sleep(600)

    for (const [w, h] of [[1440, 900], [768, 1024], [375, 812]]) {
      await page.setViewport(w, h, { mobile: w < 500 })
      await page.setTouch(w < 500)
      for (const view of VIEWS) {
        await page.send('Page.navigate', { url: view.url })
        await page.waitFor(`document.querySelectorAll('${view.sel}').length > 0`, { timeout: 20000 })
        await sleep(500)
        const m = await page.eval(`(() => {
          const links = [...document.querySelectorAll('${view.sel}')]
          const a = links[0]
          const r = a.getBoundingClientRect()
          const probe = document.createElement('span'); probe.style.color = 'var(--accent)'; document.body.appendChild(probe)
          const accent = getComputedStyle(probe).color; probe.remove()
          return {
            vp: [innerWidth, innerHeight],
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            count: links.length,
            badAttrs: links.filter(x => x.target !== '_blank' || !/noopener/.test(x.rel) || !/^https?:\\/\\//.test(x.href)).length,
            labelsOk: links.every(x => x.textContent.trim() === '${view.label}'),
            underline: getComputedStyle(a).textDecorationLine.includes('underline'),
            themeColor: getComputedStyle(a).color === accent,
            rect: [Math.round(r.width), Math.round(r.height)],
            sampleHref: a.href,
          }
        })()`)
        const tag = `${view.id}-${w}`
        await page.screenshot(`${SHOTS}${tag}.png`)
        check(`${tag} 外链属性安全且文本可读`, m.badAttrs === 0 && m.labelsOk, JSON.stringify(m))
        check(`${tag} 无横向溢出`, m.overflow === 0, `overflow=${m.overflow}`)
        check(`${tag} 颜色跟随主题色且有下划线`, m.themeColor && m.underline, `color=${m.themeColor} underline=${m.underline}`)
        if (w === 375) check(`${tag} 点击热区不少于 44px`, m.rect[0] >= 44 && m.rect[1] >= 44, `rect=${m.rect.join('x')}`)

        // 点击测试：真鼠标点击，必须在新标签打开，原页面不被替换
        if ((w === 1440 && view.id === 'briefing') || (w === 375 && view.id === 'weekly')) {
          await page.eval(`document.querySelector('${view.sel}').scrollIntoView({ block: 'center' })`)
          await sleep(350)
          const rect = await page.rectOf(view.sel)
          const inView = await page.eval(`(() => { const r = document.querySelector('${view.sel}').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight })()`)
          const hit = await page.eval(`(() => { const a = document.querySelector('${view.sel}'); const r = a.getBoundingClientRect(); const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!el && (el === a || a.contains(el)) })()`)
          const before = await page.eval('location.href')
          await page.clickRect(rect)
          await sleep(1200)
          const targets = await browser.cdp.send('Target.getTargets')
          const opened = targets.targetInfos.filter((t) => t.type === 'page' && /^https?:/.test(t.url) && !t.url.includes(BASE))
          const after = await page.eval('location.href')
          check(`${tag} 点击在新标签打开且原页面不变`,
            inView && hit && opened.some((t) => t.url === m.sampleHref) && before === after,
            `inView=${inView} hit=${hit} rect=${JSON.stringify(rect)} opened=${opened.map((t) => t.url).join(', ')} before=${before} after=${after}`)
          for (const t of opened) await browser.cdp.send('Target.closeTarget', { targetId: t.targetId })
        }
      }
    }
    check('全流程无 console 错误', page.consoleErrors.length === 0, page.consoleErrors.slice(0, 3).join(' | '))
    const failed = results.filter((r) => !r.ok)
    console.log(`RESULT ${results.length - failed.length}/${results.length}`)
    if (failed.length) process.exitCode = 1
  } finally {
    await browser.close()
  }
}

await main()
