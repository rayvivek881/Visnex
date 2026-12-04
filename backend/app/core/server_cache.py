from datetime import datetime, timedelta
from typing import Any, Dict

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


def clear_cache() -> None:
  """
  Drop every entry currently held in the in-memory cache.

  Returns:
    None
  """
  cache.clear()
