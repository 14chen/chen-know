/**
 * 开源周报（#/weekly）—— 展示「开源周报/<ISO 周>/」下的项目笔记，并提供「一键获取本周周报」。
 *
 * 数据来源（全部走现有接口，没有新增后端接口）：
 *  · GET /api/folders?tree=true      → 找「开源周报」下最新的周目录（形如 2026-W44）
 *  · GET /api/notes?folderId=&size=  → 该周的项目笔记
 *  · GET /api/notes/{id}             → 逐篇取正文，解析「一句话价值 / 星数 / 语言」
 *  · POST /api/weekly/run            → 抓取并生成（15–40 秒）
 *  · GET /api/weekly/runs?limit=10   → 运行历史
 *
 * 正文解析遵循「取不到就不显示，不瞎猜」：真实笔记格式是
 *   # [GitHub] owner/repo
 *   > 本周新增 ⭐ **+1,234** · 总星 12.7k · Java · 2026-W44
 *   **仓库地址**：https://…
 *   ## 它是做什么的
 *   ## 为什么值得看
 * 同时兼容 `**一句话价值**：…` 与 markdown 表格两种写法（未来格式变化时不至于瞎）。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, describeApiError, request } from '@/api/client'
import { Badge } from '@/components/Badge'
import { Button } from '@/components/Button'
import EditorialBrief, { type EditorialNote } from '@/components/EditorialBrief'
import { EmptyState } from '@/components/EmptyState'
import { Skeleton } from '@/components/Skeleton'
import type { ViewProps } from '@/views/types'
import { cancelRun, pollRunProgress, startRunAsync, type RunProgress } from '@/api/run'
import WeeklyOverview from './WeeklyOverview'

interface WeeklyRunDetail {
  id: number
  isoWeek: string
  status: string
  notesCreated: number
  notesSkipped: number
  githubCount: number
  giteeCount: number
  error: string | null
}
import '@/styles/views-weekly.css'

const WEEK_PATTERN = /^\d{4}-W\d{2}$/

/* ------------------------------------------------------------ 契约类型 */

interface WeeklyRunRow {
  id: number
  isoWeek: string
  startedAt: string
  finishedAt?: string | null
  status: string
  notesCreated: number
  githubCount: number
  giteeCount: number
  /** 后端正在给 weekly_runs 加这一列；没有就显示「—」 */
  notesSkipped?: number
  error?: string | null
}

/** 体验 API 的项目行：卡片只消费结构化字段，不再从笔记正文反解析 */
interface ProjectWeek {
  source: string
  repo: string
  title: string
  noteId: number | null
  weeklyStars: number | null
  totalStars: number | null
  language: string | null
  rank: number
  theme: string
  url: string
  editorial?: EditorialNote | null
  scene?: string | null
}

interface WeekDetail {
  isoWeek: string
  projects: ProjectWeek[]
}

function sourceOf(source: string): 'github' | 'gitee' | 'other' {
  if (/^github$/i.test(source)) return 'github'
  if (/^gitee$/i.test(source)) return 'gitee'
  return 'other'
}

const RUN_STATUS: Record<string, { text: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  success: { text: '成功', tone: 'success' },
  partial: { text: '部分成功', tone: 'warning' },
  failed: { text: '失败', tone: 'danger' },
  running: { text: '进行中', tone: 'neutral' },
}

type Banner =
  | { kind: 'loading' }
  | { kind: 'success'; created: number; github: number; gitee: number; skipped?: number }
  | { kind: 'exists'; skipped: number }
  | { kind: 'busy' }
  | { kind: 'partial'; created: number; skipped: number; detail?: string | null }
  | { kind: 'failed'; message: string; retryable: boolean }

interface WeeklyCard {
  noteId: number | null
  title: string
  source: 'github' | 'gitee' | 'other'
  repo: string
  weeklyStars: number | null
  totalStars: number | null
  language: string | null
  theme: string
  rank: number
  url: string | null
  editorial?: EditorialNote | null
  scene?: string | null
}

/* ---------------------------------------------------------------- 视图 */

export default function WeeklyView({ ctx }: ViewProps) {
  const [week, setWeek] = useState<string | null>(null)
  const [cards, setCards] = useState<WeeklyCard[]>([])
  const [runs, setRuns] = useState<WeeklyRunRow[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [running, setRunning] = useState(false)
  const [banner, setBanner] = useState<Banner | null>(null)
  const [progress, setProgress] = useState<RunProgress | null>(null)
  const [activeRunId, setActiveRunId] = useState<number | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const abortRef = useRef<AbortController | null>(null)
  const runAliveRef = useRef(true)
  useEffect(() => {
    runAliveRef.current = true
    return () => { runAliveRef.current = false }
  }, [])
  const listRef = useRef<HTMLDivElement | null>(null)

  const load = useCallback(async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setStatus('loading')
    setError('')
    try {
      const [weeks, runData] = await Promise.all([
        request<Array<{ isoWeek: string; projects: number }>>('/api/weekly/weeks', { signal: controller.signal }),
        request<{ items: WeeklyRunRow[] }>('/api/weekly/runs?limit=10', { signal: controller.signal }).catch(() => ({
          items: [] as WeeklyRunRow[],
        })),
      ])
      if (controller.signal.aborted) return
      setRuns(runData.items ?? [])
      const latest = weeks.map((row) => row.isoWeek).filter((value) => WEEK_PATTERN.test(value)).sort().pop() ?? null
      setWeek(latest)
      if (!latest) {
        setCards([])
        setStatus('ready')
        return null
      }
      // 结构化体验 API：一次拿齐项目字段，不再逐篇取正文反解析
      const detail = await request<WeekDetail>(`/api/weekly/week/${encodeURIComponent(latest)}`, {
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      setCards(detail.projects.map((project) => ({
        noteId: project.noteId,
        title: project.title,
        source: sourceOf(project.source),
        repo: project.repo,
        weeklyStars: project.weeklyStars,
        totalStars: project.totalStars,
        language: project.language,
        theme: project.theme,
        rank: project.rank,
        url: project.url || null,
        editorial: project.editorial,
        scene: project.scene,
      })))
      setStatus('ready')
      return latest
    } catch (err) {
      if (controller.signal.aborted) return null
      setError(describeApiError(err))
      setStatus('error')
      return null
    }
  }, [])

  useEffect(() => {
    void load()
    return () => {
      abortRef.current?.abort()
    }
  }, [load])

  const runWeekly = useCallback(
    async () => {
      if (running) return
      setRunning(true)
      setBanner({ kind: 'loading' })
      try {
        const started = await startRunAsync('weekly')
        setActiveRunId(started.runId)
        const current: RunProgress | null = await pollRunProgress('weekly', started.runId, {
          isAlive: () => runAliveRef.current,
          onProgress: setProgress,
        })
        if (!runAliveRef.current) return
        if (!current) {
          setBanner({ kind: 'failed', message: '进度轮询超时，请稍后刷新查看结果', retryable: true })
          ctx.toast.error('周报生成超时，请稍后刷新查看结果')
          return
        }
        const data = await request<WeeklyRunDetail>(`/api/weekly/runs/${started.runId}`)
        const github = data.githubCount
        const gitee = data.giteeCount
        if (current?.status === 'cancelled') {
          setBanner({ kind: 'exists', skipped: 0 })
          ctx.toast.warn('已取消本次周报生成')
        } else if (data.status === 'failed') {
          const reason = data.error || '后端未返回具体原因'
          setBanner({ kind: 'failed', message: reason, retryable: true })
          ctx.toast.error('本周周报生成失败')
        } else if (data.notesCreated === 0 && data.notesSkipped > 0) {
          // 不是错误：这周的笔记早就在了（后端按「周目录 + 标题」判重）
          setBanner({ kind: 'exists', skipped: data.notesSkipped })
          ctx.toast.info('本周周报已存在，未重复生成')
        } else if (data.status === 'partial') {
          setBanner({ kind: 'partial', created: data.notesCreated, skipped: data.notesSkipped, detail: data.error ?? undefined })
          ctx.toast.warn('本周周报部分完成')
        } else if (data.notesCreated > 0) {
          setBanner({ kind: 'success', created: data.notesCreated, github, gitee, skipped: data.notesSkipped })
          ctx.toast.success('本周周报已生成')
        } else {
          setBanner({ kind: 'exists', skipped: 0 })
          ctx.toast.info('本周周报已存在')
        }
        const latestWeek = await load()
        if (latestWeek && ctx.params.week !== latestWeek) {
          ctx.navigate('weekly', { week: latestWeek })
        }
        setRefreshKey((key) => key + 1)
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.status === 409) {
            // 409 的真实语义是「任务正在运行中」，不是「要不要再来一次」——不弹确认、不给重试，等它跑完即可
            setBanner({ kind: 'busy' })
            ctx.toast.warn('本周周报正在生成中，请等它跑完（约 15–40 秒）后再点')
            return
          }
          if (err.status === 401) {
            ctx.toast.error('登录状态已过期，请重新登录')
            setBanner({ kind: 'failed', message: '登录状态已过期，请重新登录', retryable: false })
            return
          }
          // 有后端消息就照实显示（「Gitee 数据未更新」这类），只有真·网络故障才说网络
          const message = describeApiError(err)
          const usable = message && !/^未知错误$/.test(message)
          setBanner({
            kind: 'failed',
            message: err.status === 0 || !usable ? '网络中断，请检查后重试' : message,
            retryable: true,
          })
          ctx.toast.error('本周周报生成失败')
        } else {
          setBanner({ kind: 'failed', message: '网络中断，请检查后重试', retryable: true })
        }
      } finally {
        setRunning(false)
        setProgress(null)
        setActiveRunId(null)
      }
    },
    [ctx, load, running],
  )

  const cancelNow = useCallback(async () => {
    if (activeRunId === null) return
    try {
      await cancelRun('weekly', activeRunId)
      ctx.toast.info('已发送取消请求，当前阶段结束后停止')
    } catch (err) {
      ctx.toast.error(`取消失败：${describeApiError(err)}`)
    }
  }, [activeRunId, ctx])

  const scrollToList = useCallback(() => {
    listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  const groups = useMemo(() => {
    const github = cards.filter((card) => card.source === 'github')
    const gitee = cards.filter((card) => card.source === 'gitee')
    const other = cards.filter((card) => card.source === 'other')
    return { github, gitee, other }
  }, [cards])

  return (
    <div className="vw-weekly">
      <header className="vw-weekly__head">
        <div className="vw-weekly__heading">
          <h1 className="vw-weekly__title">开源周报</h1>
          <p className="vw-weekly__sub">每周五 18:30 自动抓取 GitHub / Gitee 涨星最快的各 5 个项目</p>
        </div>
        <div className="vw-weekly__actions">
          <Button
            variant="primary"
            className="vw-weekly__run"
            loading={running}
            aria-busy={running}
            aria-disabled={running}
            onClick={() => void runWeekly()}
          >
            {running ? '正在获取…' : '一键获取本周周报'}
          </Button>
          <Button onClick={() => void load()} disabled={status === 'loading' || running}>
            刷新列表
          </Button>
        </div>
      </header>

      <div className="vw-weekly__body">
        <WeeklyOverview ctx={ctx} refreshKey={refreshKey} />

        <div className="vw-weekly__banner" aria-live="polite">
          {banner?.kind === 'loading' ? (
            <div className="vw-weekly__strip is-info is-loading">
              <p>{progress?.stageLabel ?? '正在启动任务…'}{progress?.total ? `（${progress.done}/${progress.total}）` : ''}</p>
              <div className="vw-weekly__progress-track">
                <div className="vw-weekly__progress-fill" style={{ width: progress?.total ? `${Math.round((progress.done / progress.total) * 100)}%` : '12%' }} />
              </div>
              <Button size="sm" variant="ghost" onClick={() => void cancelNow()}>取消本次生成</Button>
            </div>
          ) : null}
          {banner?.kind === 'success' ? (
            <p className="vw-weekly__strip is-success">
              <span>
                已生成 {banner.created} 篇（GitHub {banner.github} · Gitee {banner.gitee}）
                {banner.skipped && banner.skipped > 0 ? `，${banner.skipped} 篇已存在未重复生成` : ''}
              </span>
              <Button size="sm" onClick={scrollToList}>
                查看本周项目
              </Button>
            </p>
          ) : null}
          {banner?.kind === 'exists' ? (
            <p className="vw-weekly__strip is-info">
              <span>
                本周周报已存在，{banner.skipped} 篇跳过未重复生成
              </span>
              <Button size="sm" onClick={scrollToList}>
                查看本周项目
              </Button>
            </p>
          ) : null}
          {banner?.kind === 'busy' ? (
            <p className="vw-weekly__strip is-warning">
              本周周报正在生成中，请等它跑完（约 15–40 秒）后再点
            </p>
          ) : null}
          {banner?.kind === 'partial' ? (
            <p className="vw-weekly__strip is-warning">
              <span>
                已生成 {banner.created} 篇，{banner.skipped} 篇已存在未重复生成
                {banner.detail ? `（${banner.detail}）` : ''}
              </span>
            </p>
          ) : null}
          {banner?.kind === 'failed' ? (
            <p className="vw-weekly__strip is-error">
              <span>{banner.message}</span>
              {banner.retryable ? (
                <Button size="sm" onClick={() => void runWeekly()}>
                  重试
                </Button>
              ) : null}
            </p>
          ) : null}
        </div>

        {status === 'loading' ? (
          <div className="vw-weekly__skeleton" aria-busy="true">
            {[0, 1, 2].map((row) => (
              <div key={row} className="vw-weekly__card vw-weekly__card--skeleton">
                <Skeleton width="42%" height={16} />
                <Skeleton width="86%" />
                <Skeleton width="64%" />
              </div>
            ))}
          </div>
        ) : null}

        {status === 'error' ? (
          <div className="vw-weekly__state">
            <EmptyState
              title="加载失败"
              desc={error || '无法读取周报目录'}
              action={
                <Button variant="primary" onClick={() => void load()}>
                  重试
                </Button>
              }
            />
          </div>
        ) : null}

        {status === 'ready' ? (
          <section className="vw-weekly__section" ref={listRef}>
            <div className="vw-weekly__section-head">
              <h2 className="vw-weekly__section-title">
                本周项目{week ? <span className="vw-weekly__week">{week}</span> : null}
              </h2>
              <span className="vw-weekly__faint">
                {cards.length > 0 ? cards.length + ' 个项目' : '暂无'}
              </span>
            </div>

            {cards.length === 0 ? (
              <div className="vw-weekly__state">
                <EmptyState
                  title="还没有生成过开源周报"
                  desc="点右上角「一键获取本周周报」，会自动抓取 GitHub 与 Gitee 本周涨星最快的项目并归档成笔记。"
                  action={
                    <Button variant="primary" loading={running} onClick={() => void runWeekly()}>
                      一键获取本周周报
                    </Button>
                  }
                />
              </div>
            ) : (
              <>
                <RepoGroup title="GitHub" items={groups.github} ctx={ctx} />
                <RepoGroup title="Gitee" items={groups.gitee} ctx={ctx} />
                {groups.other.length > 0 ? <RepoGroup title="其他" items={groups.other} ctx={ctx} /> : null}
              </>
            )}
          </section>
        ) : null}

        {status === 'ready' ? (
          <section className="vw-weekly__section">
            <div className="vw-weekly__section-head">
              <h2 className="vw-weekly__section-title">运行历史</h2>
              <span className="vw-weekly__faint">最近 {runs.length} 次</span>
            </div>
            {runs.length === 0 ? (
              <p className="vw-weekly__faint vw-weekly__empty-row">还没有运行记录。</p>
            ) : (
              <div className="vw-weekly__tablewrap">
                <table className="vw-weekly__table">
                  <thead>
                    <tr>
                      <th>时间</th>
                      <th>状态</th>
                      <th className="vw-weekly__num">生成</th>
                      <th className="vw-weekly__num">跳过</th>
                      <th>来源</th>
                    </tr>
                  </thead>
                  <tbody>
                    {runs.map((run) => {
                      const meta = RUN_STATUS[run.status] ?? { text: run.status, tone: 'neutral' as const }
                      return (
                        <tr key={run.id}>
                          <td className="vw-weekly__time">{ctx.relativeTime(run.startedAt)}</td>
                          <td>
                            <Badge tone={meta.tone}>{meta.text}</Badge>
                          </td>
                          <td className="vw-weekly__num">{run.notesCreated}</td>
                          <td className="vw-weekly__num">
                            {typeof run.notesSkipped === 'number' ? run.notesSkipped : '—'}
                          </td>
                          <td className="vw-weekly__faint">
                            GitHub {run.githubCount} · Gitee {run.giteeCount}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : null}
      </div>
    </div>
  )
}

function RepoGroup({ title, items, ctx }: { title: string; items: WeeklyCard[]; ctx: ViewProps['ctx'] }) {
  if (items.length === 0) return null
  return (
    <div className="vw-weekly__group">
      <h3 className="vw-weekly__group-title">
        {title} <span className="vw-weekly__faint">{items.length}</span>
      </h3>
      <ul className="vw-weekly__cards">
        {items.map((card) => {
          const board = card.source === 'github' ? 'GitHub 周榜' : card.source === 'gitee' ? 'Gitee 榜' : '榜单';
          const essence = card.weeklyStars !== null
            ? `本周新增 ${card.weeklyStars} 颗星，${board}第 ${card.rank} 名`
            : `首次进榜，${board}第 ${card.rank} 名`;
          return (
            <li key={card.source + card.repo} className="vw-weekly__cardrow">
              <button
                type="button"
                className="vw-weekly__card"
                onClick={() => { if (card.noteId !== null) ctx.openNote(card.noteId) }}
                disabled={card.noteId === null}
                title={card.title}
              >
                <span className="vw-weekly__card-title">{card.title}</span>
                <span className="vw-weekly__card-value">{essence}</span>
                {card.totalStars !== null || card.language ? (
                  <span className="vw-weekly__chips">
                    {card.totalStars !== null ? <span className="vw-weekly__chip">总星 {card.totalStars}</span> : null}
                    {card.language ? <span className="vw-weekly__chip">{card.language}</span> : null}
                  </span>
                ) : null}
              </button>
              <EditorialBrief note={card.editorial} tone="compact" label="一句话场景" essence={card.scene} />
              {card.url ? (
                <a className="vw-weekly__card-source" href={card.url} target="_blank"
                  rel="noopener noreferrer" title={`查看原文：${card.url}`}>看仓库</a>
              ) : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
