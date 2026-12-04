from typing import List

import numpy as np
from scipy.optimize import linprog

from app.core.exceptions import EngineError, InvalidInputError


def eigen_decomposition(matrix: List[List[float]]) -> dict:
  """
  Find how a 2x2 matrix stretches the plane.

  The unit circle and its image are returned alongside the eigenvectors, so
  the renderer can show the directions the matrix leaves unturned.

  Args:
    matrix (List[List[float]]): A two by two matrix.

  Returns:
    dict: Eigenvalues, eigenvectors and the transformed unit circle.
  """
  array = np.asarray(matrix, dtype=float)
  if array.shape != (2, 2):
    raise InvalidInputError("This screen takes a two by two matrix")

  values, vectors = np.linalg.eig(array)
  angles = np.linspace(0, 2 * np.pi, 180)
  circle = np.vstack([np.cos(angles), np.sin(angles)])
  image = array @ circle

  eigen = []
  for index in range(2):
    value = values[index]
    vector = vectors[:, index]
    real = abs(value.imag) < 1e-9

    eigen.append(
      {
        "value": float(value.real) if real else None,
        "imaginary": None if real else float(value.imag),
        "vector": [float(vector[0].real), float(vector[1].real)] if real else None,
      }
    )

  return {
    "matrix": array.tolist(),
    "determinant": float(np.linalg.det(array)),
    "trace": float(np.trace(array)),
    "eigen": eigen,
    "circle_x": circle[0].tolist(),
    "circle_y": circle[1].tolist(),
    "image_x": image[0].tolist(),
    "image_y": image[1].tolist(),
  }


def solve_linear_program(
  objective: List[float],
  constraints: List[dict],
  maximise: bool,
) -> dict:
  """
  Solve a two variable linear program and describe its feasible region.

  Every pair of constraint lines is intersected and the feasible corners are
  kept, so the renderer can draw the polygon the optimum sits on.

  Args:
    objective (List[float]): The two objective coefficients.
    constraints (List[dict]): Each with a, b, sign and rhs for a*x + b*y sign rhs.
    maximise (bool): Whether to maximise rather than minimise.

  Returns:
    dict: The feasible corners, the optimum and the objective value.
  """
  if len(objective) != 2:
    raise InvalidInputError("This screen takes an objective in two variables")
  if not constraints:
    raise InvalidInputError("At least one constraint is required")

  rows = []
  bounds = []
  for item in constraints:
    a = float(item.get("a", 0))
    b = float(item.get("b", 0))
    rhs = float(item.get("rhs", 0))
    sign = str(item.get("sign", "<=")).strip()

    if sign in ("<=", "<", "le"):
      rows.append([a, b])
      bounds.append(rhs)
    elif sign in (">=", ">", "ge"):
      rows.append([-a, -b])
      bounds.append(-rhs)
    else:
      raise InvalidInputError("Constraint signs must be <= or >=")

  def feasible(point) -> bool:
    for row, bound in zip(rows, bounds):
      if row[0] * point[0] + row[1] * point[1] > bound + 1e-7:
        return False
    return point[0] >= -1e-7 and point[1] >= -1e-7

  corners = []
  padded = rows + [[-1.0, 0.0], [0.0, -1.0]]
  padded_bounds = bounds + [0.0, 0.0]

  for i in range(len(padded)):
    for j in range(i + 1, len(padded)):
      a = np.array([padded[i], padded[j]], dtype=float)
      if abs(np.linalg.det(a)) < 1e-9:
        continue
      point = np.linalg.solve(a, np.array([padded_bounds[i], padded_bounds[j]], dtype=float))
      if feasible(point):
        corners.append([float(point[0]), float(point[1])])

  unique = []
  for point in corners:
    if not any(abs(point[0] - p[0]) < 1e-6 and abs(point[1] - p[1]) < 1e-6 for p in unique):
      unique.append(point)

  if unique:
    centre_x = sum(p[0] for p in unique) / len(unique)
    centre_y = sum(p[1] for p in unique) / len(unique)
    unique.sort(key=lambda p: np.arctan2(p[1] - centre_y, p[0] - centre_x))

  sign = -1.0 if maximise else 1.0
  try:
    result = linprog(
      c=[sign * objective[0], sign * objective[1]],
      A_ub=rows,
      b_ub=bounds,
      bounds=[(0, None), (0, None)],
      method="highs",
    )
  except Exception as error:
    raise EngineError(f"Could not solve this program: {error}")

  optimum = [float(result.x[0]), float(result.x[1])] if result.success else None
  value = (
    float(objective[0] * result.x[0] + objective[1] * result.x[1])
    if result.success
    else None
  )

  return {
    "corners": unique,
    "optimum": optimum,
    "objective_value": value,
    "feasible": bool(result.success),
    "maximise": maximise,
  }
