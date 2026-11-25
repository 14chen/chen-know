/**
 * 把纯文本里的裸 URL 转成安全外链。
 * 无新依赖、不改数据源；只用于网页视图，note 正文格式不受影响。
 */
import type { ReactNode } from 'react'

const URL_RE = /(https?:\/\/[^\s<>"'）)，。；、]+)/gi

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
    /^https?:\/\//i.test(part) ? (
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
