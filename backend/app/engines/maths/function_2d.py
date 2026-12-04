from typing import List, Optional, Tuple

import numpy as np
import sympy as sp

from app.core.config import EngineConfig
from app.core.exceptions import EngineError, ExpressionError
from app.core.expression import parse_expression


def sample_expression(
  raw: str, x_min: float, x_max: float, points: int
) -> Tuple[List[float], List[Optional[float]]]:
  """
  Evaluate a single expression across the requested horizontal range.

  Undefined and non finite results come back as None so the frontend can break
  the path instead of drawing a line straight through an asymptote.

  Args:
    raw (str): The expression text.
    x_min (float): Left edge of the range.
    x_max (float): Right edge of the range.
    points (int): How many samples to take.

  Returns:
    Tuple[List[float], List[Optional[float]]]: The x values and y values.
  """
  if x_min >= x_max:
    raise ExpressionError("x_min must be smaller than x_max")

  points = max(2, min(points, EngineConfig.MAX_SAMPLE_POINTS))
  expression = parse_expression(raw, variables=("x",))
  symbol = sp.Symbol("x", real=True)

  try:
    evaluator = sp.lambdify(symbol, expression, modules=["numpy"])
  except Exception as error:
    raise EngineError(f"Could not compile expression: {error}")

  xs = np.linspace(x_min, x_max, points)

  with np.errstate(all="ignore"):
    try:
      raw_values = evaluator(xs)
    except Exception as error:
      raise EngineError(f"Could not evaluate expression: {error}")

  values = np.broadcast_to(np.asarray(raw_values, dtype=np.complex128), xs.shape)
  real_values = np.where(np.abs(values.imag) < 1e-9, values.real, np.nan)
  finite = np.isfinite(real_values)

  ys = [float(value) if ok else None for value, ok in zip(real_values, finite)]

  return xs.tolist(), ys
