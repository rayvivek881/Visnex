from typing import List

import numpy as np
from scipy import stats

from app.core.exceptions import InvalidInputError

CURVE_POINTS = 220


def ab_test(
  visitors_a: int,
  conversions_a: int,
  visitors_b: int,
  conversions_b: int,
  confidence: float,
  label_a: str,
  label_b: str,
) -> dict:
  """
  Compare two conversion rates with a two proportion z test.

  Returns the frequentist verdict alongside the Beta posterior of each arm, so
  a panel can show the test result and the two belief curves that produced it
  without the frontend doing any statistics of its own.

  Args:
    visitors_a (int): Trials in the control arm.
    conversions_a (int): Successes in the control arm.
    visitors_b (int): Trials in the variant arm.
    conversions_b (int): Successes in the variant arm.
    confidence (float): Confidence level for the interval.
    label_a (str): Name of the control arm.
    label_b (str): Name of the variant arm.

  Returns:
    dict: Both rates, the test statistic, the interval and the posteriors.
  """
  for visitors, conversions in ((visitors_a, conversions_a), (visitors_b, conversions_b)):
    if visitors <= 0:
      raise InvalidInputError("Each arm needs at least one visitor")
    if conversions < 0 or conversions > visitors:
      raise InvalidInputError("Conversions must sit between zero and the visitor count")

  if not 0.5 < confidence < 1:
    raise InvalidInputError("Confidence must sit between 0.5 and 1")

  rate_a = conversions_a / visitors_a
  rate_b = conversions_b / visitors_b
  difference = rate_b - rate_a

  pooled = (conversions_a + conversions_b) / (visitors_a + visitors_b)
  pooled_error = np.sqrt(pooled * (1 - pooled) * (1 / visitors_a + 1 / visitors_b))

  statistic = float(difference / pooled_error) if pooled_error > 0 else 0.0
  p_value = float(2 * stats.norm.sf(abs(statistic)))

  unpooled_error = np.sqrt(
    rate_a * (1 - rate_a) / visitors_a + rate_b * (1 - rate_b) / visitors_b
  )
  critical = float(stats.norm.ppf(0.5 + confidence / 2))
  margin = float(critical * unpooled_error)

  posterior_a = stats.beta(conversions_a + 1, visitors_a - conversions_a + 1)
  posterior_b = stats.beta(conversions_b + 1, visitors_b - conversions_b + 1)

  low = min(posterior_a.ppf(0.0005), posterior_b.ppf(0.0005))
  high = max(posterior_a.ppf(0.9995), posterior_b.ppf(0.9995))
  grid = np.linspace(max(0.0, low), min(1.0, high), CURVE_POINTS)

  draws = 40000
  generator = np.random.default_rng(20240517)
  probability_better = float(
    (posterior_b.rvs(draws, random_state=generator) > posterior_a.rvs(draws, random_state=generator)).mean()
  )

  def interval_of(posterior) -> List[float]:
    return [
      float(posterior.ppf(0.5 - confidence / 2)),
      float(posterior.ppf(0.5 + confidence / 2)),
    ]

  return {
    "label_a": label_a,
    "label_b": label_b,
    "visitors_a": int(visitors_a),
    "visitors_b": int(visitors_b),
    "conversions_a": int(conversions_a),
    "conversions_b": int(conversions_b),
    "rate_a": float(rate_a),
    "rate_b": float(rate_b),
    "difference": float(difference),
    "relative_lift": float(difference / rate_a) if rate_a > 0 else None,
    "pooled_rate": float(pooled),
    "standard_error": float(unpooled_error),
    "statistic": statistic,
    "p_value": p_value,
    "confidence": float(confidence),
    "interval": [float(difference - margin), float(difference + margin)],
    "significant": bool(p_value < 1 - confidence),
    "probability_b_better": probability_better,
    "grid": grid.tolist(),
    "density_a": posterior_a.pdf(grid).tolist(),
    "density_b": posterior_b.pdf(grid).tolist(),
    "interval_a": interval_of(posterior_a),
    "interval_b": interval_of(posterior_b),
  }
