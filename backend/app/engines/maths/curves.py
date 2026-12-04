from typing import List, Optional, Tuple

import numpy as np
import sympy as sp

from app.core.config import EngineConfig
from app.core.exceptions import EngineError, ExpressionError
from app.core.expression import parse_expression


def _compile(raw: str, variables: Tuple[str, ...]):
  """
  Parse and compile an expression into a numpy callable.

  Args:
    raw (str): The expression text.
    variables (Tuple[str, ...]): Symbol names the expression may use.

  Returns:
    tuple: The sympy expression and its compiled callable.
  """
  expression = parse_expression(raw, variables=variables)
  symbols = [sp.Symbol(name, real=True) for name in variables]

  try:
    return expression, sp.lambdify(symbols, expression, modules=["numpy"])
  except Exception as error:
    raise EngineError(f"Could not compile expression: {error}")


def _clean(values, shape) -> np.ndarray:
  """
  Reduce raw evaluation output to real finite numbers, with NaN elsewhere.

  Args:
    values: Whatever the compiled callable returned.
    shape: The shape the result should broadcast to.

  Returns:
    np.ndarray: Real values with NaN where the result is not usable.
  """
  array = np.broadcast_to(np.asarray(values, dtype=np.complex128), shape)
  return np.where(np.abs(array.imag) < 1e-9, array.real, np.nan)


def sample_parametric(
  x_expression: str,
  y_expression: str,
  t_min: float,
  t_max: float,
  points: int,
) -> dict:
  """
  Trace a parametric curve given x(t) and y(t).

  Args:
    x_expression (str): The expression for x in terms of t.
    y_expression (str): The expression for y in terms of t.
    t_min (float): Start of the parameter range.
    t_max (float): End of the parameter range.
    points (int): How many samples to take.

  Returns:
    dict: The traced points and the parameter values.
  """
  if t_min >= t_max:
    raise ExpressionError("t_min must be smaller than t_max")

  points = max(2, min(points, EngineConfig.MAX_SAMPLE_POINTS))
  _, fx = _compile(x_expression, ("t",))
  _, fy = _compile(y_expression, ("t",))

  ts = np.linspace(t_min, t_max, points)
  with np.errstate(all="ignore"):
    xs = _clean(fx(ts), ts.shape)
    ys = _clean(fy(ts), ts.shape)

  ok = np.isfinite(xs) & np.isfinite(ys)

  return {
    "t": ts.tolist(),
    "x": [float(value) if good else None for value, good in zip(xs, ok)],
    "y": [float(value) if good else None for value, good in zip(ys, ok)],
  }


def sample_polar(
  r_expression: str, theta_min: float, theta_max: float, points: int
) -> dict:
  """
  Trace a polar curve r(theta) as cartesian points.

  Args:
    r_expression (str): The expression for r in terms of theta.
    theta_min (float): Start angle.
    theta_max (float): End angle.
    points (int): How many samples to take.

  Returns:
    dict: The traced points plus the radius at each angle.
  """
  points = max(2, min(points, EngineConfig.MAX_SAMPLE_POINTS))
  _, fr = _compile(r_expression, ("theta",))

  thetas = np.linspace(theta_min, theta_max, points)
  with np.errstate(all="ignore"):
    radii = _clean(fr(thetas), thetas.shape)

  ok = np.isfinite(radii)
  xs = radii * np.cos(thetas)
  ys = radii * np.sin(thetas)

  return {
    "t": thetas.tolist(),
    "r": [float(value) if good else None for value, good in zip(radii, ok)],
    "x": [float(value) if good else None for value, good in zip(xs, ok)],
    "y": [float(value) if good else None for value, good in zip(ys, ok)],
  }


def sample_grid(
  raw: str,
  x_min: float,
  x_max: float,
  y_min: float,
  y_max: float,
  resolution: int,
) -> dict:
  """
  Evaluate a two variable expression across a grid.

  This backs the implicit curve, inequality region, conic and heatmap screens,
  which all read the same scalar field and only differ in how they draw it.

  Args:
    raw (str): The expression in x and y.
    x_min (float): Left edge.
    x_max (float): Right edge.
    y_min (float): Bottom edge.
    y_max (float): Top edge.
    resolution (int): Samples along each axis.

  Returns:
    dict: The axis values, the field and its range.
  """
  resolution = max(2, min(resolution, EngineConfig.MAX_GRID_POINTS))
  _, f = _compile(raw, ("x", "y"))

  xs = np.linspace(x_min, x_max, resolution)
  ys = np.linspace(y_min, y_max, resolution)
  grid_x, grid_y = np.meshgrid(xs, ys)

  with np.errstate(all="ignore"):
    values = _clean(f(grid_x, grid_y), grid_x.shape)

  finite = np.isfinite(values)
  if not finite.any():
    raise EngineError("The expression is undefined across the whole grid")

  rows: List[List[Optional[float]]] = []
  for row_values, row_ok in zip(values, finite):
    rows.append([float(v) if ok else None for v, ok in zip(row_values, row_ok)])

  return {
    "x": xs.tolist(),
    "y": ys.tolist(),
    "values": rows,
    "min": float(values[finite].min()),
    "max": float(values[finite].max()),
  }


def sample_field(
  u_expression: str,
  v_expression: str,
  x_min: float,
  x_max: float,
  y_min: float,
  y_max: float,
  density: int,
) -> dict:
  """
  Sample a vector field on a coarse grid.

  Args:
    u_expression (str): The x component in terms of x and y.
    v_expression (str): The y component in terms of x and y.
    x_min (float): Left edge.
    x_max (float): Right edge.
    y_min (float): Bottom edge.
    y_max (float): Top edge.
    density (int): Arrows along each axis.

  Returns:
    dict: One arrow per grid point with its components and magnitude.
  """
  density = max(2, min(density, 40))
  _, fu = _compile(u_expression, ("x", "y"))
  _, fv = _compile(v_expression, ("x", "y"))

  xs = np.linspace(x_min, x_max, density)
  ys = np.linspace(y_min, y_max, density)
  grid_x, grid_y = np.meshgrid(xs, ys)

  with np.errstate(all="ignore"):
    us = _clean(fu(grid_x, grid_y), grid_x.shape)
    vs = _clean(fv(grid_x, grid_y), grid_x.shape)

  magnitudes = np.sqrt(us**2 + vs**2)
  ok = np.isfinite(us) & np.isfinite(vs)

  arrows = []
  for row in range(density):
    for column in range(density):
      if not ok[row][column]:
        continue
      arrows.append(
        {
          "x": float(grid_x[row][column]),
          "y": float(grid_y[row][column]),
          "u": float(us[row][column]),
          "v": float(vs[row][column]),
          "magnitude": float(magnitudes[row][column]),
        }
      )

  if not arrows:
    raise EngineError("The field is undefined across the whole grid")

  return {
    "arrows": arrows,
    "max_magnitude": max(arrow["magnitude"] for arrow in arrows),
  }


def area_and_tangent(
  raw: str,
  x_min: float,
  x_max: float,
  area_from: Optional[float],
  area_to: Optional[float],
  tangent_at: Optional[float],
  points: int,
) -> dict:
  """
  Sample a curve, the area under part of it, and a tangent line.

  The integral and the derivative are both taken symbolically, so the numbers
  shown are exact rather than estimated from the drawn samples.

  Args:
    raw (str): The expression in x.
    x_min (float): Left edge of the view.
    x_max (float): Right edge of the view.
    area_from (Optional[float]): Start of the shaded region.
    area_to (Optional[float]): End of the shaded region.
    tangent_at (Optional[float]): Where to take the tangent.
    points (int): How many samples to take.

  Returns:
    dict: The curve, the area and the tangent line.
  """
  points = max(2, min(points, EngineConfig.MAX_SAMPLE_POINTS))
  expression, f = _compile(raw, ("x",))
  symbol = sp.Symbol("x", real=True)

  xs = np.linspace(x_min, x_max, points)
  with np.errstate(all="ignore"):
    ys = _clean(f(xs), xs.shape)

  ok = np.isfinite(ys)
  area = None

  if area_from is not None and area_to is not None:
    try:
      area = float(sp.integrate(expression, (symbol, area_from, area_to)))
    except Exception:
      mask = (xs >= area_from) & (xs <= area_to) & ok
      area = float(np.trapz(ys[mask], xs[mask])) if mask.any() else None

  tangent = None
  if tangent_at is not None:
    try:
      slope = float(sp.diff(expression, symbol).subs(symbol, tangent_at))
      value = float(expression.subs(symbol, tangent_at))
      tangent = {
        "x": float(tangent_at),
        "y": value,
        "slope": slope,
        "intercept": value - slope * float(tangent_at),
      }
    except Exception:
      tangent = None

  return {
    "x": xs.tolist(),
    "y": [float(value) if good else None for value, good in zip(ys, ok)],
    "area": area,
    "area_from": area_from,
    "area_to": area_to,
    "tangent": tangent,
  }


def sample_sequence(raw: str, start: int, count: int) -> dict:
  """
  Evaluate a sequence term by term and accumulate its partial sums.

  Args:
    raw (str): The expression for the nth term, in terms of n.
    start (int): The first index.
    count (int): How many terms to produce.

  Returns:
    dict: The indices, terms and running sums.
  """
  count = max(1, min(count, 400))
  expression, f = _compile(raw, ("n",))

  indices = np.arange(start, start + count)
  with np.errstate(all="ignore"):
    terms = _clean(f(indices.astype(float)), indices.shape)

  ok = np.isfinite(terms)
  running = 0.0
  sums = []
  for value, good in zip(terms, ok):
    if good:
      running += float(value)
    sums.append(running)

  return {
    "n": indices.tolist(),
    "terms": [float(value) if good else None for value, good in zip(terms, ok)],
    "partial_sums": sums,
  }


def slope_field(
  raw: str,
  x_min: float,
  x_max: float,
  y_min: float,
  y_max: float,
  density: int,
  starts: List[List[float]],
) -> dict:
  """
  Sample a direction field for dy/dx and trace solutions through it.

  Each solution is integrated with fourth order Runge Kutta in both
  directions from its starting point, so the curve runs across the whole view
  rather than stopping where it began.

  Args:
    raw (str): The expression for dy/dx in x and y.
    x_min (float): Left edge.
    x_max (float): Right edge.
    y_min (float): Bottom edge.
    y_max (float): Top edge.
    density (int): Slope marks along each axis.
    starts (List[List[float]]): Points a solution should pass through.

  Returns:
    dict: The slope marks and one traced curve per starting point.
  """
  density = max(2, min(density, 32))
  _, f = _compile(raw, ("x", "y"))

  xs = np.linspace(x_min, x_max, density)
  ys = np.linspace(y_min, y_max, density)
  grid_x, grid_y = np.meshgrid(xs, ys)

  with np.errstate(all="ignore"):
    slopes = _clean(f(grid_x, grid_y), grid_x.shape)

  marks = []
  for row in range(density):
    for column in range(density):
      slope = slopes[row][column]
      if not np.isfinite(slope):
        continue
      marks.append(
        {
          "x": float(grid_x[row][column]),
          "y": float(grid_y[row][column]),
          "slope": float(slope),
        }
      )

  if not marks:
    raise EngineError("The slope is undefined across the whole view")

  def integrate(x0: float, y0: float, step: float, limit: int):
    """
    Walk a solution curve from one point using Runge Kutta.

    Args:
      x0 (float): Starting x.
      y0 (float): Starting y.
      step (float): Step size, negative to walk backwards.
      limit (int): The most steps to take.

    Returns:
      list: Points along the curve.
    """
    points = [[x0, y0]]
    x, y = x0, y0

    for _ in range(limit):
      try:
        k1 = float(f(x, y))
        k2 = float(f(x + step / 2, y + step * k1 / 2))
        k3 = float(f(x + step / 2, y + step * k2 / 2))
        k4 = float(f(x + step, y + step * k3))
      except Exception:
        break

      if not all(np.isfinite(k) for k in (k1, k2, k3, k4)):
        break

      y = y + (step / 6) * (k1 + 2 * k2 + 2 * k3 + k4)
      x = x + step

      if not np.isfinite(y) or x < x_min or x > x_max:
        break
      if y < y_min - abs(y_max - y_min) or y > y_max + abs(y_max - y_min):
        break

      points.append([float(x), float(y)])

    return points

  span = x_max - x_min
  step = span / 400
  curves = []

  for start in starts or []:
    if len(start) != 2:
      continue
    forward = integrate(float(start[0]), float(start[1]), step, 400)
    backward = integrate(float(start[0]), float(start[1]), -step, 400)
    backward.reverse()
    curves.append({"start": [float(start[0]), float(start[1])], "points": backward[:-1] + forward})

  return {"marks": marks, "curves": curves}
