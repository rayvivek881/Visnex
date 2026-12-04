from typing import List

import numpy as np
import sympy as sp

from app.core.config import EngineConfig
from app.core.exceptions import EngineError, ExpressionError
from app.core.expression import parse_expression


def sample_surface(
  raw: str,
  x_min: float,
  x_max: float,
  y_min: float,
  y_max: float,
  resolution: int,
) -> dict:
  """
  Evaluate a two variable expression across a rectangular grid.

  The grid is returned row by row with None where the surface is undefined, so
  the renderer can leave holes rather than stitching across a discontinuity.

  Args:
    raw (str): The expression in x and y.
    x_min (float): Left edge of the grid.
    x_max (float): Right edge of the grid.
    y_min (float): Near edge of the grid.
    y_max (float): Far edge of the grid.
    resolution (int): How many samples along each axis.

  Returns:
    dict: The axis values, the height grid and its range.
  """
  if x_min >= x_max or y_min >= y_max:
    raise ExpressionError("Each axis needs a minimum below its maximum")

  resolution = max(2, min(resolution, EngineConfig.MAX_GRID_POINTS))
  expression = parse_expression(raw, variables=("x", "y"))

  x_symbol = sp.Symbol("x", real=True)
  y_symbol = sp.Symbol("y", real=True)

  try:
    evaluator = sp.lambdify((x_symbol, y_symbol), expression, modules=["numpy"])
  except Exception as error:
    raise EngineError(f"Could not compile expression: {error}")

  xs = np.linspace(x_min, x_max, resolution)
  ys = np.linspace(y_min, y_max, resolution)
  grid_x, grid_y = np.meshgrid(xs, ys)

  with np.errstate(all="ignore"):
    try:
      raw_values = evaluator(grid_x, grid_y)
    except Exception as error:
      raise EngineError(f"Could not evaluate expression: {error}")

  values = np.broadcast_to(np.asarray(raw_values, dtype=np.complex128), grid_x.shape)
  real = np.where(np.abs(values.imag) < 1e-9, values.real, np.nan)
  finite = np.isfinite(real)

  if not finite.any():
    raise EngineError("The surface is undefined across the whole grid")

  z_min = float(real[finite].min())
  z_max = float(real[finite].max())

  rows: List[List[float]] = []
  for row_values, row_finite in zip(real, finite):
    rows.append(
      [float(value) if ok else None for value, ok in zip(row_values, row_finite)]
    )

  return {
    "x": xs.tolist(),
    "y": ys.tolist(),
    "z": rows,
    "z_min": z_min,
    "z_max": z_max,
  }
