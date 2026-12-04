import { FormEvent, useEffect, useRef, useState } from 'react'
import { useSpeechInput } from '@/hooks/useSpeechInput'
import { MicIcon, SendIcon, StopIcon } from './Icons'

const DRAFT_KEY = 'visnex.composer.draft'

interface ComposerProps {
  busy: boolean
  blocked: boolean
  onSend: (content: string) => void
  onStop: () => void
}

export default function Composer({ busy, blocked, onSend, onStop }: ComposerProps) {
  const [draft, setDraft] = useState(
    () => window.localStorage.getItem(DRAFT_KEY) ?? '',
  )
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const { listening, supported, toggle } = useSpeechInput((text) => {
    setDraft((current) => (current ? `${current} ${text}` : text))
  })

  useEffect(() => {
    const element = textareaRef.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${Math.min(element.scrollHeight, 220)}px`
  }, [draft])

  useEffect(() => {
    if (draft) window.localStorage.setItem(DRAFT_KEY, draft)
    else window.localStorage.removeItem(DRAFT_KEY)
  }, [draft])

  function submit(event: FormEvent) {
    event.preventDefault()
    const content = draft.trim()
    if (!content || busy || blocked) return
    setDraft('')
    window.localStorage.removeItem(DRAFT_KEY)
    onSend(content)
  }

  return (
    <form onSubmit={submit} className="px-3 pb-3 pt-1">
      <div className="rounded-2xl border border-line bg-surface shadow-composer transition-colors focus-within:border-strong">
        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) submit(event)
          }}
          placeholder="Describe what to draw"
          rows={1}
          className="w-full resize-none bg-transparent px-3.5 pt-3 text-[13.5px] leading-relaxed text-primary outline-none placeholder:text-tertiary"
        />

        <div className="flex items-center justify-between px-2.5 pb-2.5 pt-1">
          <div className="flex items-center gap-1">
            {supported && (
              <button
                type="button"
                onClick={toggle}
                aria-label={listening ? 'Stop dictation' : 'Start dictation'}
                title={listening ? 'Stop dictation' : 'Dictate'}
                className={
                  listening
                    ? 'relative flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-white'
                    : 'flex h-7 w-7 items-center justify-center rounded-lg text-tertiary transition-colors hover:bg-hover hover:text-primary'
                }
              >
                {listening && (
                  <span className="absolute inset-0 animate-pulseRing rounded-lg bg-accent" />
                )}
                <span className="relative">
                  {listening ? <StopIcon /> : <MicIcon />}
                </span>
              </button>
            )}
            <span className="pl-1 font-mono text-[10px] text-tertiary">
              {listening
                ? 'listening'
                : busy
                  ? 'stop to cancel'
                  : blocked
                    ? 'answering in another chat'
                    : 'enter to send'}
            </span>
          </div>

          {busy ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop"
              title="Stop"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-app transition-opacity hover:opacity-85"
            >
              <StopIcon size={13} />
            </button>
          ) : (
            <button
              type="submit"
              disabled={blocked || draft.trim().length === 0}
              aria-label="Send"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-white transition-colors hover:bg-accentHover disabled:bg-raised disabled:text-tertiary"
            >
              <SendIcon />
            </button>
          )}
        </div>
      </div>
    </form>
  )
}
