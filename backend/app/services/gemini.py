import json
import logging
import time
from typing import Any, Dict, List

from app.core.config import ChatConfig, GeminiConfig
from app.core.cancellation import raise_if_cancelled
from app.core.exceptions import GeminiError, GeminiNotConfiguredError
from app.services.plan_schema import PlannedTurn
from app.services.prompt import build_system_instruction
from app.utilities.constants import (
  GEMINI_MODEL_ROLE,
  GEMINI_USER_ROLE,
  GRID_COLUMNS,
  GRID_ROWS,
  PANEL_KEYS,
)
from app.utilities.enums import MessageRole, ScreenType, TurnStatus
from app.utilities.layout import build_layout
from app.utilities.structures import ContextWindow, Panel, TurnPlan

logger = logging.getLogger(__name__)

SKIP_MODEL_MARKERS = (
  "503",
  "502",
  "500",
  "429",
  "404",
  "UNAVAILABLE",
  "RESOURCE_EXHAUSTED",
  "NOT_FOUND",
  "DEADLINE_EXCEEDED",
  "overloaded",
  "timed out",
  "Timeout",
  "timeout",
  "ConnectionError",
  "Connection aborted",
  "Max retries exceeded",
)


class GeminiService:
  @staticmethod
  def _client():
    """
    Build a Gemini client from the configured API key.

    Returns:
      genai.Client: A client bound to the configured key.
    """
    if not GeminiConfig.is_enabled():
      raise GeminiNotConfiguredError()

    from google import genai
    from google.genai import types

    return genai.Client(
      api_key=GeminiConfig.API_KEY,
      http_options=types.HttpOptions(timeout=GeminiConfig.TIMEOUT_SECONDS * 1000),
    )

  @staticmethod
  def _render_message(message) -> str:
    """
    Render one stored message as the text Gemini sees.

    An assistant turn carries its panels as well as its reply. Without them the
    model only sees prose such as "here are the three visualizations" and has
    no way to repeat or adjust what is already on screen when the user says
    "add one more".

    Args:
      message (ChatMessage): The stored message.

    Returns:
      str: The text for this message.
    """
    plan = message.turn_plan
    if plan is None or not plan.panels:
      return message.content

    lines = [message.content, "[panels currently drawn]"]
    for panel in plan.panels:
      lines.append(
        f"{panel.panel_key} {panel.screen_type.value} "
        f"at {panel.column_start},{panel.row_start} span {panel.column_span}x{panel.row_span} "
        f"{json.dumps(panel.params, separators=(',', ':'))}"
      )

    return "\n".join(lines)

  @staticmethod
  def _build_contents(context: ContextWindow, prompt: str) -> List[Dict[str, Any]]:
    """
    Turn stored history into the contents list Gemini expects.

    Visnex stores the assistant role as "assistant" because that is what the
    frontend reads. Gemini calls the same role "model", so the two names are
    reconciled here and nowhere else.

    Args:
      context (ContextWindow): The trimmed history for this chat.
      prompt (str): The prompt for the current turn.

    Returns:
      List[Dict[str, Any]]: Content entries in conversation order.
    """
    contents: List[Dict[str, Any]] = []

    for message in context.messages:
      role = (
        GEMINI_MODEL_ROLE
        if message.role == MessageRole.ASSISTANT
        else GEMINI_USER_ROLE
      )
      contents.append(
        {"role": role, "parts": [{"text": GeminiService._render_message(message)}]}
      )

    if not contents or contents[-1]["parts"][0]["text"] != prompt:
      contents.append({"role": GEMINI_USER_ROLE, "parts": [{"text": prompt}]})

    return contents

  @staticmethod
  def _parse_params(raw: str) -> Dict[str, Any]:
    """
    Read the parameter object a panel carries as JSON text.

    Parameters travel as a string because the response schema cannot describe a
    free form object. A panel whose parameters do not parse is kept with empty
    parameters rather than failing the whole turn.

    Args:
      raw (str): The JSON text the model produced.

    Returns:
      Dict[str, Any]: The parsed parameters.
    """
    if not raw or not raw.strip():
      return {}

    try:
      parsed = json.loads(raw)
    except json.JSONDecodeError:
      return {}

    return parsed if isinstance(parsed, dict) else {}

  @staticmethod
  def _to_turn_plan(planned: PlannedTurn) -> TurnPlan:
    """
    Convert the model's flat plan into the structure the app stores and serves.

    Panel keys are assigned here rather than trusted from the model, so the
    frontend always receives A, B, C in order.

    Args:
      planned (PlannedTurn): The plan as the model returned it.

    Returns:
      TurnPlan: The plan in Visnex form.
    """
    if planned.status != TurnStatus.DRAWN:
      return TurnPlan(
        status=planned.status,
        reply=planned.reply,
        layout=build_layout(planned.layout_kind, 0),
        panels=[],
      )

    panels: List[Panel] = []
    limit = min(ChatConfig.MAX_PANELS, len(PANEL_KEYS))
    recognised = []
    unknown = []

    for planned_panel in planned.panels:
      try:
        recognised.append((ScreenType(planned_panel.screen_type), planned_panel))
      except ValueError:
        unknown.append(planned_panel.screen_type)

    if unknown:
      logger.warning("Gemini asked for unknown screens: %s", ", ".join(unknown))

    allowed = recognised[-limit:] if len(recognised) > limit else recognised

    for index, (screen_type, planned_panel) in enumerate(allowed):
      variants = planned_panel.variants or []
      active = planned_panel.active_variant or None
      if active and active not in variants:
        variants = [active] + variants

      panels.append(
        Panel(
          panel_key=PANEL_KEYS[index],
          screen_type=screen_type,
          title=planned_panel.title,
          subtitle=planned_panel.subtitle or None,
          params=GeminiService._parse_params(planned_panel.params_json),
          variants=variants,
          active_variant=active,
          column_start=min(max(planned_panel.column_start, 1), GRID_COLUMNS),
          row_start=min(max(planned_panel.row_start, 1), GRID_ROWS),
          column_span=min(max(planned_panel.column_span, 1), GRID_COLUMNS),
          row_span=min(max(planned_panel.row_span, 1), GRID_ROWS),
        )
      )

    status = TurnStatus.DRAWN if panels else planned.status

    return TurnPlan(
      status=status,
      reply=planned.reply,
      layout=build_layout(planned.layout_kind, len(panels)),
      panels=panels,
    )

  @staticmethod
  def plan_turn(
    context: ContextWindow,
    prompt: str,
    chat_uuid=None,
    viewport_width: int = 0,
    viewport_height: int = 0,
  ) -> TurnPlan:
    """
    Ask Gemini which visualizations this turn should draw.

    The schema sent to Gemini carries no default values, because the API
    rejects a response schema that has any, so a flat planning model is used
    and converted into the richer internal structure afterwards.

    Args:
      context (ContextWindow): The recent history for this chat.
      prompt (str): The prompt for the current turn.

    Returns:
      TurnPlan: The planned panels, layout and reply.
    """
    from google.genai import types

    client = GeminiService._client()
    contents = GeminiService._build_contents(context, prompt)

    config = types.GenerateContentConfig(
      system_instruction=build_system_instruction(viewport_width, viewport_height),
      response_mime_type="application/json",
      response_schema=PlannedTurn,
      temperature=GeminiConfig.TEMPERATURE,
      max_output_tokens=GeminiConfig.MAX_OUTPUT_TOKENS,
    )

    response = GeminiService._generate_with_retry(client, contents, config, chat_uuid)

    if not response or not getattr(response, "text", None):
      raise GeminiError("Gemini returned an empty response")

    try:
      planned = PlannedTurn(**json.loads(response.text))
    except Exception as error:
      raise GeminiError(f"Gemini returned an unusable plan: {error}")

    return GeminiService._to_turn_plan(planned)

  @staticmethod
  def _generate_with_retry(client, contents, config, chat_uuid=None):
    """
    Call Gemini, falling through the configured models until one answers.

    Planning a Visnex turn is cheap work, so a smaller model does it just as
    well. A busy model answers 503 and a retired one answers 404, and both
    clear instantly by asking a different model rather than waiting. Every
    model is tried in order before any backoff, and the whole list is retried
    once the round is exhausted.

    A failure that no other model would survive, such as a rejected schema, is
    raised immediately instead of being tried five more times.

    Args:
      client (genai.Client): The configured client.
      contents (list): The conversation to send.
      config (types.GenerateContentConfig): The request configuration.

    Returns:
      The Gemini response.
    """
    last_error = None
    started = time.monotonic()

    for attempt in range(1, GeminiConfig.MAX_RETRIES + 1):
      for model in GeminiConfig.MODELS:
        if chat_uuid:
          raise_if_cancelled(chat_uuid)

        if time.monotonic() - started > GeminiConfig.TOTAL_DEADLINE_SECONDS:
          raise GeminiError(
            f"Gemini did not answer within {GeminiConfig.TOTAL_DEADLINE_SECONDS:.0f}s"
          )

        try:
          response = client.models.generate_content(
            model=model,
            contents=contents,
            config=config,
          )
          if attempt > 1 or model != GeminiConfig.MODELS[0]:
            logger.info("Gemini answered on %s", model)
          return response
        except Exception as error:
          last_error = error
          message = str(error)

          if not any(marker in message for marker in SKIP_MODEL_MARKERS):
            raise GeminiError(f"Gemini request failed on {model}: {message}")

          logger.warning("Gemini model %s unavailable: %s", model, message[:140])

      if attempt < GeminiConfig.MAX_RETRIES:
        delay = GeminiConfig.RETRY_BACKOFF_SECONDS * attempt
        logger.warning(
          "All %s models busy, round %s/%s, waiting %ss",
          len(GeminiConfig.MODELS),
          attempt,
          GeminiConfig.MAX_RETRIES,
          delay,
        )
        time.sleep(delay)

    raise GeminiError(f"Every configured Gemini model failed: {last_error}")

  @staticmethod
  def fallback_plan(reason: str) -> TurnPlan:
    """
    Build the plan used when Gemini is unavailable or refuses the turn.

    Visnex stays usable without Gemini, so a failed call produces a normal
    assistant turn with no panels rather than an error page.

    Args:
      reason (str): The message shown to the user.

    Returns:
      TurnPlan: A plan carrying only the reply.
    """
    return TurnPlan(status=TurnStatus.NEEDS_MORE_DATA, reply=reason, panels=[])
