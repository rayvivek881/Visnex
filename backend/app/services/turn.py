from app.core.cancellation import TurnCancelled, begin, finish, raise_if_cancelled
from app.core.config import GeminiConfig
from app.services.chat import ChatService
from app.services.gemini import GeminiService
from app.utilities.enums import MessageRole
from app.utilities.structures import SendMessageResponse


class TurnService:

  @staticmethod
  def _plan(chat_uuid: str, content: str, width: int = 0, height: int = 0):
    """
    Build the plan for a turn from the chat's current context window.

    Args:
      chat_uuid (str): The chat being answered.
      content (str): The prompt for this turn.

    Returns:
      TurnPlan: The plan to store against the assistant message.
    """
    context = ChatService.get_context_window(chat_uuid)
    raise_if_cancelled(chat_uuid)

    if not GeminiConfig.is_enabled():
      return GeminiService.fallback_plan(
        "Gemini is not configured, so nothing was drawn for this turn."
      )

    return GeminiService.plan_turn(context, content, chat_uuid, width, height)

  @staticmethod
  def _run(
    chat_uuid: str, user_message, content: str, width: int = 0, height: int = 0
  ) -> SendMessageResponse:
    """
    Plan a turn and store its answer, unless the user cancels first.

    A cancelled turn keeps the prompt that was already stored and returns with
    no assistant message, so the conversation shows what was asked without a
    half finished answer attached to it.

    Args:
      chat_uuid (str): The chat being answered.
      user_message (ChatMessage): The prompt already stored for this turn.
      content (str): The prompt text.

    Returns:
      SendMessageResponse: The turn, with no answer when it was cancelled.
    """
    begin(chat_uuid)
    try:
      plan = TurnService._plan(chat_uuid, content, width, height)
      raise_if_cancelled(chat_uuid)

      assistant_message = ChatService.add_message(
        chat_uuid, MessageRole.ASSISTANT, plan.reply, turn_plan=plan
      )

      return SendMessageResponse(
        chat_uuid=chat_uuid,
        user_message=user_message,
        assistant_message=assistant_message,
        cancelled=False,
      )
    except TurnCancelled:
      return SendMessageResponse(
        chat_uuid=chat_uuid,
        user_message=user_message,
        assistant_message=None,
        cancelled=True,
      )
    finally:
      finish(chat_uuid)

  @staticmethod
  def process(
    chat_uuid: str, content: str, user_uuid: str, width: int = 0, height: int = 0
  ) -> SendMessageResponse:
    """
    Run one full chat turn for a chat.

    The prompt is stored before anything else, so a failed, slow or cancelled
    model call never loses what the user typed.

    Args:
      chat_uuid (str): The chat being continued.
      content (str): What the user typed.

    Returns:
      SendMessageResponse: The messages produced by this turn.
    """
    ChatService.get_chat(chat_uuid, user_uuid)
    user_message = ChatService.add_message(chat_uuid, MessageRole.USER, content)

    return TurnService._run(chat_uuid, user_message, content, width, height)

  @staticmethod
  def regenerate(
    chat_uuid: str,
    message_uuid: str,
    content: str,
    user_uuid: str,
    width: int = 0,
    height: int = 0,
  ) -> SendMessageResponse:
    """
    Rewrite an earlier prompt and answer the conversation again from there.

    Everything after the edited message is soft deleted first, so the context
    window rebuilt for this turn ends at the edited prompt.

    Args:
      chat_uuid (str): The chat being edited.
      message_uuid (str): The prompt being rewritten.
      content (str): The replacement text.

    Returns:
      SendMessageResponse: The rewritten prompt and its fresh answer.
    """
    ChatService.get_chat(chat_uuid, user_uuid)
    user_message = ChatService.edit_message(chat_uuid, message_uuid, content)

    return TurnService._run(chat_uuid, user_message, content, width, height)
