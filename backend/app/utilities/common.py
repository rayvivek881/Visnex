import uuid
from typing import Any, Dict, List

from app.core.config import ChatConfig


def new_uuid() -> str:
  """
  Generate a fresh identifier for a chat or message row.

  Returns:
    str: A random UUID in string form.
  """
  return str(uuid.uuid4())


def derive_chat_title(content: str) -> str:
  """
  Build a short chat title from the first prompt in the conversation.

  Args:
    content (str): The first message the user sent.

  Returns:
    str: A trimmed single line title.
  """
  flattened = " ".join(content.split())
  if len(flattened) <= ChatConfig.TITLE_MAX_LENGTH:
    return flattened

  return flattened[: ChatConfig.TITLE_MAX_LENGTH - 1].rstrip() + "…"


def assign_panel_keys(panels: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
  """
  Normalise panel keys so the frontend always receives A, B, C in order.

  Args:
    panels (List[Dict[str, Any]]): Panels as produced by the model.

  Returns:
    List[Dict[str, Any]]: The same panels with sequential keys applied.
  """
  from app.utilities.constants import PANEL_KEYS

  for index, panel in enumerate(panels[: len(PANEL_KEYS)]):
    panel["panel_key"] = PANEL_KEYS[index]

  return panels[: len(PANEL_KEYS)]
