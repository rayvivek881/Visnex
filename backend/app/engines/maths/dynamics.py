import base64
from typing import List, Optional, Tuple

import numpy as np
import sympy as sp

from app.core.config import EngineConfig
from app.core.exceptions import EngineError, InvalidInputError
from app.core.expression import parse_expression

BAIL_RADIUS = 256.0
LOG_TWO = float(np.log(2.0))

MAP_KINDS = ("logistic", "sine", "tent", "cubic")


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


def _trim(value: float, digits: int = 5) -> float:
  """
  Round a float so the JSON payload does not carry seventeen digits of noise.

  A contour grid of ten thousand values ships three times smaller once the
  digits nobody can see are dropped.

  Args:
    value (float): The number to shorten.
    digits (int): Significant digits to keep.

  Returns:
    float: The rounded number.
  """
  if not np.isfinite(value) or value == 0:
    return 0.0 if value == 0 else value

  magnitude = int(np.floor(np.log10(abs(value))))
  return round(float(value), max(0, digits - 1 - magnitude))


def _encode(grid: np.ndarray) -> str:
  """
  Pack a byte raster into a base64 string the frontend can draw directly.

  Sending a raster as bytes rather than nested JSON numbers keeps a 400 by 400
  field around a quarter of a megabyte instead of several megabytes.

  Args:
    grid (np.ndarray): A two dimensional array of unsigned bytes.

  Returns:
    str: The base64 payload, row major from the top row down.
  """
  return base64.b64encode(np.ascontiguousarray(grid, dtype=np.uint8).tobytes()).decode()


def escape_fractal(
  kind: str,
  center_x: float,
  center_y: float,
  span: float,
  max_iterations: int,
  resolution: int,
  parameter_real: float,
  parameter_imaginary: float,
) -> dict:
  """
  Compute the smooth escape time of the Mandelbrot or a Julia set.

  Each pixel holds a normalised escape value, with zero reserved for points
  that never escaped within the iteration budget, so the frontend can colour
  the interior separately from the bands outside it.

  Args:
    kind (str): Either mandelbrot or julia.
    center_x (float): Real part of the viewport centre.
    center_y (float): Imaginary part of the viewport centre.
    span (float): Width and height of the square viewport.
    max_iterations (int): Iteration budget per pixel.
    resolution (int): Pixels along each side.
    parameter_real (float): Real part of c, for Julia sets only.
    parameter_imaginary (float): Imaginary part of c, for Julia sets only.

  Returns:
    dict: The viewport, the packed escape raster and the interior fraction.
  """
  if kind not in ("mandelbrot", "julia"):
    raise InvalidInputError("Fractal kind must be mandelbrot or julia")

  if span <= 0:
    raise InvalidInputError("The viewport span must be greater than zero")

  resolution = max(64, min(int(resolution), EngineConfig.MAX_RASTER_POINTS))
  max_iterations = max(32, min(int(max_iterations), EngineConfig.MAX_FRACTAL_ITERATIONS))

  half = span / 2.0
  x_min, x_max = center_x - half, center_x + half
  y_min, y_max = center_y - half, center_y + half

  xs = np.linspace(x_min, x_max, resolution)
  ys = np.linspace(y_max, y_min, resolution)
  plane = xs[None, :] + 1j * ys[:, None]

  if kind == "mandelbrot":
    constants = plane.ravel()
    values = np.zeros_like(constants)
  else:
    values = plane.ravel()
    constants = np.full(values.shape, complex(parameter_real, parameter_imaginary))

  smooth = np.zeros(values.size, dtype=np.float64)
  active = np.arange(values.size)

  for iteration in range(max_iterations):
    current = values[active] * values[active] + constants[active]
    values[active] = current

    magnitude = np.abs(current)
    escaped = magnitude > BAIL_RADIUS

    if escaped.any():
      leaving = active[escaped]
      with np.errstate(all="ignore"):
        smooth[leaving] = (
          iteration + 1.0 - np.log(np.log(magnitude[escaped])) / LOG_TWO
        )
      active = active[~escaped]

    if active.size == 0:
      break

  interior = smooth <= 0
  outside = ~interior

  raster = np.zeros(values.size, dtype=np.uint8)
  if outside.any():
    finite = np.nan_to_num(smooth[outside], nan=0.0, posinf=0.0, neginf=0.0)
    ceiling = float(finite.max()) if finite.size else 1.0
    if ceiling <= 0:
      ceiling = 1.0
    scaled = np.sqrt(np.clip(finite, 0.0, ceiling) / ceiling)
    raster[outside] = np.clip(1 + scaled * 254.0, 1, 255).astype(np.uint8)

  return {
    "kind": kind,
    "center_x": float(center_x),
    "center_y": float(center_y),
    "span": float(span),
    "x_min": float(x_min),
    "x_max": float(x_max),
    "y_min": float(y_min),
    "y_max": float(y_max),
    "resolution": resolution,
    "max_iterations": max_iterations,
    "parameter_real": float(parameter_real),
    "parameter_imaginary": float(parameter_imaginary),
    "interior_fraction": float(interior.mean()),
    "escape": _encode(raster.reshape(resolution, resolution)),
  }


def _iterate_map(kind: str, state: np.ndarray, parameter: np.ndarray) -> np.ndarray:
  """
  Advance a one dimensional map by a single step.

  Args:
    kind (str): The map name.
    state (np.ndarray): Current values.
    parameter (np.ndarray): The control parameter for each value.

  Returns:
    np.ndarray: The next values.
  """
  if kind == "logistic":
    return parameter * state * (1.0 - state)

  if kind == "sine":
    return parameter * np.sin(np.pi * state)

  if kind == "tent":
    return parameter * np.minimum(state, 1.0 - state)

  return parameter * state - state**3


def bifurcation_diagram(
  kind: str,
  parameter_min: float,
  parameter_max: float,
  columns: int,
  rows: int,
  transient: int,
  samples: int,
  highlight: Optional[float],
) -> dict:
  """
  Build the density raster of a one dimensional map's attractor.

  The orbit of every parameter column is discarded for a transient stretch so
  only the attractor remains, then binned into a density image. A single
  parameter is also returned as a raw orbit so the frontend can show the time
  series beside the diagram.

  Args:
    kind (str): The map name.
    parameter_min (float): Left edge of the parameter sweep.
    parameter_max (float): Right edge of the parameter sweep.
    columns (int): Parameter values sampled across the sweep.
    rows (int): Vertical bins in the density raster.
    transient (int): Iterations discarded before recording.
    samples (int): Iterations recorded per parameter.
    highlight (Optional[float]): A parameter whose orbit is returned in full.

  Returns:
    dict: The sweep, the packed density raster and the highlighted orbit.
  """
  if kind not in MAP_KINDS:
    raise InvalidInputError(f"Map must be one of {', '.join(MAP_KINDS)}")

  if parameter_max <= parameter_min:
    raise InvalidInputError("The parameter range must increase")

  columns = max(64, min(int(columns), EngineConfig.MAX_RASTER_POINTS))
  rows = max(64, min(int(rows), EngineConfig.MAX_RASTER_POINTS))
  transient = max(0, min(int(transient), 4000))
  samples = max(10, min(int(samples), 1000))

  parameters = np.linspace(parameter_min, parameter_max, columns)
  state = np.full(columns, 0.4 if kind != "cubic" else 0.5)

  for _ in range(transient):
    state = _iterate_map(kind, state, parameters)
    state = np.nan_to_num(state, nan=0.0, posinf=0.0, neginf=0.0)

  recorded = np.empty((samples, columns), dtype=np.float64)
  for index in range(samples):
    state = _iterate_map(kind, state, parameters)
    state = np.nan_to_num(state, nan=0.0, posinf=0.0, neginf=0.0)
    recorded[index] = state

  finite = recorded[np.isfinite(recorded)]
  if finite.size == 0:
    raise EngineError("The map did not produce a usable attractor")

  low = float(np.percentile(finite, 0.05))
  high = float(np.percentile(finite, 99.95))
  if high - low < 1e-9:
    low, high = low - 0.5, high + 0.5

  density = np.zeros((rows, columns), dtype=np.int32)
  bins = np.clip(
    ((recorded - low) / (high - low) * (rows - 1)).astype(np.int64), 0, rows - 1
  )
  column_index = np.broadcast_to(np.arange(columns), bins.shape)
  np.add.at(density, (rows - 1 - bins.ravel(), column_index.ravel()), 1)

  ceiling = float(density.max()) or 1.0
  raster = np.clip(np.sqrt(density / ceiling) * 255.0, 0, 255).astype(np.uint8)

  orbit: List[float] = []
  orbit_parameter = None

  if highlight is not None:
    orbit_parameter = float(min(max(highlight, parameter_min), parameter_max))
    point = np.array([0.4 if kind != "cubic" else 0.5])
    control = np.array([orbit_parameter])

    for _ in range(transient):
      point = np.nan_to_num(_iterate_map(kind, point, control))

    for _ in range(min(samples, 220)):
      point = np.nan_to_num(_iterate_map(kind, point, control))
      orbit.append(float(point[0]))

  return {
    "kind": kind,
    "parameter_min": float(parameter_min),
    "parameter_max": float(parameter_max),
    "value_min": low,
    "value_max": high,
    "columns": columns,
    "rows": rows,
    "transient": transient,
    "samples": samples,
    "density": _encode(raster),
    "highlight": orbit_parameter,
    "orbit": orbit,
  }


def _classify(jacobian: np.ndarray) -> str:
  """
  Name the behaviour of a fixed point from its Jacobian.

  Args:
    jacobian (np.ndarray): The two by two Jacobian at the fixed point.

  Returns:
    str: A short label describing the fixed point.
  """
  eigenvalues = np.linalg.eigvals(jacobian)
  real = eigenvalues.real
  imaginary = eigenvalues.imag

  if np.any(np.abs(imaginary) > 1e-9):
    if np.all(np.abs(real) < 1e-7):
      return "center"
    return "stable spiral" if np.all(real < 0) else "unstable spiral"

  if np.all(real < -1e-9):
    return "stable node"

  if np.all(real > 1e-9):
    return "unstable node"

  if np.any(real > 1e-9) and np.any(real < -1e-9):
    return "saddle"

  return "degenerate"


def phase_portrait(
  u_expression: str,
  v_expression: str,
  x_min: float,
  x_max: float,
  y_min: float,
  y_max: float,
  density: int,
  trajectories: int,
  duration: float,
) -> dict:
  """
  Sample a planar autonomous system with its nullclines and fixed points.

  Returns the direction field, two coarse scalar grids so the frontend can
  trace the u and v nullclines as zero contours, every fixed point found with
  its Jacobian classification, and a spread of integrated trajectories.

  Args:
    u_expression (str): The derivative of x, in x and y.
    v_expression (str): The derivative of y, in x and y.
    x_min (float): Left edge.
    x_max (float): Right edge.
    y_min (float): Bottom edge.
    y_max (float): Top edge.
    density (int): Arrows along each axis.
    trajectories (int): How many trajectories to integrate.
    duration (float): How far in time each trajectory runs.

  Returns:
    dict: The field, nullcline grids, fixed points and trajectories.
  """
  if x_max <= x_min or y_max <= y_min:
    raise InvalidInputError("The viewport must have a positive width and height")

  density = max(5, min(int(density), 28))
  trajectories = max(0, min(int(trajectories), 24))
  duration = max(0.5, min(float(duration), 40.0))

  u_symbolic, u_callable = _compile(u_expression, ("x", "y"))
  v_symbolic, v_callable = _compile(v_expression, ("x", "y"))

  xs = np.linspace(x_min, x_max, density)
  ys = np.linspace(y_min, y_max, density)
  grid_x, grid_y = np.meshgrid(xs, ys)

  with np.errstate(all="ignore"):
    u_values = np.asarray(u_callable(grid_x, grid_y), dtype=np.float64) * np.ones_like(grid_x)
    v_values = np.asarray(v_callable(grid_x, grid_y), dtype=np.float64) * np.ones_like(grid_x)

  u_values = np.nan_to_num(u_values, nan=0.0, posinf=0.0, neginf=0.0)
  v_values = np.nan_to_num(v_values, nan=0.0, posinf=0.0, neginf=0.0)
  magnitude = np.hypot(u_values, v_values)

  arrows = [
    {
      "x": _trim(grid_x[row, column]),
      "y": _trim(grid_y[row, column]),
      "u": _trim(u_values[row, column], 4),
      "v": _trim(v_values[row, column], 4),
      "magnitude": _trim(magnitude[row, column], 4),
    }
    for row in range(density)
    for column in range(density)
  ]

  contour_size = 56
  contour_x = np.linspace(x_min, x_max, contour_size)
  contour_y = np.linspace(y_min, y_max, contour_size)
  mesh_x, mesh_y = np.meshgrid(contour_x, contour_y)

  with np.errstate(all="ignore"):
    u_field = np.asarray(u_callable(mesh_x, mesh_y), dtype=np.float64) * np.ones_like(mesh_x)
    v_field = np.asarray(v_callable(mesh_x, mesh_y), dtype=np.float64) * np.ones_like(mesh_x)

  def rows_of(field: np.ndarray) -> List[List[Optional[float]]]:
    return [
      [_trim(value, 4) if np.isfinite(value) else None for value in row]
      for row in field
    ]

  symbols = (sp.Symbol("x", real=True), sp.Symbol("y", real=True))
  jacobian_symbolic = sp.Matrix([u_symbolic, v_symbolic]).jacobian(sp.Matrix(symbols))

  fixed_points = []
  try:
    solutions = sp.solve([u_symbolic, v_symbolic], symbols, dict=True)
  except Exception:
    solutions = []

  seen = set()
  for solution in solutions or []:
    if set(solution.keys()) != set(symbols):
      continue

    try:
      point_x = complex(sp.N(solution[symbols[0]]))
      point_y = complex(sp.N(solution[symbols[1]]))
    except Exception:
      continue

    if abs(point_x.imag) > 1e-9 or abs(point_y.imag) > 1e-9:
      continue

    real_x, real_y = float(point_x.real), float(point_y.real)
    if not (x_min <= real_x <= x_max and y_min <= real_y <= y_max):
      continue

    key = (round(real_x, 6), round(real_y, 6))
    if key in seen:
      continue
    seen.add(key)

    try:
      matrix = np.array(
        sp.N(jacobian_symbolic.subs({symbols[0]: real_x, symbols[1]: real_y})),
        dtype=np.float64,
      )
      label = _classify(matrix)
    except Exception:
      matrix = np.zeros((2, 2))
      label = "degenerate"

    fixed_points.append(
      {
        "x": real_x,
        "y": real_y,
        "kind": label,
        "jacobian": [[float(value) for value in row] for row in matrix],
      }
    )

  def derivative(state: np.ndarray) -> np.ndarray:
    with np.errstate(all="ignore"):
      dx = float(np.real(np.asarray(u_callable(state[0], state[1]), dtype=np.complex128)))
      dy = float(np.real(np.asarray(v_callable(state[0], state[1]), dtype=np.complex128)))
    if not np.isfinite(dx) or not np.isfinite(dy):
      return np.array([np.nan, np.nan])
    return np.array([dx, dy])

  scale = max(x_max - x_min, y_max - y_min)
  integration_steps = 480
  keep_every = 3
  step = duration / integration_steps
  paths = []

  for index in range(trajectories):
    angle = 2 * np.pi * index / max(1, trajectories)
    radius = 0.34 * scale * (0.45 + 0.55 * ((index % 3) + 1) / 3.0)
    state = np.array(
      [
        (x_min + x_max) / 2 + radius * np.cos(angle),
        (y_min + y_max) / 2 + radius * np.sin(angle),
      ]
    )

    points = [[_trim(state[0], 4), _trim(state[1], 4)]]
    for tick in range(integration_steps):
      k1 = derivative(state)
      if not np.all(np.isfinite(k1)):
        break
      k2 = derivative(state + 0.5 * step * k1)
      k3 = derivative(state + 0.5 * step * k2)
      k4 = derivative(state + step * k3)
      if not (np.all(np.isfinite(k2)) and np.all(np.isfinite(k3)) and np.all(np.isfinite(k4))):
        break

      state = state + (step / 6.0) * (k1 + 2 * k2 + 2 * k3 + k4)
      if not np.all(np.isfinite(state)) or np.max(np.abs(state)) > 1e4:
        break

      if tick % keep_every == 0:
        points.append([_trim(state[0], 4), _trim(state[1], 4)])

    if len(points) > 3:
      paths.append(points)

  return {
    "u_expression": sp.sstr(u_symbolic),
    "v_expression": sp.sstr(v_symbolic),
    "x_min": float(x_min),
    "x_max": float(x_max),
    "y_min": float(y_min),
    "y_max": float(y_max),
    "arrows": arrows,
    "max_magnitude": float(magnitude.max()) if magnitude.size else 0.0,
    "contour_x": [_trim(value) for value in contour_x],
    "contour_y": [_trim(value) for value in contour_y],
    "u_field": rows_of(u_field),
    "v_field": rows_of(v_field),
    "fixed_points": fixed_points,
    "trajectories": paths,
  }


def gradient_descent(
  expression: str,
  start_x: float,
  start_y: float,
  learning_rate: float,
  steps: int,
  momentum: float,
  x_min: Optional[float],
  x_max: Optional[float],
  y_min: Optional[float],
  y_max: Optional[float],
) -> dict:
  """
  Walk gradient descent over a two variable surface and return its trail.

  The gradient is taken symbolically so each step is exact rather than a finite
  difference, and the loss surface is returned as a grid the frontend draws as
  contours underneath the path.

  Args:
    expression (str): The objective in x and y.
    start_x (float): Starting x.
    start_y (float): Starting y.
    learning_rate (float): Step size.
    steps (int): How many updates to take.
    momentum (float): Heavy ball momentum, zero for plain descent.
    x_min (Optional[float]): Left edge, inferred when absent.
    x_max (Optional[float]): Right edge, inferred when absent.
    y_min (Optional[float]): Bottom edge, inferred when absent.
    y_max (Optional[float]): Top edge, inferred when absent.

  Returns:
    dict: The contour grid, the path, and the value at every step.
  """
  if learning_rate <= 0:
    raise InvalidInputError("The learning rate must be greater than zero")

  steps = max(1, min(int(steps), 400))
  momentum = float(min(max(momentum, 0.0), 0.99))

  symbolic, objective = _compile(expression, ("x", "y"))
  x_symbol, y_symbol = sp.Symbol("x", real=True), sp.Symbol("y", real=True)

  gradient_x = sp.lambdify((x_symbol, y_symbol), sp.diff(symbolic, x_symbol), "numpy")
  gradient_y = sp.lambdify((x_symbol, y_symbol), sp.diff(symbolic, y_symbol), "numpy")

  def value_at(px: float, py: float) -> float:
    with np.errstate(all="ignore"):
      result = complex(np.asarray(objective(px, py), dtype=np.complex128))
    return float(result.real) if abs(result.imag) < 1e-9 else float("nan")

  position = np.array([float(start_x), float(start_y)])
  velocity = np.zeros(2)
  path = []
  converged = False

  for index in range(steps + 1):
    with np.errstate(all="ignore"):
      slope = np.array(
        [
          float(np.real(np.asarray(gradient_x(position[0], position[1]), dtype=np.complex128))),
          float(np.real(np.asarray(gradient_y(position[0], position[1]), dtype=np.complex128))),
        ]
      )

    if not np.all(np.isfinite(slope)):
      break

    norm = float(np.hypot(slope[0], slope[1]))
    path.append(
      {
        "step": index,
        "x": _trim(position[0]),
        "y": _trim(position[1]),
        "value": _trim(value_at(position[0], position[1])),
        "gradient_x": _trim(slope[0]),
        "gradient_y": _trim(slope[1]),
        "gradient_norm": _trim(norm),
      }
    )

    if norm < 1e-9:
      converged = True
      break

    if index == steps:
      break

    velocity = momentum * velocity - learning_rate * slope
    position = position + velocity

    if not np.all(np.isfinite(position)) or np.max(np.abs(position)) > 1e6:
      break

  if not path:
    raise EngineError("The gradient could not be evaluated at the starting point")

  trail_x = np.array([point["x"] for point in path])
  trail_y = np.array([point["y"] for point in path])

  if x_min is None or x_max is None:
    pad = max(1.0, 0.4 * float(np.ptp(trail_x))) if trail_x.size > 1 else 2.0
    x_min = float(trail_x.min()) - pad
    x_max = float(trail_x.max()) + pad

  if y_min is None or y_max is None:
    pad = max(1.0, 0.4 * float(np.ptp(trail_y))) if trail_y.size > 1 else 2.0
    y_min = float(trail_y.min()) - pad
    y_max = float(trail_y.max()) + pad

  size = 80
  surface_x = np.linspace(x_min, x_max, size)
  surface_y = np.linspace(y_min, y_max, size)
  mesh_x, mesh_y = np.meshgrid(surface_x, surface_y)

  with np.errstate(all="ignore"):
    raw = np.asarray(objective(mesh_x, mesh_y), dtype=np.complex128) * np.ones_like(mesh_x)
    surface = np.where(np.abs(raw.imag) < 1e-9, raw.real, np.nan)

  finite = np.isfinite(surface)
  if not finite.any():
    raise EngineError("The objective is undefined across the whole viewport")

  return {
    "expression": sp.sstr(symbolic),
    "gradient_x": sp.sstr(sp.diff(symbolic, x_symbol)),
    "gradient_y": sp.sstr(sp.diff(symbolic, y_symbol)),
    "learning_rate": float(learning_rate),
    "momentum": momentum,
    "steps": len(path) - 1,
    "converged": converged,
    "x_min": float(x_min),
    "x_max": float(x_max),
    "y_min": float(y_min),
    "y_max": float(y_max),
    "surface_x": [_trim(value) for value in surface_x],
    "surface_y": [_trim(value) for value in surface_y],
    "surface": [
      [_trim(value, 4) if np.isfinite(value) else None for value in row]
      for row in surface
    ],
    "surface_min": float(surface[finite].min()),
    "surface_max": float(surface[finite].max()),
    "path": path,
    "final_value": path[-1]["value"],
  }
