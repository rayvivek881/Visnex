import { useEffect, useRef } from 'react'
import { ChatMessage } from '@/types/api'
import Composer from './Composer'
import { SidebarIcon } from './Icons'
import MessageBubble from './MessageBubble'
import Suggestions from './Suggestions'
import ThinkingIndicator from './ThinkingIndicator'

interface ChatPanelProps {
  title: string | null
  messages: ChatMessage[]
  busy: boolean
  blocked: boolean
  activeMessageUuid: string | null
  onSend: (content: string) => void
  onStop: () => void
  onEdit: (messageUuid: string, content: string) => void
  onShowFrom: (message: ChatMessage) => void
  sidebarCollapsed: boolean
  onExpandSidebar: () => void
}

export default function ChatPanel({
  title,
  messages,
  busy,
  blocked,
  activeMessageUuid,
  onSend,
  onStop,
  onEdit,
  onShowFrom,
  sidebarCollapsed,
  onExpandSidebar,
}: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = scrollRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [messages.length, busy])

  return (
    <div className="flex h-full flex-col bg-app">
      <header className="flex h-11 items-center gap-2 border-b border-hairline px-3">
        {sidebarCollapsed && (
          <button
            onClick={onExpandSidebar}
            aria-label="Show chats"
            title="Show chats"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-tertiary transition-colors hover:bg-hover hover:text-primary"
          >
            <SidebarIcon />
          </button>
        )}
        <div className="truncate text-[12.5px] font-medium text-primary">
          {title ?? 'New chat'}
        </div>
      </header>

      <div
        ref={scrollRef}
        className="scrollbar-slim flex-1 space-y-5 overflow-y-auto px-3.5 py-4"
      >
        {messages.length === 0 && !busy && (
          <Suggestions onPick={(prompt) => !busy && onSend(prompt)} />
        )}

        {messages.map((message) => (
          <MessageBubble
            key={message.message_uuid}
            message={message}
            isActive={message.message_uuid === activeMessageUuid}
            busy={busy}
            onShowFrom={onShowFrom}
            onEdit={onEdit}
          />
        ))}

        {busy && <ThinkingIndicator />}
      </div>

      <Composer busy={busy} blocked={blocked} onSend={onSend} onStop={onStop} />
    </div>
  )
}
