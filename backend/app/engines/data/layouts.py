import math
from datetime import date, datetime, timedelta
from typing import Dict, List, Optional, Tuple

import numpy as np

from app.core.config import EngineConfig
from app.core.exceptions import InvalidInputError

SCHEMES = ("quantile", "equal", "jenks")
MAX_SERIES = 12
MAX_AXES = 12
TAU = 2 * math.pi


def _numbers(values: List[float], label: str) -> np.ndarray:
  """
  Validate a list of numbers and return it as a finite float array.

  Args:
    values (List[float]): The raw values.
    label (str): What the values describe, used in the error message.

  Returns:
    np.ndarray: The cleaned values.
  """
  array = np.asarray(values, dtype=np.float64)

  if array.ndim != 1 or array.size == 0:
    raise InvalidInputError(f"{label} must be a non empty list of numbers")

  if not np.all(np.isfinite(array)):
    raise InvalidInputError(f"Every value in {label} must be a finite number")

  return array


def waterfall(
  labels: List[str],
  values: List[float],
  totals: Optional[List[int]],
  start_label: Optional[str],
  start_value: float,
) -> dict:
  """
  Turn a list of contributions into the floating bars of a waterfall chart.

  Each bar is returned with the base it floats above and the top it reaches,
  so the frontend never has to carry a running total of its own. Positions
  marked as totals are drawn from the axis instead of from the running sum.

  Args:
    labels (List[str]): One label per step.
    values (List[float]): The change contributed by each step.
    totals (Optional[List[int]]): Indices that are subtotals, not changes.
    start_label (Optional[str]): Label of an opening bar, if there is one.
    start_value (float): Where the running total begins.

  Returns:
    dict: Every bar with its base, top and direction, and the final total.
  """
  amounts = _numbers(values, "values")

  if len(labels) != amounts.size:
    raise InvalidInputError("There must be one label for every value")

  if amounts.size > 40:
    raise InvalidInputError("At most 40 steps are supported")

  marked = set(int(index) for index in (totals or []))
  bars = []
  running = float(start_value)

  if start_label:
    bars.append(
      {
        "label": start_label,
        "value": running,
        "base": 0.0,
        "top": running,
        "kind": "total",
        "running": running,
      }
    )

  for index, (label, amount) in enumerate(zip(labels, amounts.tolist())):
    if index in marked:
      bars.append(
        {
          "label": label,
          "value": running,
          "base": 0.0,
          "top": running,
          "kind": "total",
          "running": running,
        }
      )
      continue

    base = running
    running += amount
    bars.append(
      {
        "label": label,
        "value": amount,
        "base": min(base, running),
        "top": max(base, running),
        "kind": "increase" if amount >= 0 else "decrease",
        "running": running,
      }
    )

  tops = [bar["top"] for bar in bars] + [0.0]
  bases = [bar["base"] for bar in bars] + [0.0]
  increases = sum(bar["value"] for bar in bars if bar["kind"] == "increase")
  decreases = sum(bar["value"] for bar in bars if bar["kind"] == "decrease")

  return {
    "bars": bars,
    "start_value": float(start_value),
    "total": running,
    "net_change": running - float(start_value),
    "total_increase": float(increases),
    "total_decrease": float(decreases),
    "min": float(min(bases)),
    "max": float(max(tops)),
  }


def chord_layout(
  names: List[str],
  matrix: List[List[float]],
  padding: float,
  sort_groups: bool,
) -> dict:
  """
  Lay out a chord diagram as arcs on a circle with ribbons between them.

  Each group gets an arc in proportion to everything leaving it, and that arc
  is divided into one sub arc per destination, which is where the ribbon for
  that pair starts. A pair with traffic in both directions gets one ribbon
  anchored in each group's sub arc.

  Args:
    names (List[str]): The group names.
    matrix (List[List[float]]): Flow from row group to column group.
    padding (float): Gap between arcs, as a fraction of the circle.
    sort_groups (bool): Order groups by total flow instead of input order.

  Returns:
    dict: The arcs, the sub arcs and the ribbons between them.
  """
  size = len(names)

  if size < 2:
    raise InvalidInputError("A chord diagram needs at least two groups")

  if size > 26:
    raise InvalidInputError("At most 26 groups are supported")

  try:
    grid = np.asarray(matrix, dtype=np.float64)
  except (TypeError, ValueError):
    raise InvalidInputError("The matrix must be square and match the group count")

  if grid.shape != (size, size):
    raise InvalidInputError("The matrix must be square and match the group count")

  if not np.all(np.isfinite(grid)) or np.any(grid < 0):
    raise InvalidInputError("Every flow must be a finite number of zero or more")

  total = float(grid.sum())
  if total <= 0:
    raise InvalidInputError("The matrix has no flow in it")

  padding = float(min(max(padding, 0.0), 0.08))
  order = list(range(size))

  if sort_groups:
    order.sort(key=lambda index: float(grid[index].sum() + grid[:, index].sum()), reverse=True)

  gap = padding * TAU
  usable = TAU - gap * size

  groups = []
  subgroups: Dict[Tuple[int, int], dict] = {}
  angle = 0.0

  for position, index in enumerate(order):
    outgoing = float(grid[index].sum())
    span = usable * (outgoing / total) if total else 0.0
    start = angle
    cursor = angle

    for target in order:
      flow = float(grid[index, target])
      width = usable * (flow / total) if total else 0.0
      subgroups[(index, target)] = {
        "source": index,
        "target": target,
        "start_angle": cursor,
        "end_angle": cursor + width,
        "value": flow,
      }
      cursor += width

    angle = start + span + gap
    groups.append(
      {
        "index": index,
        "name": names[index],
        "start_angle": start,
        "end_angle": start + span,
        "outgoing": outgoing,
        "incoming": float(grid[:, index].sum()),
        "self_flow": float(grid[index, index]),
      }
    )

  ribbons = []
  for index in order:
    for target in order:
      if target < index:
        continue

      forward = float(grid[index, target])
      backward = float(grid[target, index])

      if forward <= 0 and backward <= 0:
        continue

      ribbons.append(
        {
          "source": index,
          "target": target,
          "source_arc": subgroups[(index, target)],
          "target_arc": subgroups[(target, index)],
          "forward": forward,
          "backward": backward,
          "value": forward + backward,
        }
      )

  ribbons.sort(key=lambda ribbon: ribbon["value"], reverse=True)

  return {
    "names": names,
    "groups": groups,
    "ribbons": ribbons,
    "total": total,
    "padding": padding,
    "balanced": bool(np.allclose(grid.sum(axis=0), grid.sum(axis=1))),
  }


def parallel_coordinates(
  axes: List[str],
  rows: List[List[float]],
  labels: Optional[List[str]],
  color_by: Optional[str],
  invert: Optional[List[str]],
) -> dict:
  """
  Scale a table onto one vertical axis per column for a parallel plot.

  Every column is scaled to its own range so lines are comparable across axes,
  and the correlation between neighbouring axes is returned because that is
  what tells the reader whether the lines between them should cross.

  Args:
    axes (List[str]): The column names, left to right.
    rows (List[List[float]]): One list of values per record.
    labels (Optional[List[str]]): An optional name per record.
    color_by (Optional[str]): The axis whose value colours each line.
    invert (Optional[List[str]]): Axes to draw with their high end at the bottom.

  Returns:
    dict: Each axis with its range, each record with its scaled positions.
  """
  if not 2 <= len(axes) <= MAX_AXES:
    raise InvalidInputError(f"Between two and {MAX_AXES} axes are supported")

  try:
    table = np.asarray(rows, dtype=np.float64)
  except (TypeError, ValueError):
    raise InvalidInputError("Every row must hold one value per axis")

  if table.ndim != 2 or table.shape[1] != len(axes):
    raise InvalidInputError("Every row must hold one value per axis")

  if table.shape[0] < 1:
    raise InvalidInputError("At least one row is required")

  if table.shape[0] > EngineConfig.MAX_DATASET_ROWS:
    raise InvalidInputError(
      f"At most {EngineConfig.MAX_DATASET_ROWS} rows are supported"
    )

  if not np.all(np.isfinite(table)):
    raise InvalidInputError("Every value must be a finite number")

  flipped = set(invert or [])
  descriptions = []

  for index, name in enumerate(axes):
    column = table[:, index]
    low, high = float(column.min()), float(column.max())

    if high - low < 1e-12:
      low, high = low - 0.5, high + 0.5

    descriptions.append(
      {
        "name": name,
        "min": low,
        "max": high,
        "mean": float(column.mean()),
        "median": float(np.median(column)),
        "inverted": name in flipped,
      }
    )

  scaled = np.zeros_like(table)
  for index, description in enumerate(descriptions):
    span = description["max"] - description["min"]
    position = (table[:, index] - description["min"]) / span
    scaled[:, index] = 1.0 - position if description["inverted"] else position

  color_index = axes.index(color_by) if color_by in axes else None
  records = []

  for row in range(table.shape[0]):
    records.append(
      {
        "label": labels[row] if labels and row < len(labels) else None,
        "values": table[row].tolist(),
        "scaled": scaled[row].tolist(),
        "color_value": float(scaled[row, color_index]) if color_index is not None else None,
      }
    )

  neighbours = []
  for index in range(len(axes) - 1):
    left, right = table[:, index], table[:, index + 1]
    if left.std() < 1e-12 or right.std() < 1e-12:
      neighbours.append(0.0)
    else:
      neighbours.append(float(np.corrcoef(left, right)[0, 1]))

  return {
    "axes": descriptions,
    "records": records,
    "color_by": color_by if color_index is not None else None,
    "neighbour_correlation": neighbours,
    "row_count": int(table.shape[0]),
  }


def calendar_heatmap(
  dates: List[str],
  values: List[float],
  week_start: str,
  scheme: str,
  bins: int,
) -> dict:
  """
  Place dated values on a week by weekday grid, the way a contribution graph does.

  Each date becomes a column for its week and a row for its weekday, and the
  values are binned so the frontend only has to pick a colour per bin rather
  than interpolate a scale itself.

  Args:
    dates (List[str]): ISO dates, one per value.
    values (List[float]): The value recorded on each date.
    week_start (str): Either sunday or monday.
    scheme (str): How to cut the values into bins.
    bins (int): How many colour bins to produce.

  Returns:
    dict: The placed cells, the month boundaries and the bin breaks.
  """
  if week_start not in ("sunday", "monday"):
    raise InvalidInputError("The week must start on sunday or monday")

  amounts = _numbers(values, "values")

  if len(dates) != amounts.size:
    raise InvalidInputError("There must be one value for every date")

  if amounts.size > 1200:
    raise InvalidInputError("At most 1200 days are supported")

  parsed: List[date] = []
  for raw in dates:
    try:
      parsed.append(datetime.strptime(str(raw).strip()[:10], "%Y-%m-%d").date())
    except ValueError:
      raise InvalidInputError(f"Could not read {raw} as a date like 2026-03-14")

  pairs = sorted(zip(parsed, amounts.tolist()), key=lambda entry: entry[0])
  first, last = pairs[0][0], pairs[-1][0]

  offset = 6 if week_start == "monday" else 0
  anchor = first - timedelta(days=(first.weekday() + offset + 1) % 7)

  breaks = _breaks(amounts, scheme, bins)

  cells = []
  for day, amount in pairs:
    delta = (day - anchor).days
    cells.append(
      {
        "date": day.isoformat(),
        "value": float(amount),
        "week": delta // 7,
        "weekday": delta % 7,
        "bin": _bin_of(float(amount), breaks),
        "month": day.month,
        "day": day.day,
      }
    )

  weeks = max(cell["week"] for cell in cells) + 1
  months = []
  seen = set()

  for cell in cells:
    marker = cell["date"][:7]
    if marker in seen:
      continue
    seen.add(marker)
    months.append(
      {
        "label": datetime.strptime(cell["date"], "%Y-%m-%d").strftime("%b"),
        "year": int(cell["date"][:4]),
        "week": cell["week"],
      }
    )

  return {
    "cells": cells,
    "weeks": weeks,
    "week_start": week_start,
    "months": months,
    "breaks": breaks,
    "scheme": scheme,
    "start": first.isoformat(),
    "end": last.isoformat(),
    "total": float(amounts.sum()),
    "best_day": max(cells, key=lambda cell: cell["value"])["date"],
    "min": float(amounts.min()),
    "max": float(amounts.max()),
    "mean": float(amounts.mean()),
  }


def _bin_of(value: float, breaks: List[float]) -> int:
  """
  Find which class a value falls into.

  Args:
    value (float): The value to place.
    breaks (List[float]): The class edges, lowest first.

  Returns:
    int: The zero based class index.
  """
  for index in range(len(breaks) - 1):
    if value <= breaks[index + 1]:
      return index

  return max(0, len(breaks) - 2)


def _jenks(values: np.ndarray, classes: int) -> List[float]:
  """
  Cut values into natural breaks by minimising within class variance.

  Args:
    values (np.ndarray): The values to classify.
    classes (int): How many classes to produce.

  Returns:
    List[float]: The class edges, lowest first.
  """
  ordered = np.sort(values)
  count = ordered.size

  if classes >= count:
    return [float(ordered[0])] + [float(value) for value in ordered]

  prefix = np.concatenate(([0.0], np.cumsum(ordered)))
  squares = np.concatenate(([0.0], np.cumsum(ordered**2)))

  def deviation(start: int, stop: int) -> float:
    length = stop - start
    if length <= 0:
      return 0.0
    total = prefix[stop] - prefix[start]
    return float(squares[stop] - squares[start] - total * total / length)

  best = np.full((classes + 1, count + 1), np.inf)
  cut = np.zeros((classes + 1, count + 1), dtype=np.int64)
  best[0, 0] = 0.0

  for klass in range(1, classes + 1):
    for stop in range(klass, count + 1):
      for start in range(klass - 1, stop):
        candidate = best[klass - 1, start] + deviation(start, stop)
        if candidate < best[klass, stop]:
          best[klass, stop] = candidate
          cut[klass, stop] = start

  edges = [float(ordered[-1])]
  stop = count
  for klass in range(classes, 0, -1):
    start = int(cut[klass, stop])
    edges.append(float(ordered[start]) if start < count else float(ordered[-1]))
    stop = start

  return sorted(set(edges)) if len(set(edges)) > 1 else [float(ordered[0]), float(ordered[-1])]


def _breaks(values: np.ndarray, scheme: str, bins: int) -> List[float]:
  """
  Produce class edges for a colour scale.

  Args:
    values (np.ndarray): The values being coloured.
    scheme (str): quantile, equal or jenks.
    bins (int): How many classes to produce.

  Returns:
    List[float]: The class edges, lowest first.
  """
  if scheme not in SCHEMES:
    raise InvalidInputError(f"Scheme must be one of {', '.join(SCHEMES)}")

  bins = max(2, min(int(bins), 9))
  low, high = float(values.min()), float(values.max())

  if high - low < 1e-12:
    return [low, high + 1.0]

  if scheme == "equal":
    return np.linspace(low, high, bins + 1).tolist()

  if scheme == "quantile":
    edges = np.quantile(values, np.linspace(0, 1, bins + 1)).tolist()
    unique = sorted(set(round(edge, 12) for edge in edges))
    return unique if len(unique) > 1 else [low, high]

  if values.size > 400:
    sampled = np.sort(values)[:: max(1, values.size // 400)]
  else:
    sampled = values

  return _jenks(sampled, bins)


def choropleth(
  regions: List[str],
  values: List[float],
  scheme: str,
  bins: int,
  atlas: str,
) -> dict:
  """
  Classify a value per region for a map, with the breaks the legend needs.

  The geometry itself lives with the frontend, so this only decides which
  class each region lands in and what the legend should read.

  Args:
    regions (List[str]): Region keys matching the chosen atlas.
    values (List[float]): The value for each region.
    scheme (str): quantile, equal or jenks.
    bins (int): How many colour classes to produce.
    atlas (str): Which map the region keys belong to.

  Returns:
    dict: Each region with its class, plus the breaks and summary figures.
  """
  amounts = _numbers(values, "values")

  if len(regions) != amounts.size:
    raise InvalidInputError("There must be one value for every region")

  if amounts.size > 400:
    raise InvalidInputError("At most 400 regions are supported")

  breaks = _breaks(amounts, scheme, bins)

  entries = []
  for name, amount in zip(regions, amounts.tolist()):
    entries.append(
      {
        "region": str(name).strip(),
        "value": float(amount),
        "bin": _bin_of(float(amount), breaks),
      }
    )

  ranked = sorted(entries, key=lambda entry: entry["value"], reverse=True)
  counts = [0] * (len(breaks) - 1)
  for entry in entries:
    counts[entry["bin"]] += 1

  return {
    "atlas": atlas,
    "scheme": scheme,
    "regions": entries,
    "breaks": breaks,
    "bin_counts": counts,
    "min": float(amounts.min()),
    "max": float(amounts.max()),
    "mean": float(amounts.mean()),
    "median": float(np.median(amounts)),
    "total": float(amounts.sum()),
    "highest": ranked[:5],
    "lowest": ranked[-5:][::-1],
  }
