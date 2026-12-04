import { useEffect, useRef, useState } from 'react'
import { MessageRole, TurnStatus } from '@/enums/turnStatus'
import { ChatMessage } from '@/types/api'
import { EditIcon } from './Icons'

interface MessageBubbleProps {
  message: ChatMessage
  isActive: boolean
  busy: boolean
  onShowFrom: (message: ChatMessage) => void
  onEdit: (messageUuid: string, content: string) => void
}

function statusLabel(status: TurnStatus, panelCount: number): string | null {
  if (status === TurnStatus.ANSWERED) return null
  if (status === TurnStatus.NEEDS_MORE_DATA) return 'needs more data'
  if (status === TurnStatus.REJECTED) return 'not supported'
  if (panelCount === 0) return null
  return `${panelCount} panel${panelCount > 1 ? 's' : ''}`
}

export default function MessageBubble({
  message,
  isActive,
  busy,
  onShowFrom,
  onEdit,
}: MessageBubbleProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(message.content)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!editing) return
    const element = textareaRef.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${element.scrollHeight}px`
    element.focus()
    element.setSelectionRange(element.value.length, element.value.length)
  }, [editing, draft])

  function start() {
    setDraft(message.content)
    setEditing(true)
  }

  function cancel() {
    setDraft(message.content)
    setEditing(false)
  }

  function save() {
    const content = draft.trim()
    if (!content || content === message.content) {
      cancel()
      return
    }
    setEditing(false)
    onEdit(message.message_uuid, content)
  }

  if (message.role === MessageRole.USER) {
    if (editing) {
      return (
        <div className="space-y-2">
          <div className="rounded-2xl border border-strong bg-surface p-2.5">
            <textarea
              ref={textareaRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  save()
                }
                if (event.key === 'Escape') cancel()
              }}
              rows={1}
              className="w-full resize-none bg-transparent text-[13px] leading-relaxed text-primary outline-none"
            />
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              onClick={cancel}
              className="rounded-lg px-2.5 py-1 text-[11.5px] text-secondary transition-colors hover:bg-hover"
            >
              Cancel
            </button>
            <button
              onClick={save}
              className="rounded-lg bg-accent px-2.5 py-1 text-[11.5px] font-medium text-white transition-colors hover:bg-accentHover"
            >
              Send
            </button>
          </div>
          <div className="text-right font-mono text-[9.5px] text-tertiary">
            replies after this will be removed
          </div>
        </div>
      )
    }

    return (
      <div className="group flex animate-rise items-start justify-end gap-1.5">
        <button
          onClick={start}
          disabled={busy}
          aria-label="Edit this message"
          title="Edit"
          className="mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-tertiary opacity-0 transition-all hover:bg-hover hover:text-primary group-hover:opacity-100 disabled:hidden"
        >
          <EditIcon />
        </button>
        <div className="max-w-[86%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-raised px-3.5 py-2 text-[13px] leading-relaxed text-primary">
          {message.content}
        </div>
      </div>
    )
  }

  const plan = message.turn_plan

  return (
    <div className="animate-rise space-y-1.5">
      <div className="whitespace-pre-wrap text-[13px] leading-relaxed text-primary">
        {message.content}
      </div>

      {plan && (statusLabel(plan.status, plan.panels.length) || plan.panels.length > 0) && (
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-tertiary">
            {statusLabel(plan.status, plan.panels.length)}
          </span>
          {plan.panels.length > 0 && (
            <button
              onClick={() => onShowFrom(message)}
              className={
                isActive
                  ? 'flex items-center gap-1.5 rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                  : 'rounded-full px-2 py-0.5 text-[10px] font-medium text-tertiary transition-colors hover:bg-hover hover:text-accentText'
              }
            >
              {isActive && <span className="h-1 w-1 rounded-full bg-accent" />}
              {isActive ? 'showing' : 'show graphs'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
