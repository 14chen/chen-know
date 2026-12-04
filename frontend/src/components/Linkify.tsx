/**
 * 把纯文本里的裸 URL 转成安全外链。
 * 无新依赖、不改数据源；只用于网页视图，note 正文格式不受影响。
 */
import type { ReactNode } from 'react'

const URL_RE = /(https?:\/\/[^\s<>"'）)，。；、]+)/gi

/**
 * 外链协议白名单：只有 http(s) 能进入 href / 点击跳转。
 * Markdown 的 `[文字](javascript:…)` 和 `<javascript:…>` 都会被解析成链接节点，
 * 直接把原文塞进 a.href 会执行脚本；React 的 JSX 防护不覆盖 DOM API 赋值。
 */
export function safeExternalUrl(raw: string): string | null {
  try {
    const url = new URL(raw)
    return url.protocol === 'http:' || url.protocol === 'https:' ? raw : null
  } catch {
    return null
  }
}

/** 长链接显示可读的主机名 + 路径（截断），href 保留完整地址。 */
export function externalLinkLabel(url: string, max = 42): string {
  try {
    const parsed = new URL(url)
    const path = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/$/, '')
    const label = parsed.hostname.replace(/^www\./, '') + path
    return label.length > max ? `${label.slice(0, max - 1)}…` : label
  } catch {
    return url.length > max ? `${url.slice(0, max - 1)}…` : url
  }
}

/** 渲染一段文本，其中的 http(s) URL 变成新标签打开的安全链接。 */
export function linkify(text: string | null | undefined, keyPrefix = 'link'): ReactNode {
  if (!text) return null
  return text.split(URL_RE).map((part, index) =>
    safeExternalUrl(part) ? (
      <a
        key={`${keyPrefix}-${index}`}
        className="kb-external-link"
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        title={part}
      >
        {externalLinkLabel(part)}
      </a>
    ) : (
      part
    ),
  )
}

/** 渲染字符串数组（keyPoints 等），逐项 linkify。 */
export function linkifyList(values: string[] | null | undefined, keyPrefix: string): ReactNode {
  return (values ?? []).map((value, index) => (
    <span key={`${keyPrefix}-${index}`}>{linkify(value, `${keyPrefix}-${index}`)}</span>
  ))
}
