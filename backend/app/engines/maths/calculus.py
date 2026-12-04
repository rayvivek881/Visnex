from typing import List, Optional

import numpy as np
import sympy as sp

from app.core.config import EngineConfig
from app.core.exceptions import EngineError, InvalidInputError
from app.core.expression import parse_expression


def _compiled(raw: str, variable: str = "x"):
  """
  Parse an expression and compile it for numeric evaluation.

  Args:
    raw (str): The expression text.
    variable (str): The free variable name.

  Returns:
    tuple: The sympy expression, its symbol and the compiled callable.
  """
  expression = parse_expression(raw, variables=(variable,))
  symbol = sp.Symbol(variable, real=True)

  try:
    return expression, symbol, sp.lambdify(symbol, expression, modules=["numpy"])
  except Exception as error:
    raise EngineError(f"Could not compile expression: {error}")


def _values(callable_fn, xs: np.ndarray) -> List[Optional[float]]:
  """
  Evaluate a compiled function and mark anything unusable as None.

  Args:
    callable_fn: The compiled callable.
    xs (np.ndarray): Points to evaluate at.

  Returns:
    List[Optional[float]]: The values, with None where undefined.
  """
  with np.errstate(all="ignore"):
    try:
      raw = callable_fn(xs)
    except Exception as error:
      raise EngineError(f"Could not evaluate expression: {error}")

  array = np.broadcast_to(np.asarray(raw, dtype=np.complex128), xs.shape)
  real = np.where(np.abs(array.imag) < 1e-9, array.real, np.nan)

  return [float(v) if np.isfinite(v) else None for v in real]


def taylor_series(
  raw: str, centre: float, max_degree: int, x_min: float, x_max: float, points: int
) -> dict:
  """
  Expand a function as Taylor polynomials of rising degree.

  Every degree is returned so the renderer can step through them and show the
  approximation closing in on the real curve.

  Args:
    raw (str): The function in x.
    centre (float): The point to expand around.
    max_degree (int): The highest degree to produce.
    x_min (float): Left edge of the view.
    x_max (float): Right edge of the view.
    points (int): Samples across the view.

  Returns:
    dict: The function, each polynomial and its text form.
  """
  max_degree = max(1, min(max_degree, 12))
  points = max(2, min(points, EngineConfig.MAX_SAMPLE_POINTS))

  expression, symbol, f = _compiled(raw)
  xs = np.linspace(x_min, x_max, points)

  try:
    series = sp.series(expression, symbol, centre, max_degree + 1).removeO()
    polynomial = sp.Poly(sp.expand(series), symbol)
  except Exception as error:
    raise EngineError(f"Could not expand this function: {error}")

  approximations = []
  for degree in range(0, max_degree + 1):
    truncated = sum(
      coefficient * (symbol - centre) ** power
      for power, coefficient in enumerate(
        sp.Poly(sp.expand(sp.series(expression, symbol, centre, degree + 1).removeO()),
                symbol).all_coeffs()[::-1]
      )
      if power <= degree
    )
    truncated = sp.expand(truncated)

    try:
      compiled = sp.lambdify(symbol, truncated, modules=["numpy"])
      approximations.append(
        {
          "degree": degree,
          "expression": str(truncated),
          "y": _values(compiled, xs),
        }
      )
    except Exception:
      continue

  return {
    "x": xs.tolist(),
    "y": _values(f, xs),
    "centre": centre,
    "approximations": approximations,
    "full_expression": str(polynomial.as_expr()),
  }


def riemann_sums(
  raw: str, lower: float, upper: float, counts: List[int], rule: str
) -> dict:
  """
  Build Riemann rectangles for several partition sizes.

  The exact integral is taken symbolically, so the error shown is real rather
  than a comparison between two approximations.

  Args:
    raw (str): The function in x.
    lower (float): Left edge of the region.
    upper (float): Right edge of the region.
    counts (List[int]): Rectangle counts to produce.
    rule (str): left, right, midpoint or trapezoid.

  Returns:
    dict: The curve, each partition and the exact value.
  """
  if lower >= upper:
    raise InvalidInputError("The lower bound must be below the upper bound")

  rule = (rule or "midpoint").lower()
  if rule not in ("left", "right", "midpoint", "trapezoid"):
    raise InvalidInputError("Rule must be left, right, midpoint or trapezoid")

  expression, symbol, f = _compiled(raw)
  counts = [max(1, min(int(count), 400)) for count in (counts or [4, 8, 16, 32])]

  xs = np.linspace(lower, upper, 600)
  curve = _values(f, xs)

  try:
    exact = float(sp.integrate(expression, (symbol, lower, upper)))
  except Exception:
    finite = [(x, y) for x, y in zip(xs, curve) if y is not None]
    exact = float(np.trapz([y for _, y in finite], [x for x, _ in finite]))

  partitions = []
  for count in counts:
    edges = np.linspace(lower, upper, count + 1)
    width = (upper - lower) / count

    if rule == "left":
      samples = edges[:-1]
    elif rule == "right":
      samples = edges[1:]
    elif rule == "midpoint":
      samples = (edges[:-1] + edges[1:]) / 2
    else:
      samples = edges

    heights = _values(f, samples)

    if rule == "trapezoid":
      usable = [h if h is not None else 0.0 for h in heights]
      total = float(np.trapz(usable, edges))
    else:
      total = float(sum((h or 0.0) * width for h in heights))

    partitions.append(
      {
        "count": count,
        "width": width,
        "edges": edges.tolist(),
        "heights": heights,
        "total": total,
        "error": abs(total - exact),
      }
    )

  return {
    "x": xs.tolist(),
    "y": curve,
    "lower": lower,
    "upper": upper,
    "rule": rule,
    "exact": exact,
    "partitions": partitions,
  }


def newton_method(raw: str, guess: float, iterations: int, tolerance: float) -> dict:
  """
  Trace Newton's method from a starting guess.

  Args:
    raw (str): The function in x.
    guess (float): Where to start.
    iterations (int): The most steps to take.
    tolerance (float): When to call it converged.

  Returns:
    dict: Every step with its tangent, and whether it converged.
  """
  iterations = max(1, min(iterations, 60))
  expression, symbol, f = _compiled(raw)

  try:
    derivative = sp.diff(expression, symbol)
    df = sp.lambdify(symbol, derivative, modules=["numpy"])
  except Exception as error:
    raise EngineError(f"Could not differentiate this function: {error}")

  steps = []
  current = float(guess)
  converged = False

  for index in range(iterations):
    try:
      value = float(f(current))
      slope = float(df(current))
    except Exception:
      break

    if not np.isfinite(value) or not np.isfinite(slope) or abs(slope) < 1e-12:
      break

    nxt = current - value / slope
    steps.append(
      {
        "index": index,
        "x": current,
        "y": value,
        "slope": slope,
        "next_x": nxt,
      }
    )

    if abs(nxt - current) < tolerance or abs(value) < tolerance:
      converged = True
      current = nxt
      break

    current = nxt

  return {
    "steps": steps,
    "root": current if converged else None,
    "converged": converged,
    "derivative": str(sp.diff(expression, symbol)),
  }


def fourier_series(
  raw: str, period: float, harmonics: int, points: int
) -> dict:
  """
  Build Fourier partial sums for a function over one period.

  Coefficients are found numerically so the function does not have to be one
  sympy can integrate in closed form.

  Args:
    raw (str): The function in x.
    period (float): The period to expand over.
    harmonics (int): The most harmonics to include.
    points (int): Samples across the period.

  Returns:
    dict: The function, the coefficients and each partial sum.
  """
  harmonics = max(1, min(harmonics, 40))
  points = max(64, min(points, 4000))

  _, _, f = _compiled(raw)
  half = period / 2
  xs = np.linspace(-half, half, points)
  values = np.asarray(
    [v if v is not None else 0.0 for v in _values(f, xs)], dtype=float
  )

  a0 = float(np.trapz(values, xs) / period)
  terms = []
  partial = np.full_like(xs, a0)
  partial_sums = [{"harmonic": 0, "y": partial.tolist()}]

  for n in range(1, harmonics + 1):
    angle = 2 * np.pi * n * xs / period
    an = float(2 / period * np.trapz(values * np.cos(angle), xs))
    bn = float(2 / period * np.trapz(values * np.sin(angle), xs))
    terms.append({"n": n, "a": an, "b": bn})

    partial = partial + an * np.cos(angle) + bn * np.sin(angle)
    partial_sums.append({"harmonic": n, "y": partial.tolist()})

  return {
    "x": xs.tolist(),
    "y": values.tolist(),
    "period": period,
    "a0": a0,
    "terms": terms,
    "partial_sums": partial_sums,
  }
