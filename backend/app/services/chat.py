from datetime import datetime
from typing import List, Optional

from app.core.config import ChatConfig
from app.core.exceptions import InvalidInputError, ResourceNotFoundError
from app.databases.db_connection import get_session
from app.models.chats import Chat
from app.models.messages import Message
from app.utilities.common import derive_chat_title, new_uuid
from app.utilities.enums import MessageRole
from app.utilities.structures import ChatMessage, ChatSummary, ContextWindow, TurnPlan


class ChatService:

  @staticmethod
  def create_chat(user_uuid: str, title: Optional[str] = None) -> ChatSummary:
    """
    Open a new chat for a user.

    Args:
      user_uuid (str): The owning user.
      title (Optional[str]): An optional title supplied up front.

    Returns:
      ChatSummary: The created chat.
    """
    chat_uuid = new_uuid()

    with get_session() as session:
      chat = Chat(chat_uuid=chat_uuid, user_uuid=user_uuid, title=title)
      session.add(chat)
      session.commit()
      session.refresh(chat)

      return ChatSummary(
        chat_uuid=chat.chat_uuid,
        user_uuid=chat.user_uuid,
        title=chat.title,
        created_at=chat.created_at,
        updated_at=chat.updated_at,
      )

  @staticmethod
  def get_chat(chat_uuid: str, user_uuid: str = None) -> ChatSummary:
    """
    Load a single chat by its identifier.

    When a user is given, a chat belonging to somebody else reads as missing
    rather than forbidden, so chat ids cannot be probed for existence.

    Args:
      chat_uuid (str): The chat to load.
      user_uuid (str): The owner the chat must belong to, when checking access.

    Returns:
      ChatSummary: The stored chat.
    """
    with get_session() as session:
      query = session.query(Chat).filter(
        Chat.chat_uuid == chat_uuid, Chat.deleted_at.is_(None)
      )
      if user_uuid is not None:
        query = query.filter(Chat.user_uuid == user_uuid)

      chat = query.first()

      if chat is None:
        raise ResourceNotFoundError("Chat")

      return ChatSummary(
        chat_uuid=chat.chat_uuid,
        user_uuid=chat.user_uuid,
        title=chat.title,
        created_at=chat.created_at,
        updated_at=chat.updated_at,
      )

  @staticmethod
  def list_chats(user_uuid: str) -> List[ChatSummary]:
    """
    List every live chat belonging to a user, newest first.

    Args:
      user_uuid (str): The owning user.

    Returns:
      List[ChatSummary]: The user's chats.
    """
    with get_session() as session:
      rows = (
        session.query(Chat)
        .filter(Chat.user_uuid == user_uuid, Chat.deleted_at.is_(None))
        .order_by(Chat.updated_at.desc())
        .all()
      )

      return [
        ChatSummary(
          chat_uuid=row.chat_uuid,
          user_uuid=row.user_uuid,
          title=row.title,
          created_at=row.created_at,
          updated_at=row.updated_at,
        )
        for row in rows
      ]

  @staticmethod
  def delete_chat(chat_uuid: str, user_uuid: str) -> ChatSummary:
    """
    Soft delete one of a user's chats.

    The rows stay in place with a deletion stamp, so a chat removed by mistake
    is still recoverable.

    Args:
      chat_uuid (str): The chat to remove.
      user_uuid (str): The owner the chat must belong to.

    Returns:
      ChatSummary: The chat as it was before being removed.
    """
    summary = ChatService.get_chat(chat_uuid, user_uuid)

    with get_session() as session:
      now = datetime.utcnow()
      session.query(Chat).filter(
        Chat.chat_uuid == chat_uuid, Chat.user_uuid == user_uuid
      ).update({Chat.deleted_at: now}, synchronize_session=False)
      session.query(Message).filter(
        Message.chat_uuid == chat_uuid, Message.deleted_at.is_(None)
      ).update({Message.deleted_at: now}, synchronize_session=False)
      session.commit()

    return summary

  @staticmethod
  def add_message(
    chat_uuid: str,
    role: MessageRole,
    content: str,
    turn_plan: Optional[TurnPlan] = None,
  ) -> ChatMessage:
    """
    Persist one message against a chat.

    The user's prompt is stored before Gemini is called, so a failed or slow
    model response never loses what the user typed.

    Args:
      chat_uuid (str): The chat the message belongs to.
      role (MessageRole): Who produced the message.
      content (str): The message body.
      turn_plan (Optional[TurnPlan]): The rendered plan for assistant turns.

    Returns:
      ChatMessage: The stored message.
    """
    message_uuid = new_uuid()

    with get_session() as session:
      message = Message(
        message_uuid=message_uuid,
        chat_uuid=chat_uuid,
        role=role.value,
        content=content,
        turn_plan=turn_plan.model_dump(mode="json") if turn_plan else None,
      )
      session.add(message)

      chat = session.query(Chat).filter(Chat.chat_uuid == chat_uuid).first()
      if chat is not None:
        chat.updated_at = datetime.utcnow()
        if not chat.title and role == MessageRole.USER:
          chat.title = derive_chat_title(content)

      session.commit()
      session.refresh(message)

      return ChatService._to_struct(message)

  @staticmethod
  def edit_message(chat_uuid: str, message_uuid: str, content: str) -> ChatMessage:
    """
    Rewrite an earlier prompt and soft delete everything that followed it.

    Editing a message invalidates the rest of the conversation, because every
    later turn was answered against text the user has now changed. Those rows
    are marked deleted rather than removed, so the original exchange is still
    recoverable, and the context window skips them from then on.

    Args:
      chat_uuid (str): The chat being edited.
      message_uuid (str): The message to rewrite.
      content (str): The replacement text.

    Returns:
      ChatMessage: The rewritten message.
    """
    with get_session() as session:
      message = (
        session.query(Message)
        .filter(
          Message.message_uuid == message_uuid,
          Message.chat_uuid == chat_uuid,
          Message.deleted_at.is_(None),
        )
        .first()
      )

      if message is None:
        raise ResourceNotFoundError("Message")

      if message.role != MessageRole.USER.value:
        raise InvalidInputError("Only a prompt you sent can be edited")

      now = datetime.utcnow()

      session.query(Message).filter(
        Message.chat_uuid == chat_uuid,
        Message.id > message.id,
        Message.deleted_at.is_(None),
      ).update({Message.deleted_at: now}, synchronize_session=False)

      message.content = content
      message.updated_at = now

      chat = session.query(Chat).filter(Chat.chat_uuid == chat_uuid).first()
      if chat is not None:
        chat.updated_at = now

      session.commit()
      session.refresh(message)

      return ChatService._to_struct(message)

  @staticmethod
  def get_context_window(chat_uuid: str) -> ContextWindow:
    """
    Pull the recent history that is sent to Gemini for the current turn.

    Rows are read newest first so the limit keeps the latest messages, then
    reversed back into conversation order. The character budget is applied
    from the newest end, and a leading assistant message is dropped because
    a history that opens on a model turn confuses the model.

    Args:
      chat_uuid (str): The chat being processed.

    Returns:
      ContextWindow: The trimmed history plus the limits that produced it.
    """
    with get_session() as session:
      rows = (
        session.query(Message)
        .filter(
          Message.chat_uuid == chat_uuid,
          Message.deleted_at.is_(None),
        )
        .order_by(Message.created_at.desc(), Message.id.desc())
        .limit(ChatConfig.CONTEXT_MESSAGE_LIMIT)
        .all()
      )

    rows.reverse()
    messages = [ChatService._to_struct(row) for row in rows]

    kept: List[ChatMessage] = []
    char_count = 0
    for message in reversed(messages):
      length = len(message.content) + ChatService._plan_length(message)
      if kept and char_count + length > ChatConfig.CONTEXT_CHAR_LIMIT:
        break
      char_count += length
      kept.append(message)

    kept.reverse()

    while kept and kept[0].role == MessageRole.ASSISTANT:
      char_count -= len(kept[0].content) + ChatService._plan_length(kept[0])
      kept.pop(0)

    return ContextWindow(
      messages=kept,
      message_limit=ChatConfig.CONTEXT_MESSAGE_LIMIT,
      char_limit=ChatConfig.CONTEXT_CHAR_LIMIT,
      char_count=char_count,
    )

  @staticmethod
  def get_history(chat_uuid: str) -> List[ChatMessage]:
    """
    Load every live message in a chat in conversation order.

    Args:
      chat_uuid (str): The chat to load.

    Returns:
      List[ChatMessage]: The full history.
    """
    with get_session() as session:
      rows = (
        session.query(Message)
        .filter(
          Message.chat_uuid == chat_uuid,
          Message.deleted_at.is_(None),
        )
        .order_by(Message.created_at.asc(), Message.id.asc())
        .all()
      )

      return [ChatService._to_struct(row) for row in rows]

  @staticmethod
  def _plan_length(message: ChatMessage) -> int:
    """
    Measure how much a turn's panels add to what is sent to the model.

    Panels travel to Gemini alongside the reply, so the character budget has to
    account for them or the real payload runs well past the configured limit.

    Args:
      message (ChatMessage): The message being measured.

    Returns:
      int: The approximate character cost of this message's panels.
    """
    if message.turn_plan is None:
      return 0

    return sum(
      len(panel.screen_type.value) + len(str(panel.params)) + 4
      for panel in message.turn_plan.panels
    )

  @staticmethod
  def _to_struct(message: Message) -> ChatMessage:
    """
    Convert a stored message row into its transport structure.

    Args:
      message (Message): The row to convert.

    Returns:
      ChatMessage: The converted message.
    """
    return ChatMessage(
      message_uuid=message.message_uuid,
      chat_uuid=message.chat_uuid,
      role=MessageRole(message.role),
      content=message.content,
      turn_plan=TurnPlan(**message.turn_plan) if message.turn_plan else None,
      created_at=message.created_at,
    )
