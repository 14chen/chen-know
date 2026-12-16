/**
 * 只读「编辑按语 + 原文圈点」组件。
 * 数据来自后端计算字段 editorial，不在前端生成事实；拿不到就整块省略。
 */
import { safeExternalUrl } from './Linkify'
import '@/styles/editorial.css'

export interface EditorialNote {
  essence: string
  citedFacts: string[]
  sourceLinks: string[]
  fromSource: boolean
}

/** 把圈点词用 <mark> 包起来；只处理文本节点，不拼 HTML。 */
export function SourceMark({ text, facts }: { text: string; facts: string[] }) {
  const terms = [...new Set(facts.filter((fact) => fact.length >= 2))]
    .sort((a, b) => b.length - a.length)
  if (terms.length === 0 || !text) return <>{text}</>
  const escaped = terms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const pattern = new RegExp(`(${escaped.join('|')})`, 'g')
  return <>{text.split(pattern).map((part, index) =>
    terms.includes(part) ? <mark key={index} className="kb-editorial__mark">{part}</mark> : part,
  )}</>
}

export default function EditorialBrief({ note, tone = 'default', label = '编辑按语', essence }: {
  note?: EditorialNote | null
  tone?: 'default' | 'compact'
  label?: string
  essence?: string | null
}) {
  const shown = essence && essence.trim() ? essence.trim() : note?.essence
  if (!note?.fromSource || !shown) return null
  return (
    <div className={`kb-editorial${tone === 'compact' ? ' kb-editorial--compact' : ''}`}>
      <div className="kb-editorial__label">{label}</div>
      <p className="kb-editorial__essence"><SourceMark text={shown} facts={note.citedFacts} /></p>
      {note.citedFacts.length > 0 ? (
        <ul className="kb-editorial__facts" aria-label="原文圈点">
          {note.citedFacts.slice(0, 4).map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      ) : null}
      {note.sourceLinks.length > 0 ? (
        <div className="kb-editorial__sources">
          {note.sourceLinks.map((link) => {
            const safe = safeExternalUrl(link)
            return safe ? (
              <a key={link} href={safe} target="_blank" rel="noopener noreferrer" title={link}>看原文</a>
            ) : null
          })}
        </div>
      ) : null}
    </div>
  )
}
