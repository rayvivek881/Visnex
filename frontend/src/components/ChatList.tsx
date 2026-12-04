import { ChatSummary } from '@/types/api'
import { NewChatIcon, TrashIcon } from './Icons'

interface ChatListProps {
  chats: ChatSummary[]
  activeChatUuid: string | null
  busy: boolean
  busyChatUuid: string | null
  onSelect: (chatUuid: string) => void
  onNew: () => void
  onDelete: (chatUuid: string) => void
}

function groupLabel(updatedAt: string | null): string {
  if (!updatedAt) return 'Earlier'

  const updated = new Date(updatedAt + 'Z')
  const days = Math.floor((Date.now() - updated.getTime()) / 86400000)

  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return 'Previous 7 days'
  if (days < 30) return 'Previous 30 days'
  return 'Earlier'
}

export default function ChatList({
  chats,
  activeChatUuid,
  busy,
  busyChatUuid,
  onSelect,
  onNew,
  onDelete,
}: ChatListProps) {
  const groups: Array<[string, ChatSummary[]]> = []

  for (const chat of chats) {
    const label = groupLabel(chat.updated_at)
    const last = groups[groups.length - 1]
    if (last && last[0] === label) last[1].push(chat)
    else groups.push([label, [chat]])
  }

  return (
    <div className="flex h-full flex-col">
      <button
        onClick={onNew}
        disabled={busy}
        className="mx-2 mb-1 flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-primary transition-colors hover:bg-hover disabled:opacity-50"
      >
        <NewChatIcon size={14} />
        New chat
      </button>

      <div className="scrollbar-slim flex-1 overflow-y-auto px-2 pb-2">
        {chats.length === 0 && (
          <div className="px-2.5 py-2 text-[11.5px] text-tertiary">No chats yet</div>
        )}

        {groups.map(([label, items]) => (
          <div key={label} className="mb-1">
            <div className="px-2.5 pb-1 pt-2.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-tertiary">
              {label}
            </div>
            {items.map((chat) => (
              <div
                key={chat.chat_uuid}
                className={
                  chat.chat_uuid === activeChatUuid
                    ? 'group flex items-center gap-1 rounded-lg bg-hover px-2.5 py-1.5'
                    : 'group flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors hover:bg-hover'
                }
              >
                <button
                  onClick={() => onSelect(chat.chat_uuid)}
                  className="min-w-0 flex-1 truncate text-left text-[12.5px] text-primary"
                  title={chat.title ?? 'Untitled chat'}
                >
                  {chat.title ?? 'Untitled chat'}
                </button>
                {chat.chat_uuid === busyChatUuid && (
                  <span className="h-1.5 w-1.5 shrink-0 animate-dot rounded-full bg-accent" />
                )}
                <button
                  onClick={() => onDelete(chat.chat_uuid)}
                  aria-label="Delete chat"
                  title="Delete"
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-tertiary opacity-0 transition-opacity hover:text-accentText group-hover:opacity-100"
                >
                  <TrashIcon size={12} />
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
