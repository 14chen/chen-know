/** P2 运行生命周期：异步启动 / 进度 / 取消（同步 POST /run 仍是默认）。 */
import { request } from './client'

export interface RunProgress {
  runId: number
  status: string
  stage: string
  stageLabel: string
  done: number
  total: number
  cancelled: boolean
  startedAt: string
  finishedAt: string | null
}

export interface AsyncStart {
  runId: number
  status: string
}

export function startRunAsync(module: 'briefing' | 'weekly', signal?: AbortSignal): Promise<AsyncStart> {
  return request<AsyncStart>(`/api/${module}/run?async=true`, { method: 'POST', signal })
}

export function getProgress(module: 'briefing' | 'weekly', runId: number, signal?: AbortSignal): Promise<RunProgress> {
  return request<RunProgress>(`/api/runs/${module}/${runId}/progress`, { signal })
}

export function cancelRun(module: 'briefing' | 'weekly', runId: number): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(`/api/runs/${module}/${runId}/cancel`, { method: 'POST' })
}

export function isTerminal(status: string): boolean {
  // done 是进度表归一后的终态；success/partial 兼容历史进度行
  return status === 'done' || status === 'success' || status === 'partial'
    || status === 'failed' || status === 'cancelled'
}

export type RunModule = 'briefing' | 'weekly'

/**
 * 统一的异步运行轮询：固定最大尝试次数与间隔，外部通过 isAlive 协作取消。
 * @returns 终态进度；超时或外部停止返回 null（由调用方决定提示文案）。
 */
export async function pollRunProgress(
  module: RunModule,
  runId: number,
  options: {
    isAlive: () => boolean
    onProgress: (progress: RunProgress) => void
    intervalMs?: number
    maxAttempts?: number
  },
): Promise<RunProgress | null> {
  const interval = options.intervalMs ?? 500
  const maxAttempts = options.maxAttempts ?? 600
  let current: RunProgress | null = null
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (!options.isAlive()) return null
    await new Promise((resolve) => setTimeout(resolve, interval))
    if (!options.isAlive()) return null
    current = await getProgress(module, runId)
    if (!options.isAlive()) return null
    options.onProgress(current)
    if (isTerminal(current.status) || current.cancelled) return current
  }
  return null
}
