import { useCallback, useEffect, useRef, useState } from 'react'
import { CancelledError, get, post, put, remove } from '@/api/client'
import { MessageRole } from '@/enums/turnStatus'
import {
  ChatHistoryResponse,
  ChatMessage,
  ChatSummary,
  SendMessageResponse,
} from '@/types/api'

const CANVAS_ID = 'visnex-canvas'

function measureCanvas(): { viewport_width: number; viewport_height: number } {
  const element = document.getElementById(CANVAS_ID)
  if (!element) return { viewport_width: 0, viewport_height: 0 }

  const rect = element.getBoundingClientRect()
  return {
    viewport_width: Math.round(rect.width),
    viewport_height: Math.round(rect.height),
  }
}

export function useChat() {
  const [chat, setChat] = useState<ChatSummary | null>(null)
  const [chats, setChats] = useState<ChatSummary[]>([])
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [activeMessageUuid, setActiveMessageUuid] = useState<string | null>(null)
  const [busyChatUuid, setBusyChatUuid] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const abortRef = useRef<AbortController | null>(null)
  const openChatRef = useRef<string | null>(null)

  openChatRef.current = chat?.chat_uuid ?? null

  const refreshChats = useCallback(async () => {
    try {
      setChats(await get<ChatSummary[]>('/chats/'))
    } catch (caught) {
      setError((caught as Error).message)
    }
  }, [])

  const openChat = useCallback(async () => {
    try {
      const created = await post<ChatSummary>('/chats/', {})
      setChat(created)
      setMessages([])
      setActiveMessageUuid(null)
      setError(null)
      await refreshChats()
    } catch (caught) {
      setError((caught as Error).message)
    }
  }, [refreshChats])

  const selectChat = useCallback(async (chatUuid: string) => {
    try {
      const history = await get<ChatHistoryResponse>(`/chats/${chatUuid}`)
      setChat(history.chat)
      setMessages(history.messages)
      setError(null)

      const lastDrawn = [...history.messages]
        .reverse()
        .find((item) => item.turn_plan?.panels.length)

      setActiveMessageUuid(lastDrawn ? lastDrawn.message_uuid : null)
    } catch (caught) {
      setError((caught as Error).message)
    }
  }, [])

  const deleteChat = useCallback(
    async (chatUuid: string) => {
      try {
        await remove(`/chats/${chatUuid}`)
        const remaining = await get<ChatSummary[]>('/chats/')
        setChats(remaining)

        if (openChatRef.current === chatUuid) {
          if (remaining.length > 0) await selectChat(remaining[0].chat_uuid)
          else await openChat()
        }
      } catch (caught) {
        setError((caught as Error).message)
      }
    },
    [selectChat, openChat],
  )

  useEffect(() => {
    let active = true

    get<ChatSummary[]>('/chats/')
      .then(async (existing) => {
        if (!active) return
        setChats(existing)
        if (existing.length > 0) await selectChat(existing[0].chat_uuid)
        else await openChat()
      })
      .catch((caught) => {
        if (active) setError((caught as Error).message)
      })

    return () => {
      active = false
    }
  }, [openChat, selectChat])

  const run = useCallback(
    async (
      chatUuid: string,
      call: (signal: AbortSignal) => Promise<SendMessageResponse>,
      replaceFrom: string | null,
      rollback: ChatMessage[],
    ) => {
      const controller = new AbortController()
      abortRef.current = controller

      setBusyChatUuid(chatUuid)
      setError(null)

      try {
        const response = await call(controller.signal)

        if (openChatRef.current !== chatUuid) return

        setMessages((current) => {
          const index =
            replaceFrom === null
              ? current.length
              : current.findIndex((item) => item.message_uuid === replaceFrom)

          const base = index === -1 ? current : current.slice(0, index)
          const next = [...base, response.user_message]

          if (response.assistant_message) next.push(response.assistant_message)
          return next
        })

        if (response.assistant_message?.turn_plan?.panels.length) {
          setActiveMessageUuid(response.assistant_message.message_uuid)
        }
      } catch (caught) {
        if (openChatRef.current !== chatUuid) return

        if (!(caught instanceof CancelledError)) setError((caught as Error).message)
        try {
          const history = await get<ChatHistoryResponse>(`/chats/${chatUuid}`)
          if (openChatRef.current === chatUuid) setMessages(history.messages)
        } catch {
          if (openChatRef.current === chatUuid) setMessages(rollback)
        }
      } finally {
        abortRef.current = null
        setBusyChatUuid(null)
        refreshChats()
      }
    },
    [refreshChats],
  )

  const send = useCallback(
    async (content: string) => {
      if (!chat || busyChatUuid) return

      const chatUuid = chat.chat_uuid
      const pendingUuid = `pending-${Date.now()}`
      const optimistic: ChatMessage = {
        message_uuid: pendingUuid,
        chat_uuid: chatUuid,
        role: MessageRole.USER,
        content,
        turn_plan: null,
        created_at: null,
      }

      setMessages([...messages, optimistic])

      await run(
        chatUuid,
        (signal) =>
          post<SendMessageResponse>(
            `/chats/${chatUuid}/messages`,
            { content, ...measureCanvas() },
            signal,
          ),
        pendingUuid,
        messages,
      )
    },
    [chat, busyChatUuid, messages, run],
  )

  const edit = useCallback(
    async (messageUuid: string, content: string) => {
      if (!chat || busyChatUuid) return

      const chatUuid = chat.chat_uuid
      const index = messages.findIndex((item) => item.message_uuid === messageUuid)
      if (index === -1) return

      const truncated = [...messages.slice(0, index), { ...messages[index], content }]
      setMessages(truncated)

      await run(
        chatUuid,
        (signal) =>
          put<SendMessageResponse>(
            `/chats/${chatUuid}/messages/${messageUuid}`,
            { content, ...measureCanvas() },
            signal,
          ),
        messageUuid,
        messages,
      )
    },
    [chat, busyChatUuid, messages, run],
  )

  const stop = useCallback(() => {
    if (!busyChatUuid) return

    post(`/chats/${busyChatUuid}/cancel`, {}).catch(() => undefined)
    abortRef.current?.abort()
  }, [busyChatUuid])

  const showFrom = useCallback((message: ChatMessage) => {
    setActiveMessageUuid(message.message_uuid)
  }, [])

  const activePlan =
    messages.find((message) => message.message_uuid === activeMessageUuid)?.turn_plan ?? null

  return {
    chat,
    chats,
    messages,
    activePlan,
    activeMessageUuid,
    busyChatUuid,
    thisChatBusy: busyChatUuid !== null && busyChatUuid === (chat?.chat_uuid ?? null),
    anyChatBusy: busyChatUuid !== null,
    error,
    send,
    edit,
    stop,
    showFrom,
    selectChat,
    deleteChat,
    newChat: openChat,
  }
}
