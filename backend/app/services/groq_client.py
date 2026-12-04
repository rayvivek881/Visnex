import json

import requests

from app.core.config import GroqConfig
from app.core.exceptions import GeminiError
from app.utilities.constants import GEMINI_MODEL_ROLE, GEMINI_USER_ROLE

ASSISTANT_ROLE = "assistant"


class GroqClient:

  @staticmethod
  def generate_json(system_instruction: str, contents: list, model: str) -> str:
    """
    Ask a Groq model for the turn plan as JSON text.

    Groq speaks the OpenAI chat format, so the shared content list is mapped
    across: Gemini's "model" role becomes "assistant", and the instruction
    becomes a system message rather than a separate field.

    Args:
      system_instruction (str): The planner instruction.
      contents (list): The conversation in the shared Gemini shape.
      model (str): The Groq model to call.

    Returns:
      str: The raw JSON text the model produced.
    """
    messages = [{"role": "system", "content": system_instruction}]

    for entry in contents:
      role = ASSISTANT_ROLE if entry["role"] == GEMINI_MODEL_ROLE else GEMINI_USER_ROLE
      text = "".join(part.get("text", "") for part in entry.get("parts", []))
      messages.append({"role": role, "content": text})

    payload = {
      "model": model,
      "messages": messages,
      "response_format": {"type": "json_object"},
      "temperature": GroqConfig.TEMPERATURE,
      "max_tokens": GroqConfig.MAX_OUTPUT_TOKENS,
    }

    response = requests.post(
      f"{GroqConfig.BASE_URL}/chat/completions",
      headers={
        "Authorization": f"Bearer {GroqConfig.API_KEY}",
        "Content-Type": "application/json",
      },
      json=payload,
      timeout=GroqConfig.TIMEOUT_SECONDS,
    )

    if response.status_code != 200:
      raise GeminiError(f"{response.status_code} {response.text[:200]}")

    try:
      body = response.json()
      return body["choices"][0]["message"]["content"]
    except (ValueError, KeyError, IndexError) as error:
      raise GeminiError(f"Groq returned an unusable body: {error}")
