import os
from dotenv import load_dotenv

env_path = ".env"
load_dotenv(dotenv_path=env_path)


def _as_bool(value: str, default: bool = False) -> bool:
  """
  Convert an environment string into a boolean.

  Args:
    value (str): The raw environment value.
    default (bool): Fallback used when the value is empty.

  Returns:
    bool: The parsed boolean.
  """
  if value is None or value == "":
    return default
  return value.strip().lower() in ("1", "true", "yes", "on")


def _as_list(value: str) -> list:
  """
  Split a comma separated environment string into a list.

  Args:
    value (str): The raw environment value.

  Returns:
    list: The parsed items with surrounding whitespace removed.
  """
  if not value:
    return []
  return [item.strip() for item in value.split(",") if item.strip()]


class AppConfig:
  APP_ENV = os.environ.get("APP_ENV", "development")
  APP_NAME = os.environ.get("APP_NAME", "Visnex")
  DEBUG = _as_bool(os.environ.get("DEBUG"), True)
  API_PREFIX = os.environ.get("API_PREFIX", "/api/v1")
  CORS_ORIGINS = _as_list(os.environ.get("CORS_ORIGINS", "http://localhost:5173"))


class AuthConfig:
  SECRET_KEY = os.environ.get("AUTH_SECRET_KEY", "change-me-in-production")
  ALGORITHM = os.environ.get("AUTH_ALGORITHM", "HS256")
  ACCESS_TTL_MINUTES = int(os.environ.get("AUTH_ACCESS_TTL_MINUTES", 30))
  REFRESH_TTL_DAYS = int(os.environ.get("AUTH_REFRESH_TTL_DAYS", 30))
  PBKDF2_ITERATIONS = int(os.environ.get("AUTH_PBKDF2_ITERATIONS", 240000))
  MIN_PASSWORD_LENGTH = int(os.environ.get("AUTH_MIN_PASSWORD_LENGTH", 8))


class PgsqlConfig:
  DATABASE_URL = os.environ.get("DATABASE_URL", "")
  USERNAME = os.environ.get("PGSQL_USERNAME", "visnex")
  PASSWORD = os.environ.get("PGSQL_PASSWORD", "visnex")
  HOST = os.environ.get("PGSQL_HOST", "localhost")
  PORT = os.environ.get("PGSQL_PORT", "5432")
  DBNAME = os.environ.get("PGSQL_DBNAME", "visnex")
  SSLMODE = os.environ.get("PGSQL_SSLMODE", "")
  POOL_SIZE = int(os.environ.get("PGSQL_POOL_SIZE", 10))
  MAX_OVERFLOW = int(os.environ.get("PGSQL_MAX_OVERFLOW", 20))
  POOL_RECYCLE = int(os.environ.get("PGSQL_POOL_RECYCLE", 280))
  ECHO = _as_bool(os.environ.get("PGSQL_ECHO"), False)

  @classmethod
  def uri(cls) -> str:
    """
    Build the SQLAlchemy connection URI for whichever database is configured.

    A managed provider such as Supabase hands out a single connection string,
    so that is used whole when present and the separate fields are only a
    fallback for running locally. The driver prefix is normalised either way,
    because providers hand out plain postgres:// URLs that SQLAlchemy no
    longer accepts.

    Returns:
      str: A psycopg2 connection string for the Visnex database.
    """
    if cls.DATABASE_URL:
      url = cls.DATABASE_URL
      for prefix in ("postgresql+psycopg2://", "postgresql://", "postgres://"):
        if url.startswith(prefix):
          url = "postgresql+psycopg2://" + url[len(prefix):]
          break

      if cls.SSLMODE and "sslmode=" not in url:
        url += ("&" if "?" in url else "?") + f"sslmode={cls.SSLMODE}"

      return url

    uri = (
      f"postgresql+psycopg2://{cls.USERNAME}:{cls.PASSWORD}"
      f"@{cls.HOST}:{cls.PORT}/{cls.DBNAME}"
    )

    if cls.SSLMODE:
      uri += f"?sslmode={cls.SSLMODE}"

    return uri


class LLMConfig:
  PROVIDERS = _as_list(os.environ.get("LLM_PROVIDERS", "gemini,groq"))


class GroqConfig:
  API_KEY = os.environ.get("GROQ_API_KEY", "")
  BASE_URL = os.environ.get("GROQ_BASE_URL", "https://api.groq.com/openai/v1")
  MODELS = _as_list(
    os.environ.get("GROQ_MODELS", "openai/gpt-oss-120b,openai/gpt-oss-20b")
  )
  TIMEOUT_SECONDS = int(os.environ.get("GROQ_TIMEOUT_SECONDS", 30))
  MAX_OUTPUT_TOKENS = int(os.environ.get("GROQ_MAX_OUTPUT_TOKENS", 4096))
  TEMPERATURE = float(os.environ.get("GROQ_TEMPERATURE", 0.2))

  @classmethod
  def is_enabled(cls) -> bool:
    """
    Report whether Groq calls are configured for this environment.

    Returns:
      bool: True when an API key and at least one model are present.
    """
    return bool(cls.API_KEY) and bool(cls.MODELS)


class GeminiConfig:
  API_KEY = os.environ.get("GEMINI_API_KEY", "")
  MODELS = _as_list(
    os.environ.get(
      "GEMINI_MODELS",
      "gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3.5-flash,"
      "gemini-3.6-flash,gemini-flash-latest",
    )
  )
  TIMEOUT_SECONDS = int(os.environ.get("GEMINI_TIMEOUT_SECONDS", 30))
  MAX_OUTPUT_TOKENS = int(os.environ.get("GEMINI_MAX_OUTPUT_TOKENS", 8192))
  TEMPERATURE = float(os.environ.get("GEMINI_TEMPERATURE", 0.2))
  MAX_RETRIES = int(os.environ.get("GEMINI_MAX_RETRIES", 2))
  RETRY_BACKOFF_SECONDS = float(os.environ.get("GEMINI_RETRY_BACKOFF_SECONDS", 2))
  TOTAL_DEADLINE_SECONDS = float(os.environ.get("GEMINI_TOTAL_DEADLINE_SECONDS", 75))

  @classmethod
  def is_enabled(cls) -> bool:
    """
    Report whether Gemini calls are configured for this environment.

    Returns:
      bool: True when an API key and at least one model are present.
    """
    return bool(cls.API_KEY) and bool(cls.MODELS)


class ChatConfig:
  CONTEXT_MESSAGE_LIMIT = int(os.environ.get("CHAT_CONTEXT_MESSAGE_LIMIT", 15))
  CONTEXT_CHAR_LIMIT = int(os.environ.get("CHAT_CONTEXT_CHAR_LIMIT", 100000))
  TITLE_MAX_LENGTH = int(os.environ.get("CHAT_TITLE_MAX_LENGTH", 60))
  MAX_PANELS = int(os.environ.get("CHAT_MAX_PANELS", 5))


class EngineConfig:
  EXPRESSION_MAX_LENGTH = int(os.environ.get("EXPRESSION_MAX_LENGTH", 500))
  EXPRESSION_TIMEOUT_SECONDS = float(os.environ.get("EXPRESSION_TIMEOUT_SECONDS", 2))
  MAX_SAMPLE_POINTS = int(os.environ.get("MAX_SAMPLE_POINTS", 8000))
  DEFAULT_SAMPLE_POINTS = int(os.environ.get("DEFAULT_SAMPLE_POINTS", 1200))
  MAX_GRID_POINTS = int(os.environ.get("MAX_GRID_POINTS", 200))
  MAX_RASTER_POINTS = int(os.environ.get("MAX_RASTER_POINTS", 560))
  MAX_FRACTAL_ITERATIONS = int(os.environ.get("MAX_FRACTAL_ITERATIONS", 600))
  MAX_SERIES_LENGTH = int(os.environ.get("MAX_SERIES_LENGTH", 2000))
  MAX_DATASET_ROWS = int(os.environ.get("MAX_DATASET_ROWS", 4000))


class CacheConfig:
  DEFAULT_TTL_MINUTES = int(os.environ.get("CACHE_DEFAULT_TTL_MINUTES", 10))
  MAX_ENTRIES = int(os.environ.get("CACHE_MAX_ENTRIES", 400))
  ENABLED = os.environ.get("CACHE_ENABLED", "true").lower() == "true"
