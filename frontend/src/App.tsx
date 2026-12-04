import { useAuth } from '@/auth/AuthProvider'
import AuthScreen from '@/auth/AuthScreen'
import ChatPanel from '@/components/ChatPanel'
import PanelGrid from '@/components/PanelGrid'
import ResizeHandle from '@/components/ResizeHandle'
import Sidebar from '@/components/Sidebar'
import { useChat } from '@/hooks/useChat'
import { useResizablePanel } from '@/hooks/useResizablePanel'
import { useSidebarCollapse } from '@/hooks/useSidebarCollapse'

function Workspace() {
  const {
    chat,
    chats,
    messages,
    activePlan,
    activeMessageUuid,
    busyChatUuid,
    thisChatBusy,
    anyChatBusy,
    error,
    send,
    edit,
    stop,
    showFrom,
    selectChat,
    deleteChat,
    newChat,
  } = useChat()
  const { width, dragging, startDrag, reset, nudge, minWidth, maxWidth } = useResizablePanel()
  const { collapsed, toggle } = useSidebarCollapse()

  return (
    <div className="flex h-screen overflow-hidden bg-sidebar">
      {!collapsed && (
        <Sidebar
          chats={chats}
          activeChatUuid={chat?.chat_uuid ?? null}
          busy={anyChatBusy}
          onSelect={selectChat}
          busyChatUuid={busyChatUuid}
          onNew={newChat}
          onDelete={deleteChat}
          onCollapse={toggle}
        />
      )}

      <div style={{ width }} className="min-w-0 shrink-0 border-r border-hairline">
        <ChatPanel
          title={chat?.title ?? null}
          messages={messages}
          busy={thisChatBusy}
          blocked={anyChatBusy && !thisChatBusy}
          activeMessageUuid={activeMessageUuid}
          onSend={send}
          onStop={stop}
          onEdit={edit}
          onShowFrom={showFrom}
          sidebarCollapsed={collapsed}
          onExpandSidebar={toggle}
        />
      </div>

      <ResizeHandle
        active={dragging}
        width={width}
        minWidth={minWidth}
        maxWidth={maxWidth}
        onPointerDown={startDrag}
        onReset={reset}
        onNudge={nudge}
      />

      <main className="my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-hairline bg-app bg-dots shadow-panel">
        {error && (
          <div className="mx-3 mt-3 rounded-xl border border-accent/30 bg-accentSoft px-3 py-2 text-[12px] text-accentText">
            {error}
          </div>
        )}

        <div id="visnex-canvas" className="min-h-0 flex-1">
          {activePlan ? (
            <PanelGrid plan={activePlan} onVariantChange={() => undefined} />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-hairline bg-surface text-tertiary shadow-panel">
                <svg width="22" height="22" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M1.5 12.5C3.5 12.5 4 3.5 6.5 3.5C9 3.5 9 12.5 11.5 12.5C13.3 12.5 14 9 14.5 7"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="text-[12.5px] text-secondary">Ask for a graph to begin</div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default function App() {
  const { user, ready } = useAuth()

  if (!ready) {
    return (
      <div className="flex h-screen items-center justify-center bg-app">
        <span className="font-mono text-[11px] text-tertiary">loading</span>
      </div>
    )
  }

  return user ? <Workspace /> : <AuthScreen />
}
