import math
from typing import Any, Dict, List, Optional

import numpy as np

from app.core.config import EngineConfig
from app.core.exceptions import InvalidInputError

TAU = 2 * math.pi
MAX_BARS = 400
MAX_STAGES = 20
MAX_NODES = 400


def candlestick(
  labels: List[str],
  opens: List[float],
  highs: List[float],
  lows: List[float],
  closes: List[float],
  volumes: Optional[List[float]],
  averages: Optional[List[int]],
) -> dict:
  """
  Shape open, high, low and close bars with their moving averages.

  Each bar is returned already classified as a rise or a fall, and every
  requested simple moving average is computed here so the panel only has to
  draw what it is given.

  Args:
    labels (List[str]): One label per bar, usually a date.
    opens (List[float]): Opening prices.
    highs (List[float]): Session highs.
    lows (List[float]): Session lows.
    closes (List[float]): Closing prices.
    volumes (Optional[List[float]]): Traded volume per bar.
    averages (Optional[List[int]]): Moving average windows to compute.

  Returns:
    dict: The bars, the averages and the summary figures.
  """
  series = [np.asarray(values, dtype=np.float64) for values in (opens, highs, lows, closes)]
  count = series[0].size

  if any(values.size != count for values in series):
    raise InvalidInputError("Open, high, low and close must all be the same length")

  if count == 0:
    raise InvalidInputError("At least one bar is required")

  if count > MAX_BARS:
    raise InvalidInputError(f"At most {MAX_BARS} bars are supported")

  if any(not np.all(np.isfinite(values)) for values in series):
    raise InvalidInputError("Every price must be a finite number")

  open_, high, low, close = series

  if np.any(high < low):
    raise InvalidInputError("A high cannot be below its low")

  if np.any(high < np.maximum(open_, close)) or np.any(low > np.minimum(open_, close)):
    raise InvalidInputError("Open and close must sit between the low and the high")

  names = labels if labels and len(labels) == count else [str(i) for i in range(count)]
  traded = np.asarray(volumes, dtype=np.float64) if volumes else None

  if traded is not None and traded.size != count:
    raise InvalidInputError("There must be one volume for every bar")

  bars = []
  for index in range(count):
    change = float(close[index] - open_[index])
    bars.append(
      {
        "label": str(names[index]),
        "open": float(open_[index]),
        "high": float(high[index]),
        "low": float(low[index]),
        "close": float(close[index]),
        "volume": float(traded[index]) if traded is not None else None,
        "direction": "up" if change >= 0 else "down",
        "change": change,
        "change_percent": float(change / open_[index] * 100) if open_[index] else 0.0,
        "range": float(high[index] - low[index]),
      }
    )

  windows = sorted({int(w) for w in (averages or []) if 1 < int(w) <= count})
  moving = []

  for window in windows:
    values: List[Optional[float]] = [None] * (window - 1)
    cumulative = np.cumsum(np.insert(close, 0, 0.0))
    rolled = (cumulative[window:] - cumulative[:-window]) / window
    values.extend(float(value) for value in rolled)
    moving.append({"window": window, "values": values})

  returns = np.diff(close) / close[:-1] * 100 if count > 1 else np.zeros(0)

  return {
    "bars": bars,
    "averages": moving,
    "low": float(low.min()),
    "high": float(high.max()),
    "first_close": float(close[0]),
    "last_close": float(close[-1]),
    "total_change": float(close[-1] - close[0]),
    "total_change_percent": float((close[-1] - close[0]) / close[0] * 100)
    if close[0]
    else 0.0,
    "up_bars": sum(1 for bar in bars if bar["direction"] == "up"),
    "down_bars": sum(1 for bar in bars if bar["direction"] == "down"),
    "volatility": float(returns.std(ddof=1)) if returns.size > 1 else 0.0,
    "max_volume": float(traded.max()) if traded is not None else None,
  }


def funnel(labels: List[str], counts: List[float]) -> dict:
  """
  Turn stage counts into a funnel with its drop off at every step.

  Both conversions are reported: the share of the stage before, which is
  where a step is losing people, and the share of the very top, which is what
  the funnel as a whole is achieving.

  Args:
    labels (List[str]): The stage names, widest first.
    counts (List[float]): How many reached each stage.

  Returns:
    dict: Each stage with its two conversion rates and the worst step.
  """
  values = np.asarray(counts, dtype=np.float64)

  if values.ndim != 1 or values.size < 2:
    raise InvalidInputError("A funnel needs at least two stages")

  if values.size > MAX_STAGES:
    raise InvalidInputError(f"At most {MAX_STAGES} stages are supported")

  if len(labels) != values.size:
    raise InvalidInputError("There must be one label for every stage")

  if not np.all(np.isfinite(values)) or np.any(values < 0):
    raise InvalidInputError("Every stage count must be zero or more")

  if values[0] <= 0:
    raise InvalidInputError("The first stage must be above zero")

  if np.any(np.diff(values) > 0):
    raise InvalidInputError("A funnel cannot grow, so each stage must be at most the one before")

  top = float(values[0])
  stages = []

  for index, value in enumerate(values.tolist()):
    previous = float(values[index - 1]) if index else value
    dropped = previous - value

    stages.append(
      {
        "label": str(labels[index]),
        "count": value,
        "from_previous": value / previous if previous else 0.0,
        "from_top": value / top,
        "dropped": dropped,
        "drop_rate": dropped / previous if previous else 0.0,
        "width": value / top,
      }
    )

  worst = max(stages[1:], key=lambda stage: stage["drop_rate"]) if len(stages) > 1 else None

  return {
    "stages": stages,
    "top": top,
    "bottom": float(values[-1]),
    "overall_conversion": float(values[-1] / top),
    "total_dropped": float(top - values[-1]),
    "worst_step": worst["label"] if worst else None,
    "worst_drop_rate": worst["drop_rate"] if worst else 0.0,
  }


def sunburst(items: List[dict]) -> dict:
  """
  Lay a hierarchy out as nested rings, each slice sized by its share.

  A parent's angular span is split between its children in proportion to
  their totals, so a ring always fills exactly the arc of the slice above it.
  A node without a value inherits the sum of everything beneath it.

  Args:
    items (List[dict]): The roots, each with a label, a value or children.

  Returns:
    dict: Every slice with its ring, angles and share of the whole.
  """
  if not items:
    raise InvalidInputError("At least one item is required")

  nodes: List[dict] = []

  def total_of(node: Any, depth: int) -> float:
    if depth > 8:
      raise InvalidInputError("The hierarchy is nested too deeply to draw")

    if not isinstance(node, dict):
      raise InvalidInputError("Every item must be an object with a label")

    children = node.get("children") or []
    if children:
      return sum(total_of(child, depth + 1) for child in children)

    value = node.get("value", 0)
    try:
      number = float(value)
    except (TypeError, ValueError):
      raise InvalidInputError("Every leaf needs a numeric value")

    if not math.isfinite(number) or number < 0:
      raise InvalidInputError("Every value must be zero or more")

    return number

  grand = sum(total_of(item, 0) for item in items)

  if grand <= 0:
    raise InvalidInputError("The hierarchy has no value in it")

  def place(node: dict, depth: int, start: float, parent: Optional[int]) -> float:
    if len(nodes) >= MAX_NODES:
      raise InvalidInputError(f"At most {MAX_NODES} slices are supported")

    value = total_of(node, depth)
    span = TAU * value / grand
    index = len(nodes)

    nodes.append(
      {
        "node_id": index,
        "parent_id": parent,
        "label": str(node.get("label", "")),
        "value": value,
        "depth": depth,
        "start_angle": start,
        "end_angle": start + span,
        "share": value / grand,
        "leaf": not (node.get("children") or []),
      }
    )

    cursor = start
    for child in node.get("children") or []:
      cursor += place(child, depth + 1, cursor, index)

    return span

  cursor = 0.0
  for item in items:
    cursor += place(item, 0, cursor, None)

  return {
    "nodes": nodes,
    "total": grand,
    "depth": max(node["depth"] for node in nodes),
    "leaves": sum(1 for node in nodes if node["leaf"]),
    "rings": max(node["depth"] for node in nodes) + 1,
  }
