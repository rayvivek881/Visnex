import threading
from typing import Set


class TurnCancelled(Exception):
  """Raised inside a turn once the user has asked for it to stop."""


_lock = threading.Lock()
_running: Set[str] = set()
_cancelled: Set[str] = set()


def begin(chat_uuid: str) -> None:
  """
  Mark a chat as having a turn in flight.

  Any cancel left over from an earlier turn is cleared here, so a stale flag
  cannot kill the turn that follows it.

  Args:
    chat_uuid (str): The chat starting a turn.

  Returns:
    None
  """
  with _lock:
    _cancelled.discard(chat_uuid)
    _running.add(chat_uuid)


def finish(chat_uuid: str) -> None:
  """
  Mark a chat's turn as no longer in flight.

  Args:
    chat_uuid (str): The chat whose turn has ended.

  Returns:
    None
  """
  with _lock:
    _running.discard(chat_uuid)
    _cancelled.discard(chat_uuid)


def request_cancel(chat_uuid: str) -> bool:
  """
  Ask the turn running for a chat to stop at its next checkpoint.

  The work itself is a blocking call into Gemini and cannot be killed outright,
  so the flag is read between model attempts and the turn unwinds from there.

  Args:
    chat_uuid (str): The chat to stop.

  Returns:
    bool: True when a turn was actually in flight.
  """
  with _lock:
    was_running = chat_uuid in _running
    _cancelled.add(chat_uuid)
    return was_running


def is_cancelled(chat_uuid: str) -> bool:
  """
  Report whether this chat's turn has been asked to stop.

  Args:
    chat_uuid (str): The chat being checked.

  Returns:
    bool: True when a cancel is pending.
  """
  with _lock:
    return chat_uuid in _cancelled


def raise_if_cancelled(chat_uuid: str) -> None:
  """
  Abort the current turn when the user has asked for it to stop.

  Args:
    chat_uuid (str): The chat being checked.

  Returns:
    None
  """
  if is_cancelled(chat_uuid):
    raise TurnCancelled()
