from typing import List, Optional

import numpy as np
from scipy import stats

from app.core.config import EngineConfig
from app.core.exceptions import InvalidInputError

MODELS = ("additive", "multiplicative")


def _as_series(values: List[float]) -> np.ndarray:
  """
  Validate a numeric series and return it as a finite float array.

  Args:
    values (List[float]): The raw observations.

  Returns:
    np.ndarray: The cleaned series.
  """
  series = np.asarray(values, dtype=np.float64)

  if series.ndim != 1 or series.size < 4:
    raise InvalidInputError("At least four observations are required")

  if series.size > EngineConfig.MAX_SERIES_LENGTH:
    raise InvalidInputError(
      f"At most {EngineConfig.MAX_SERIES_LENGTH} observations are supported"
    )

  if not np.all(np.isfinite(series)):
    raise InvalidInputError("Every observation must be a finite number")

  return series


def _centered_average(series: np.ndarray, period: int) -> np.ndarray:
  """
  Smooth a series with a centred moving average of one season.

  An even period is averaged twice so the window stays centred on an
  observation rather than falling between two of them.

  Args:
    series (np.ndarray): The observations.
    period (int): The seasonal period.

  Returns:
    np.ndarray: The trend, with NaN where the window runs off the end.
  """
  if period % 2 == 1:
    weights = np.ones(period) / period
  else:
    weights = np.concatenate(([0.5], np.ones(period - 1), [0.5])) / period

  width = weights.size
  trend = np.full(series.size, np.nan)
  half = width // 2

  for index in range(half, series.size - half):
    window = series[index - half : index - half + width]
    if window.size == width:
      trend[index] = float(np.dot(window, weights))

  return trend


def decompose(values: List[float], period: int, model: str, labels: Optional[List[str]]) -> dict:
  """
  Split a series into trend, seasonal and residual components.

  Uses classical decomposition: a centred moving average gives the trend, the
  detrended series averaged by position in the cycle gives the seasonal
  figure, and whatever is left over is the residual.

  Args:
    values (List[float]): The observations in time order.
    period (int): Observations per season, such as 12 for monthly data.
    model (str): Either additive or multiplicative.
    labels (Optional[List[str]]): Optional label per observation.

  Returns:
    dict: The original series and its three components.
  """
  if model not in MODELS:
    raise InvalidInputError("Model must be additive or multiplicative")

  series = _as_series(values)
  period = int(period)

  if period < 2:
    raise InvalidInputError("The seasonal period must be at least two")

  if series.size < 2 * period:
    raise InvalidInputError(
      f"At least two full seasons are required, so {2 * period} observations"
    )

  if model == "multiplicative" and np.any(series <= 0):
    raise InvalidInputError("A multiplicative model needs every value above zero")

  trend = _centered_average(series, period)
  known = np.isfinite(trend)

  detrended = np.full(series.size, np.nan)
  if model == "additive":
    detrended[known] = series[known] - trend[known]
  else:
    detrended[known] = series[known] / trend[known]

  figure = np.zeros(period)
  for position in range(period):
    slice_values = detrended[position::period]
    usable = slice_values[np.isfinite(slice_values)]
    figure[position] = float(usable.mean()) if usable.size else (0.0 if model == "additive" else 1.0)

  if model == "additive":
    figure = figure - figure.mean()
  else:
    scale = figure.mean()
    figure = figure / scale if scale else figure

  seasonal = np.array([figure[index % period] for index in range(series.size)])

  residual = np.full(series.size, np.nan)
  if model == "additive":
    residual[known] = series[known] - trend[known] - seasonal[known]
  else:
    residual[known] = series[known] / (trend[known] * seasonal[known])

  usable_residual = residual[np.isfinite(residual)]
  baseline = series.var() if model == "additive" else np.log(series).var()
  spread = usable_residual.var() if usable_residual.size else 0.0
  strength = float(max(0.0, 1.0 - spread / baseline)) if baseline > 0 else 0.0

  def optional(array: np.ndarray) -> List[Optional[float]]:
    return [float(value) if np.isfinite(value) else None for value in array]

  return {
    "model": model,
    "period": period,
    "labels": labels if labels and len(labels) == series.size else None,
    "observed": series.tolist(),
    "trend": optional(trend),
    "seasonal": seasonal.tolist(),
    "residual": optional(residual),
    "seasonal_figure": figure.tolist(),
    "residual_std": float(usable_residual.std(ddof=1)) if usable_residual.size > 1 else 0.0,
    "fit_strength": strength,
  }


def autocorrelation(values: List[float], max_lag: Optional[int], confidence: float) -> dict:
  """
  Compute the autocorrelation and partial autocorrelation of a series.

  The partial values come from the Durbin-Levinson recursion over the sample
  autocorrelations, which is what an AR order check reads.

  Args:
    values (List[float]): The observations in time order.
    max_lag (Optional[int]): Highest lag to report.
    confidence (float): Confidence level for the significance band.

  Returns:
    dict: The two correlation sequences and the significance band.
  """
  series = _as_series(values)
  count = series.size

  if max_lag is None:
    max_lag = min(40, max(1, count // 3))

  max_lag = int(max(1, min(max_lag, count - 2)))

  if not 0.5 < confidence < 1:
    raise InvalidInputError("Confidence must sit between 0.5 and 1")

  centred = series - series.mean()
  denominator = float(np.dot(centred, centred))

  if denominator <= 0:
    raise InvalidInputError("The series is constant, so it has no autocorrelation")

  acf = [1.0]
  for lag in range(1, max_lag + 1):
    acf.append(float(np.dot(centred[lag:], centred[:-lag]) / denominator))

  pacf = [1.0]
  previous = np.zeros(0)

  for lag in range(1, max_lag + 1):
    if lag == 1:
      coefficient = acf[1]
      current = np.array([coefficient])
    else:
      numerator = acf[lag] - float(np.dot(previous, acf[lag - 1 : 0 : -1]))
      denominator_term = 1.0 - float(np.dot(previous, acf[1:lag]))
      coefficient = numerator / denominator_term if abs(denominator_term) > 1e-12 else 0.0
      current = np.append(previous - coefficient * previous[::-1], coefficient)

    pacf.append(float(coefficient))
    previous = current

  critical = float(stats.norm.ppf(0.5 + confidence / 2))
  band = critical / np.sqrt(count)

  significant = [
    lag
    for lag in range(1, max_lag + 1)
    if abs(acf[lag]) > band
  ]

  return {
    "count": int(count),
    "max_lag": max_lag,
    "confidence": float(confidence),
    "band": float(band),
    "acf": acf,
    "pacf": pacf,
    "significant_lags": significant,
    "mean": float(series.mean()),
    "std": float(series.std(ddof=1)),
  }
