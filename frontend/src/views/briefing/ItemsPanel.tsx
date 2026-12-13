/**
 * 简报条目面板（P1 / briefing-experience）—— 只改网页视图，note 正文格式不变。
 * Top5 候选 + 主题筛选 + 搜索分页 + 详情抽屉 + 反馈。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { describeApiError, request } from '@/api/client'
import { Badge } from '@/components/Badge'
import { Button } from '@/components/Button'
import { EmptyState } from '@/components/EmptyState'
import EditorialBrief, { type EditorialNote } from '@/components/EditorialBrief'
import { externalLinkLabel, linkify, linkifyList } from '@/components/Linkify'
import { Skeleton } from '@/components/Skeleton'
import type { ViewProps } from '@/views/types'

export interface BriefingItemView {
  url: string
  title: string
  summary: string
  source: string
  theme: string
  qualityScore: number
  accepted: boolean
  rank: number
  keyPoints: string[]
  whyItMatters?: string | null
  relatedTitles: string[]
  engagement: number
  engagementLevel: number
  corroboration: number
  sourceLinks: string[]
  topQuote?: string | null
  editorial?: EditorialNote | null
}

const THEMES = ['模型', '产品', '研究', '政策', '工具']

function ItemCard({ item, onOpen, feedback, onFeedback }: {
  item: BriefingItemView
  onOpen: () => void
  feedback?: string
  onFeedback: (value: string) => void
}) {
  // AI 未启用时 whyItMatters/keyPoints 为空：用原文摘要兜底，先给一句话，再给可展开细节
  const essence = item.whyItMatters?.trim() ? item.whyItMatters : item.summary
  const points = item.keyPoints.length > 0 ? item.keyPoints : (item.summary ? [item.summary] : [])
  return (
    <li className="vw-brief__pick-card">
      {/* 链接必须是 button 的兄弟节点：a 嵌在 button 里是非法 HTML，点击行为不可靠 */}
      <div className="vw-brief__pick-body">
        <button type="button" className="vw-brief__pick-main" onClick={onOpen}>
          <span className="vw-brief__pick-head">
            {item.engagement > 0 ? (
              <Badge tone={item.engagementLevel >= 3 ? 'success' : 'neutral'}>
                热度 {item.engagement}
              </Badge>
            ) : null}
            {item.corroboration > 1 ? (
              <Badge tone="accent">{item.corroboration} 个来源报道</Badge>
            ) : null}
            <Badge tone={item.qualityScore >= 70 ? 'success' : 'neutral'}>{item.qualityScore} 分</Badge>
            <Badge tone="neutral">{item.theme}</Badge>
            <span className="vw-brief__faint">{item.source}</span>
          </span>
          <strong className="vw-brief__pick-title">{item.title}</strong>
          {essence ? <span className="vw-brief__pick-why">{linkify(essence, 'card-why')}</span> : null}
        </button>
        <EditorialBrief note={item.editorial} tone="compact" />
        {points.length > 0 ? (
          <details className="vw-brief__pick-details">
            <summary className="vw-brief__pick-details-summary">展开要点（{points.length}）</summary>
            <span className="vw-brief__pick-points">{linkifyList(points.slice(0, 3), 'card-point')}</span>
          </details>
        ) : null}
        <a
          className="vw-brief__pick-link"
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          title={item.url}
          aria-label={`打开原文：${externalLinkLabel(item.url)}`}
          onClick={(event) => event.stopPropagation()}
        >
          打开原文
        </a>
      </div>
      <span className="vw-brief__pick-actions">
        <button type="button" className={'vw-brief__fb' + (feedback === 'useful' ? ' is-on' : '')}
          aria-pressed={feedback === 'useful'} onClick={() => onFeedback('useful')}>有用</button>
        <button type="button" className={'vw-brief__fb' + (feedback === 'not_interesting' ? ' is-on' : '')}
          aria-pressed={feedback === 'not_interesting'} onClick={() => onFeedback('not_interesting')}>不感兴趣</button>
      </span>
    </li>
  )
}

const normalizePage = (value: string | undefined) => {
  const parsed = Number(value ?? '1')
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 1
}

export default function ItemsPanel({ ctx, runId }: { ctx: ViewProps['ctx']; runId: number | null }) {
  const [top, setTop] = useState<BriefingItemView[]>([])
  const [items, setItems] = useState<BriefingItemView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [theme, setTheme] = useState(ctx.params.theme ?? '')
  const [q, setQ] = useState(ctx.params.q ?? '')
  const [draftQ, setDraftQ] = useState(ctx.params.q ?? '')
  const [page, setPage] = useState(normalizePage(ctx.params.page))
  const [total, setTotal] = useState(0)
  const [selected, setSelected] = useState<BriefingItemView | null>(null)
  const [feedback, setFeedback] = useState<Record<string, string>>({})
  const [showDuplicates, setShowDuplicates] = useState(false)
  const drawerRef = useRef<HTMLDialogElement | null>(null)
  /** 本地已推给 URL 的 q；反向同步遇到它时视为自己的回声，不覆盖用户继续输入的内容 */
  const lastPushedQRef = useRef<string | null>(null)

  // 原生 <dialog> + showModal()：浏览器负责 Escape 关闭、焦点管理与其余页面 inert
  useEffect(() => {
    const dialog = drawerRef.current
    if (!dialog) return
    if (selected && !dialog.open) dialog.showModal()
    if (!selected && dialog.open) dialog.close()
  }, [selected])

  // 只依赖 navigate：ctx 里 items/selectedId 等字段换了会让防抖计时器被反复清除
  const navigate = ctx.navigate
  const syncUrl = useCallback((next: { theme?: string; q?: string; page?: number }) => {
    navigate('briefing', {
      theme: next.theme || undefined,
      q: next.q || undefined,
      page: next.page && next.page > 1 ? next.page : undefined,
    })
  }, [navigate])

  // 反向同步：浏览器前进/后退或外部跳转改变 URL 时，本地筛选状态必须跟随
  useEffect(() => {
    const nextTheme = ctx.params.theme ?? ''
    const nextQ = ctx.params.q ?? ''
    const nextPage = normalizePage(ctx.params.page)
    const isEcho = lastPushedQRef.current !== null && nextQ === lastPushedQRef.current
    setTheme((prev) => (prev === nextTheme ? prev : nextTheme))
    if (!isEcho) {
      setQ((prev) => (prev === nextQ ? prev : nextQ))
      setDraftQ((prev) => (prev === nextQ ? prev : nextQ))
    }
    setPage((prev) => (prev === nextPage ? prev : nextPage))
  }, [ctx.params.theme, ctx.params.q, ctx.params.page])

  // 搜索输入防抖：避免逐字符写 history + 请求风暴（与 search 视图一致 250ms）
  useEffect(() => {
    if (draftQ === q) return
    const timer = window.setTimeout(() => {
      const next = draftQ.trim()
      lastPushedQRef.current = next
      setQ(next)
      syncUrl({ theme, q: next, page: 1 })
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [draftQ, q, theme, syncUrl])

  // 今日必读只依赖 runId：筛选/翻页不该重取整轮明细
  useEffect(() => {
    if (runId === null) {
      setTop([])
      return
    }
    const controller = new AbortController()
    request<{ items: BriefingItemView[] }>(`/api/briefing/runs/${runId}`, { signal: controller.signal })
      .then((detail) => {
        if (controller.signal.aborted) return
        // 先过质量门槛，再按真实互动量（热度）排序 —— 谁被更多人真正关注谁排前面
        setTop(detail.items
          .filter((item) => item.accepted && item.qualityScore >= 70)
          .sort((a, b) => (b.engagement ?? 0) - (a.engagement ?? 0) || a.rank - b.rank)
          .slice(0, 5))
      })
      .catch((err) => { if (!controller.signal.aborted) setError(describeApiError(err)) })
    return () => controller.abort()
  }, [runId])

  // 分页列表依赖 runId/筛选/页码
  useEffect(() => {
    if (runId === null) {
      setItems([]); setLoading(false)
      return
    }
    const controller = new AbortController()
    setLoading(true)
    setError('')
    const query = new URLSearchParams({ runId: String(runId), page: String(page), size: '10' })
    if (theme) query.set('theme', theme)
    if (q.trim()) query.set('q', q.trim())
    request<{ items: BriefingItemView[]; total?: number }>(`/api/briefing/items?${query.toString()}`, { signal: controller.signal })
      .then((list) => {
        if (controller.signal.aborted) return
        const nextTotal = list.total ?? (list.items?.length ?? 0)
        setTotal(nextTotal)
        // 页码越界（地址栏手改、筛选后结果变少）：回退到最后一页，避免停在空白页
        const lastPage = Math.max(1, Math.ceil(nextTotal / 10))
        if (page > lastPage) {
          setItems([])
          setLoading(false)
          setPage(lastPage)
          syncUrl({ theme, q, page: lastPage })
          return
        }
        setItems(list.items ?? [])
        setLoading(false)
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setError(describeApiError(err))
        setLoading(false)
      })
    return () => controller.abort()
    // syncUrl 仅在越界回退时调用，故意不放进依赖，避免 ctx 变化引发多余请求
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, theme, q, page])

  const sendFeedback = useCallback(async (item: BriefingItemView, value: string) => {
    try {
      await request('/api/briefing/items/feedback', {
        method: 'POST', body: { url: item.url, feedback: value },
      })
      setFeedback((prev) => ({ ...prev, [item.url]: value }))
      ctx.toast.success('已记录反馈，下次排序会参考')
    } catch (err) {
      ctx.toast.error(`反馈失败：${describeApiError(err)}`)
    }
  }, [ctx])

  // N-04：今日必读按 url 在全部条目里默认折叠；不改 note 正文、不引入已读存储
  const topUrls = new Set(top.map((item) => item.url))
  const duplicateCount = items.filter((item) => topUrls.has(item.url)).length
  const visibleItems = showDuplicates ? items : items.filter((item) => !topUrls.has(item.url))

  if (error) {
    return <p className="vw-brief__progress" role="alert">条目加载失败：{error}</p>
  }

  return (
    <>
      <section className="vw-brief__card">
        <div className="vw-brief__card-head">
          <h2 className="vw-brief__card-title">今日必读</h2>
          <p className="vw-brief__faint">质量分 ≥ 70 的候选中，按真实互动量（热度）取前 5 条；低分条目仍保留在下方全部条目</p>
        </div>
        {loading ? (
          <div className="vw-brief__skeleton" aria-busy="true"><Skeleton width="100%" height={72} /><Skeleton width="100%" height={72} /></div>
        ) : top.length === 0 ? (
          <div className="vw-brief__card-body">
            <EmptyState title="本期没有必读候选" desc="所有条目的质量分都低于 70，完整内容仍可在下方查看。" />
          </div>
        ) : (
          <ul className="vw-brief__pick">
            {top.map((item) => (
              <ItemCard key={item.url} item={item} onOpen={() => setSelected(item)}
                feedback={feedback[item.url]} onFeedback={(value) => void sendFeedback(item, value)} />
            ))}
          </ul>
        )}
      </section>

      <section className="vw-brief__card">
        <div className="vw-brief__card-head">
          <h2 className="vw-brief__card-title">全部条目</h2>
          <div className="vw-brief__filters">
            <label className="vw-brief__search">
              <span className="kb-visually-hidden">搜索条目</span>
              <input type="search" value={draftQ} placeholder="搜索标题或摘要"
                onChange={(event) => setDraftQ(event.target.value)} />
            </label>
          </div>
        </div>
        <div className="vw-brief__themes" role="group" aria-label="条目筛选与重复项显示">
          <button type="button" aria-pressed={theme === ''} className={theme === '' ? 'is-active' : ''}
            onClick={() => { setTheme(''); setPage(1); syncUrl({ q, page: 1 }) }}>全部</button>
          {THEMES.map((name) => (
            <button type="button" key={name} aria-pressed={theme === name} className={theme === name ? 'is-active' : ''}
              onClick={() => { setTheme(name); setPage(1); syncUrl({ theme: name, q, page: 1 }) }}>{name}</button>
          ))}
          {duplicateCount > 0 ? (
            <button type="button" className={'vw-brief__dup-toggle' + (showDuplicates ? ' is-active' : '')}
              aria-pressed={showDuplicates} onClick={() => setShowDuplicates((value) => !value)}>
              {showDuplicates ? '隐藏今日必读条目' : `显示今日必读中的 ${duplicateCount} 条`}
            </button>
          ) : null}
        </div>
        {visibleItems.length === 0 ? (
          <div className="vw-brief__card-body">
            {items.length > 0 && duplicateCount > 0 ? (
              <EmptyState title="本页条目都在今日必读里" desc="已折叠，点上方「显示今日必读中的…」可在此查看。" />
            ) : (
              <EmptyState title="没有匹配的条目" desc="换个主题或关键词试试。" />
            )}
          </div>
        ) : (
          <ul className="vw-brief__pick">
            {visibleItems.map((item) => (
              <ItemCard key={item.url} item={item} onOpen={() => setSelected(item)}
                feedback={feedback[item.url]} onFeedback={(value) => void sendFeedback(item, value)} />
            ))}
          </ul>
        )}
        <div className="vw-brief__pager">
          <Button size="sm" disabled={page <= 1} onClick={() => { const next = page - 1; setPage(next); syncUrl({ theme, q, page: next }) }}>上一页</Button>
          <span className="vw-brief__faint">第 {page} 页</span>
          <Button size="sm" disabled={page * 10 >= total} onClick={() => { const next = page + 1; setPage(next); syncUrl({ theme, q, page: next }) }}>下一页</Button>
        </div>
      </section>

      <dialog
        ref={drawerRef}
        className="vw-brief__drawer"
        aria-label="条目详情"
        onCancel={(event) => { event.preventDefault(); setSelected(null) }}
        onClick={(event) => { if (event.target === event.currentTarget) setSelected(null) }}
      >
        {selected ? (
          <>
            <div className="vw-brief__drawer-head">
              <h3>{selected.title}</h3>
              <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>关闭</Button>
            </div>
            <p className="vw-brief__faint">{selected.source} · {selected.theme} · 质量分 {selected.qualityScore}{selected.engagement > 0 ? ` · 热度 ${selected.engagement}` : ''}</p>
            <EditorialBrief note={selected.editorial} />
            <p>{linkify(selected.summary, 'drawer-summary')}</p>
            {selected.keyPoints.length > 0 ? (
              <>
                <h4>关键点</h4>
                <ul>{selected.keyPoints.map((point, index) => (
                  <li key={`${point}-${index}`}>{linkify(point, `drawer-point-${index}`)}</li>
                ))}</ul>
              </>
            ) : null}
            {selected.whyItMatters ? <><h4>为什么值得看</h4><p>{linkify(selected.whyItMatters, 'drawer-why')}</p></> : null}
            {selected.topQuote ? (
              <blockquote className="vw-brief__quote">社区高赞原话：{linkify(selected.topQuote, 'drawer-quote')}</blockquote>
            ) : null}
            {selected.sourceLinks && selected.sourceLinks.length > 0 ? (
              <>
                <h4>多源印证（{selected.sourceLinks.length + 1} 个来源报道同一件事）</h4>
                <ul>
                  {selected.sourceLinks.map((link, index) => {
                    const sep = link.indexOf('|')
                    const name = sep > 0 ? link.slice(0, sep) : '来源'
                    const href = sep > 0 ? link.slice(sep + 1) : link
                    return (
                      <li key={index}>
                        {/^https?:\/\//i.test(href)
                          ? <a href={href} target="_blank" rel="noopener noreferrer" title={href}>{name === '来源' ? externalLinkLabel(href) : name}</a>
                          : linkify(link, `source-${index}`)}
                      </li>
                    )
                  })}
                </ul>
              </>
            ) : null}
            {selected.relatedTitles.length > 0 ? (
              <>
                <h4>与你已有的笔记相关</h4>
                <ul>{selected.relatedTitles.map((title) => <li key={title}>《{title}》</li>)}</ul>
              </>
            ) : null}
            <a className="vw-brief__link" href={selected.url} target="_blank" rel="noopener noreferrer"
              title={selected.url} aria-label={`打开原文：${externalLinkLabel(selected.url)}`}>打开原文</a>
            <div className="vw-brief__drawer-fb">
              <Button size="sm" onClick={() => void sendFeedback(selected, 'useful')}>有用</Button>
              <Button size="sm" variant="ghost" onClick={() => void sendFeedback(selected, 'not_interesting')}>不感兴趣</Button>
            </div>
          </>
        ) : null}
      </dialog>
    </>
  )
}
