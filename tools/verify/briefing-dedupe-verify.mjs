/**
 * N-04 验收：今日必读与全部条目的重复 URL 默认折叠，可显式展开。
 * 用法：node tools/verify/briefing-dedupe-verify.mjs [baseUrl]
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
  await page.eval('location.hash = "#/briefing"')
  await page.waitFor('document.querySelectorAll(".vw-brief__pick-card").length > 0', { timeout: 20000 })
  await sleep(1200)

  const facts = await page.eval(`(() => {
    const cards = [...document.querySelectorAll('.vw-brief__card')]
    const topSection = cards.find(c => c.querySelector('h2')?.textContent.includes('今日必读'))
    const allSection = cards.find(c => c.querySelector('h2')?.textContent.includes('全部条目'))
    const hrefs = sec => sec ? [...sec.querySelectorAll('.vw-brief__pick-card a.vw-brief__pick-link')]
      .map(a => a.getAttribute('href')) : []
    const toggle = allSection?.querySelector('.vw-brief__dup-toggle')
    return { top: hrefs(topSection), all: hrefs(allSection),
      toggle: !!toggle, pressed: toggle?.getAttribute('aria-pressed'),
      toggleText: toggle?.textContent.trim(), total: document.body.innerText.length }
  })()`)
  const overlap = facts.top.filter((href) => facts.all.includes(href))
  check('今日必读与全部条目都有条目', facts.top.length > 0 && facts.all.length > 0, JSON.stringify(facts))
  check('全部条目默认折叠重复 URL', overlap.length === 0, '重叠=' + overlap.length + ' ' + JSON.stringify(facts))
  check('提供显示重复的按钮且 aria-pressed=false', facts.toggle && facts.pressed === 'false', JSON.stringify(facts))

  if (facts.toggle) {
    await page.eval(`document.querySelector('.vw-brief__dup-toggle')?.scrollIntoView({ block: 'center' })`)
    await sleep(250)
    const rect = await page.rectOf('.vw-brief__dup-toggle')
    await page.clickRect(rect)
    await sleep(700)
    const expanded = await page.eval(`(() => {
      const cards = [...document.querySelectorAll('.vw-brief__card')]
      const topSection = cards.find(c => c.querySelector('h2')?.textContent.includes('今日必读'))
      const allSection = cards.find(c => c.querySelector('h2')?.textContent.includes('全部条目'))
      const hrefs = sec => [...sec.querySelectorAll('.vw-brief__pick-card a.vw-brief__pick-link')]
        .map(a => a.getAttribute('href'))
      const toggle = allSection.querySelector('.vw-brief__dup-toggle')
      const top = hrefs(topSection), all = hrefs(allSection)
      return { pressed: toggle.getAttribute('aria-pressed'), overlap: top.filter(h => all.includes(h)).length }
    })()`)
    check('展开后重复 URL 重现且 aria-pressed=true', expanded.pressed === 'true' && expanded.overlap > 0, JSON.stringify(expanded))
  }
  check('无 console 错误', page.consoleErrors.length === 0, page.consoleErrors.slice(0, 3).join(' | '))
  const failed = results.filter((r) => !r.ok)
  console.log(`RESULT ${results.length - failed.length}/${results.length}`)
  if (failed.length) process.exitCode = 1
} finally {
  await browser.close()
}
