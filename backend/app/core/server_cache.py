import hashlib
import json
from datetime import datetime, timedelta
from typing import Any, Callable, Dict

from app.core.config import CacheConfig
from app.utilities.structures import CacheData

cache: Dict[str, CacheData] = {}


def get_cache(key: str, minutes: int = None) -> Any:
  """
  Retrieve cached data for the given key when it is still within its window.

  Args:
    key (str): The key to look the cached data up by.
    minutes (int): How long the entry stays valid for.

  Returns:
    Any: The cached data, or None when absent or expired.
  """
  minutes = CacheConfig.DEFAULT_TTL_MINUTES if minutes is None else minutes
  value = cache.get(key, None)
  last_time = datetime.utcnow() - timedelta(minutes=minutes)
  if value is None or last_time > value.timestamp:
    return None

  return value.data


def _evict() -> None:
  """
  Drop expired entries, then the oldest ones until the cache fits its budget.

  The cache lives in one process and holds whole rendered payloads, so it is
  capped by entry count rather than left to grow for as long as the container
  runs.

  Returns:
    None
  """
  cutoff = datetime.utcnow() - timedelta(minutes=CacheConfig.DEFAULT_TTL_MINUTES)
  for key in [key for key, value in cache.items() if value.timestamp < cutoff]:
    cache.pop(key, None)

  overflow = len(cache) - CacheConfig.MAX_ENTRIES
  if overflow <= 0:
    return

  oldest = sorted(cache.items(), key=lambda item: item[1].timestamp)[:overflow]
  for key, _ in oldest:
    cache.pop(key, None)


def cache_key(name: str, payload: Any) -> str:
  """
  Build a stable key from a route name and the request that reached it.

  Args:
    name (str): The route the payload belongs to.
    payload (Any): A Pydantic request model, or anything JSON serialisable.

  Returns:
    str: The key to cache the response under.
  """
  if hasattr(payload, "model_dump"):
    body = payload.model_dump(mode="json")
  else:
    body = payload

  encoded = json.dumps(body, sort_keys=True, separators=(",", ":"), default=str)
  return f"{name}:{hashlib.sha256(encoded.encode()).hexdigest()}"


def cached(name: str, payload: Any, compute: Callable[[Any], Any]) -> Any:
  """
  Return a previously computed response, or compute and remember this one.

  Every visualization route is a pure function of its request, so reopening a
  chat or re-rendering a panel can reuse the last answer instead of running
  the engine again.

  Args:
    name (str): The route name, which keeps keys from colliding across routes.
    payload (Any): The request model.
    compute (Callable[[Any], Any]): What to run when nothing is cached.

  Returns:
    Any: The cached or freshly computed response.
  """
  if not CacheConfig.ENABLED:
    return compute(payload)

  key = cache_key(name, payload)
  hit = get_cache(key)
  if hit is not None:
    return hit

  result = compute(payload)
  set_cache(key, result)
  return result


def set_cache(key: str, data: Any) -> None:
  """
  Store data in the in-memory cache against the given key.

  Args:
    key (str): The key to store the data under.
    data (Any): The data to cache.

  Returns:
    None
  """
  cache[key] = CacheData(data=data, timestamp=datetime.utcnow())
  if len(cache) > CacheConfig.MAX_ENTRIES:
    _evict()


def clear_cache() -> None:
  """
  Drop every entry currently held in the in-memory cache.

  Returns:
    None
  """
  cache.clear()
