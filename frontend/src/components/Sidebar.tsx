import { useAuth } from '@/auth/AuthProvider'
import { ChatSummary } from '@/types/api'
import ChatList from './ChatList'
import { LogoutIcon, SidebarIcon } from './Icons'
import Logo from './Logo'
import ThemeToggle from './ThemeToggle'

interface SidebarProps {
  chats: ChatSummary[]
  activeChatUuid: string | null
  busy: boolean
  busyChatUuid: string | null
  onSelect: (chatUuid: string) => void
  onNew: () => void
  onDelete: (chatUuid: string) => void
  onCollapse: () => void
}

export default function Sidebar({
  chats,
  activeChatUuid,
  busy,
  busyChatUuid,
  onSelect,
  onNew,
  onDelete,
  onCollapse,
}: SidebarProps) {
  const { user, logout } = useAuth()

  return (
    <div className="flex h-full w-[248px] shrink-0 flex-col border-r border-hairline bg-sidebar">
      <header className="flex items-center gap-2.5 px-3.5 py-3">
        <Logo />
        <div className="flex-1 leading-tight">
          <div className="text-[13.5px] font-semibold tracking-tight text-primary">Visnex</div>
          <div className="font-mono text-[9.5px] tracking-wide text-tertiary">visualizer</div>
        </div>
        <ThemeToggle />
        <button
          onClick={onCollapse}
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-tertiary transition-colors hover:bg-hover hover:text-primary"
        >
          <SidebarIcon />
        </button>
      </header>

      <div className="min-h-0 flex-1">
        <ChatList
          chats={chats}
          activeChatUuid={activeChatUuid}
          busy={busy}
          busyChatUuid={busyChatUuid}
          onSelect={onSelect}
          onNew={onNew}
          onDelete={onDelete}
        />
      </div>

      <div className="flex items-center gap-2 border-t border-hairline px-3 py-2.5">
        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-[10px] font-semibold uppercase text-white">
          {(user?.display_name ?? user?.email ?? '?').slice(0, 1)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[11.5px] text-primary">
            {user?.display_name ?? user?.email}
          </div>
          <div className="truncate font-mono text-[9.5px] text-tertiary">{user?.plan} plan</div>
        </div>
        <button
          onClick={() => void logout()}
          aria-label="Sign out"
          title="Sign out"
          className="flex h-6 w-6 items-center justify-center rounded-lg text-tertiary transition-colors hover:bg-hover hover:text-primary"
        >
          <LogoutIcon />
        </button>
      </div>
    </div>
  )
}
