from typing import List, Optional, Tuple

import numpy as np
from scipy import stats

from app.core.config import EngineConfig
from app.core.exceptions import InvalidInputError

MR_D2 = 1.128
SIGMA_LIMIT = 3.0


def _series(values: List[float], label: str, minimum: int = 2) -> np.ndarray:
  """
  Validate a numeric list and return it as a finite float array.

  Args:
    values (List[float]): The raw values.
    label (str): What the values describe, used in the error message.
    minimum (int): The fewest values accepted.

  Returns:
    np.ndarray: The cleaned values.
  """
  array = np.asarray(values, dtype=np.float64)

  if array.ndim != 1 or array.size < minimum:
    raise InvalidInputError(f"{label} needs at least {minimum} values")

  if array.size > EngineConfig.MAX_SERIES_LENGTH:
    raise InvalidInputError(
      f"At most {EngineConfig.MAX_SERIES_LENGTH} values are supported"
    )

  if not np.all(np.isfinite(array)):
    raise InvalidInputError(f"Every value in {label} must be a finite number")

  return array


def kaplan_meier(
  times: List[float],
  events: List[int],
  groups: Optional[List[str]],
  confidence: float,
) -> dict:
  """
  Estimate survival over time, keeping censored observations in the risk set.

  Someone still alive when the study ends tells you they survived that long,
  which is why they count towards the risk set up to their last follow up and
  are then removed without causing a drop. The confidence band uses
  Greenwood's variance, and two or more groups are also compared with a log
  rank test.

  Args:
    times (List[float]): How long each subject was observed.
    events (List[int]): One where the event happened, zero where censored.
    groups (Optional[List[str]]): A label per subject, for comparing curves.
    confidence (float): Confidence level for the band.

  Returns:
    dict: One step curve per group, the medians, and the log rank result.
  """
  duration = _series(times, "times", 1)

  if np.any(duration < 0):
    raise InvalidInputError("Times cannot be negative")

  if len(events) != duration.size:
    raise InvalidInputError("There must be one event flag for every time")

  observed = np.asarray([1 if int(flag) else 0 for flag in events], dtype=np.int64)

  if not 0.5 < confidence < 1:
    raise InvalidInputError("Confidence must sit between 0.5 and 1")

  if groups and len(groups) != duration.size:
    raise InvalidInputError("There must be one group label for every time")

  labels = [str(name) for name in groups] if groups else ["all"] * duration.size
  names = sorted(set(labels))

  if len(names) > 6:
    raise InvalidInputError("At most six groups can be compared")

  critical = float(stats.norm.ppf(0.5 + confidence / 2))
  curves = []

  for name in names:
    mask = np.array([label == name for label in labels])
    group_times = duration[mask]
    group_events = observed[mask]

    points = [
      {
        "time": 0.0,
        "survival": 1.0,
        "at_risk": int(group_times.size),
        "events": 0,
        "censored": 0,
        "lower": 1.0,
        "upper": 1.0,
      }
    ]

    survival = 1.0
    variance_sum = 0.0
    median = None

    for moment in sorted(set(group_times[group_events == 1].tolist())):
      at_risk = int((group_times >= moment).sum())
      died = int(((group_times == moment) & (group_events == 1)).sum())
      censored = int(((group_times == moment) & (group_events == 0)).sum())

      if at_risk <= 0:
        continue

      survival *= 1 - died / at_risk

      if at_risk > died:
        variance_sum += died / (at_risk * (at_risk - died))

      spread = survival * np.sqrt(variance_sum) if survival > 0 else 0.0
      points.append(
        {
          "time": float(moment),
          "survival": float(survival),
          "at_risk": at_risk,
          "events": died,
          "censored": censored,
          "lower": float(max(0.0, survival - critical * spread)),
          "upper": float(min(1.0, survival + critical * spread)),
        }
      )

      if median is None and survival <= 0.5:
        median = float(moment)

    censored_marks = [
      {"time": float(moment), "survival": _survival_at(points, float(moment))}
      for moment in sorted(group_times[group_events == 0].tolist())
    ]

    curves.append(
      {
        "name": name,
        "points": points,
        "censored": censored_marks,
        "subjects": int(group_times.size),
        "events": int(group_events.sum()),
        "median": median,
        "final_survival": float(survival),
      }
    )

  statistic = None
  p_value = None

  if len(names) == 2:
    statistic, p_value = _log_rank(duration, observed, labels, names)

  return {
    "curves": curves,
    "confidence": float(confidence),
    "max_time": float(duration.max()),
    "subjects": int(duration.size),
    "events": int(observed.sum()),
    "censored": int((observed == 0).sum()),
    "log_rank_statistic": statistic,
    "log_rank_p_value": p_value,
  }


def _survival_at(points: List[dict], moment: float) -> float:
  """
  Read the survival estimate in force at a moment in time.

  Args:
    points (List[dict]): The step curve so far.
    moment (float): The time to read at.

  Returns:
    float: The survival estimate.
  """
  value = 1.0
  for point in points:
    if point["time"] <= moment:
      value = point["survival"]
  return value


def _log_rank(
  duration: np.ndarray, observed: np.ndarray, labels: List[str], names: List[str]
) -> Tuple[float, float]:
  """
  Compare two survival curves with the log rank test.

  Args:
    duration (np.ndarray): Observation times.
    observed (np.ndarray): Event flags.
    labels (List[str]): Group label per subject.
    names (List[str]): The two group names.

  Returns:
    Tuple[float, float]: The chi square statistic and its p value.
  """
  first = np.array([label == names[0] for label in labels])
  expected = 0.0
  actual = 0.0
  variance = 0.0

  for moment in sorted(set(duration[observed == 1].tolist())):
    at_risk = int((duration >= moment).sum())
    at_risk_first = int(((duration >= moment) & first).sum())
    died = int(((duration == moment) & (observed == 1)).sum())
    died_first = int(((duration == moment) & (observed == 1) & first).sum())

    if at_risk <= 1:
      continue

    actual += died_first
    expected += died * at_risk_first / at_risk
    variance += (
      died
      * (at_risk_first / at_risk)
      * (1 - at_risk_first / at_risk)
      * (at_risk - died)
      / (at_risk - 1)
    )

  if variance <= 0:
    return 0.0, 1.0

  statistic = (actual - expected) ** 2 / variance
  return float(statistic), float(stats.chi2.sf(statistic, 1))


def control_chart(
  values: List[float],
  labels: Optional[List[str]],
  target: Optional[float],
) -> dict:
  """
  Build an individuals control chart with its limits and rule violations.

  The limits come from the average moving range rather than the standard
  deviation, because a process that has already drifted would widen its own
  limits enough to hide the drift. Western Electric rules then flag the
  patterns that signal a real change rather than ordinary variation.

  Args:
    values (List[float]): The measurements in order.
    labels (Optional[List[str]]): An optional label per measurement.
    target (Optional[float]): A specification centre, if there is one.

  Returns:
    dict: The chart, its limits, the moving range and every violation.
  """
  series = _series(values, "values", 4)

  moving_range = np.abs(np.diff(series))
  average_range = float(moving_range.mean()) if moving_range.size else 0.0
  centre = float(series.mean())
  sigma = average_range / MR_D2 if average_range > 0 else float(series.std(ddof=1))

  if sigma <= 0:
    sigma = 1e-9

  upper = centre + SIGMA_LIMIT * sigma
  lower = centre - SIGMA_LIMIT * sigma

  zones = [(centre + level * sigma, centre - level * sigma) for level in (1, 2, 3)]
  scores = (series - centre) / sigma

  violations: List[dict] = []

  for index, score in enumerate(scores):
    if abs(score) > 3:
      violations.append({"index": index, "rule": 1, "note": "beyond three sigma"})

  for index in range(len(scores) - 2):
    window = scores[index : index + 3]
    for sign in (1, -1):
      if int(np.sum(sign * window > 2)) >= 2:
        violations.append(
          {"index": index + 2, "rule": 2, "note": "two of three beyond two sigma"}
        )
        break

  for index in range(len(scores) - 4):
    window = scores[index : index + 5]
    for sign in (1, -1):
      if int(np.sum(sign * window > 1)) >= 4:
        violations.append(
          {"index": index + 4, "rule": 3, "note": "four of five beyond one sigma"}
        )
        break

  for index in range(len(scores) - 7):
    window = scores[index : index + 8]
    if np.all(window > 0) or np.all(window < 0):
      violations.append(
        {"index": index + 7, "rule": 4, "note": "eight in a row on one side"}
      )

  seen = set()
  unique: List[dict] = []
  for entry in sorted(violations, key=lambda item: (item["index"], item["rule"])):
    key = (entry["index"], entry["rule"])
    if key in seen:
      continue
    seen.add(key)
    unique.append(entry)

  flagged = sorted({entry["index"] for entry in unique})

  return {
    "values": series.tolist(),
    "labels": labels if labels and len(labels) == series.size else None,
    "centre": centre,
    "upper": float(upper),
    "lower": float(lower),
    "sigma": float(sigma),
    "average_moving_range": average_range,
    "moving_range": moving_range.tolist(),
    "range_limit": float(3.267 * average_range),
    "zones": [[float(high), float(low)] for high, low in zones],
    "violations": unique,
    "flagged": flagged,
    "in_control": not unique,
    "target": float(target) if target is not None else None,
    "capability": float((upper - lower) / (6 * sigma)) if sigma > 0 else None,
  }


def regression_diagnostics(x: List[float], y: List[float]) -> dict:
  """
  Fit a straight line and return the four plots that test whether it holds.

  A fit is only trustworthy if the residuals are patternless, roughly normal,
  evenly spread, and not driven by one or two points, which is exactly what
  the residual, quantile, scale location and leverage plots each check.

  Args:
    x (List[float]): The predictor.
    y (List[float]): The response.

  Returns:
    dict: The fit, the residuals, and the four diagnostic series.
  """
  predictor = _series(x, "x", 3)
  response = _series(y, "y", 3)

  if predictor.size != response.size:
    raise InvalidInputError("x and y must have the same length")

  if float(predictor.std()) < 1e-12:
    raise InvalidInputError("Every x is the same, so no line can be fitted")

  count = predictor.size
  fit = stats.linregress(predictor, response)
  fitted = fit.slope * predictor + fit.intercept
  residuals = response - fitted

  degrees = count - 2
  residual_std = float(np.sqrt(np.sum(residuals**2) / degrees)) if degrees > 0 else 0.0

  mean_x = float(predictor.mean())
  spread_x = float(np.sum((predictor - mean_x) ** 2))
  leverage = 1 / count + (predictor - mean_x) ** 2 / spread_x

  denominator = residual_std * np.sqrt(np.maximum(1 - leverage, 1e-12))
  standardised = residuals / denominator if residual_std > 0 else np.zeros(count)
  cooks = standardised**2 * leverage / (2 * np.maximum(1 - leverage, 1e-12))

  order = np.argsort(standardised)
  quantiles = stats.norm.ppf((np.arange(1, count + 1) - 0.375) / (count + 0.25))

  influential = [
    index for index in range(count) if cooks[index] > 4 / count
  ]
  high_leverage = [
    index for index in range(count) if leverage[index] > 2 * 2 / count
  ]

  return {
    "x": predictor.tolist(),
    "y": response.tolist(),
    "fitted": fitted.tolist(),
    "residuals": residuals.tolist(),
    "standardised": standardised.tolist(),
    "leverage": leverage.tolist(),
    "cooks": cooks.tolist(),
    "root_standardised": np.sqrt(np.abs(standardised)).tolist(),
    "theoretical_quantiles": quantiles.tolist(),
    "sample_quantiles": standardised[order].tolist(),
    "quantile_order": order.tolist(),
    "slope": float(fit.slope),
    "intercept": float(fit.intercept),
    "r_squared": float(fit.rvalue**2),
    "p_value": float(fit.pvalue),
    "residual_std": residual_std,
    "shapiro_p": float(stats.shapiro(residuals).pvalue) if 3 <= count <= 5000 else None,
    "durbin_watson": float(np.sum(np.diff(residuals) ** 2) / np.sum(residuals**2))
    if np.sum(residuals**2) > 0
    else None,
    "influential": influential,
    "high_leverage": high_leverage,
    "cooks_threshold": 4 / count,
    "leverage_threshold": 4 / count,
  }
