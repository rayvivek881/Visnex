from typing import Optional

import numpy as np
from scipy import stats

from app.core.config import EngineConfig
from app.core.exceptions import InvalidInputError

SUPPORTED_DISTRIBUTIONS = ("normal",)


def shaded_normal(
  mean: float,
  std_dev: float,
  lower: Optional[float],
  upper: Optional[float],
  points: int,
) -> dict:
  """
  Build the curve and the shaded tail probability for a normal distribution.

  Args:
    mean (float): Distribution mean.
    std_dev (float): Distribution standard deviation.
    lower (Optional[float]): Lower bound of the shaded region.
    upper (Optional[float]): Upper bound of the shaded region.
    points (int): How many samples to take across the curve.

  Returns:
    dict: The sampled curve, the bounds and the enclosed probability.
  """
  if std_dev <= 0:
    raise InvalidInputError("Standard deviation must be greater than zero")

  points = max(2, min(points, EngineConfig.MAX_SAMPLE_POINTS))
  span = 4.0 * std_dev
  x_min = mean - span
  x_max = mean + span

  if lower is not None:
    x_min = min(x_min, lower - std_dev)
  if upper is not None:
    x_max = max(x_max, upper + std_dev)

  xs = np.linspace(x_min, x_max, points)
  distribution = stats.norm(loc=mean, scale=std_dev)
  pdf = distribution.pdf(xs)

  lower_cdf = distribution.cdf(lower) if lower is not None else 0.0
  upper_cdf = distribution.cdf(upper) if upper is not None else 1.0
  probability = float(max(0.0, upper_cdf - lower_cdf))

  return {
    "x": xs.tolist(),
    "pdf": pdf.tolist(),
    "probability": probability,
    "lower": lower,
    "upper": upper,
    "lower_z": None if lower is None else float((lower - mean) / std_dev),
    "upper_z": None if upper is None else float((upper - mean) / std_dev),
  }
