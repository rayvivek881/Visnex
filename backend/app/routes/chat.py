from typing import List

from fastapi import APIRouter

from app.core.cancellation import request_cancel
from app.core.security import CurrentUser
from app.services.chat import ChatService
from app.services.turn import TurnService
from app.utilities.structures import (
  CancelResponse,
  ChatHistoryResponse,
  ChatSummary,
  CreateChatRequest,
  SendMessageRequest,
  SendMessageResponse,
)

router = APIRouter()


@router.post("/", response_model=ChatSummary)
def create_chat(payload: CreateChatRequest, user_uuid: str = CurrentUser) -> ChatSummary:
  """
  Open a new chat for the signed in user.

  Args:
    payload (CreateChatRequest): An optional title.
    user_uuid (str): The signed in user, taken from the session token.

  Returns:
    ChatSummary: The created chat.
  """
  return ChatService.create_chat(user_uuid, payload.title)


@router.get("/", response_model=List[ChatSummary])
def list_chats(user_uuid: str = CurrentUser) -> List[ChatSummary]:
  """
  List the signed in user's chats, most recently used first.

  Args:
    user_uuid (str): The signed in user, taken from the session token.

  Returns:
    List[ChatSummary]: The user's chats.
  """
  return ChatService.list_chats(user_uuid)


@router.get("/{chat_uuid}", response_model=ChatHistoryResponse)
def get_chat(chat_uuid: str, user_uuid: str = CurrentUser) -> ChatHistoryResponse:
  """
  Load one chat together with its full message history.

  Args:
    chat_uuid (str): The chat to load.
    user_uuid (str): The signed in user, taken from the session token.

  Returns:
    ChatHistoryResponse: The chat and every live message in it.
  """
  chat = ChatService.get_chat(chat_uuid, user_uuid)
  messages = ChatService.get_history(chat_uuid)

  return ChatHistoryResponse(chat=chat, messages=messages)


@router.delete("/{chat_uuid}", response_model=ChatSummary)
def delete_chat(chat_uuid: str, user_uuid: str = CurrentUser) -> ChatSummary:
  """
  Soft delete one of the signed in user's chats.

  Args:
    chat_uuid (str): The chat to remove.
    user_uuid (str): The signed in user, taken from the session token.

  Returns:
    ChatSummary: The chat as it was before being removed.
  """
  return ChatService.delete_chat(chat_uuid, user_uuid)


@router.post("/{chat_uuid}/cancel", response_model=CancelResponse)
def cancel_turn(chat_uuid: str, user_uuid: str = CurrentUser) -> CancelResponse:
  """
  Ask the turn running for this chat to stop.

  The prompt already stored for that turn stays, so the conversation keeps what
  the user asked. Only the answer is abandoned.

  Args:
    chat_uuid (str): The chat whose turn should stop.
    user_uuid (str): The signed in user, taken from the session token.

  Returns:
    CancelResponse: Whether a turn was actually in flight.
  """
  ChatService.get_chat(chat_uuid, user_uuid)

  return CancelResponse(chat_uuid=chat_uuid, cancelled=request_cancel(chat_uuid))


@router.put("/{chat_uuid}/messages/{message_uuid}", response_model=SendMessageResponse)
def edit_message(
  chat_uuid: str,
  message_uuid: str,
  payload: SendMessageRequest,
  user_uuid: str = CurrentUser,
) -> SendMessageResponse:
  """
  Rewrite an earlier prompt and answer the conversation again from there.

  Args:
    chat_uuid (str): The chat being edited.
    message_uuid (str): The prompt being rewritten.
    payload (SendMessageRequest): The replacement text.
    user_uuid (str): The signed in user, taken from the session token.

  Returns:
    SendMessageResponse: The rewritten prompt and its fresh answer.
  """
  return TurnService.regenerate(
    chat_uuid,
    message_uuid,
    payload.content,
    user_uuid,
    payload.viewport_width,
    payload.viewport_height,
  )


@router.post("/{chat_uuid}/messages", response_model=SendMessageResponse)
def send_message(
  chat_uuid: str, payload: SendMessageRequest, user_uuid: str = CurrentUser
) -> SendMessageResponse:
  """
  Run one chat turn and return both the prompt and the planned response.

  Args:
    chat_uuid (str): The chat being continued.
    payload (SendMessageRequest): What the user typed.
    user_uuid (str): The signed in user, taken from the session token.

  Returns:
    SendMessageResponse: The stored user and assistant messages.
  """
  return TurnService.process(
    chat_uuid,
    payload.content,
    user_uuid,
    payload.viewport_width,
    payload.viewport_height,
  )
