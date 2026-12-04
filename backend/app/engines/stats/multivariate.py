from typing import List, Optional, Tuple

import numpy as np
from scipy import stats

from app.core.config import EngineConfig
from app.core.exceptions import InvalidInputError

GRID_SIZE = 64
SILHOUETTE_SAMPLE = 800
ELLIPSE_POINTS = 120
SIGMA_LEVELS = (1.0, 2.0, 3.0)


def _trim(value: float, digits: int = 5) -> float:
  """
  Round a float so a dense grid does not ship seventeen digits per cell.

  Args:
    value (float): The number to shorten.
    digits (int): Significant digits to keep.

  Returns:
    float: The rounded number.
  """
  if not np.isfinite(value) or value == 0:
    return 0.0

  magnitude = int(np.floor(np.log10(abs(value))))
  return round(float(value), max(0, digits - 1 - magnitude))


def _as_points(points: List[List[float]]) -> np.ndarray:
  """
  Validate a list of two dimensional points.

  Args:
    points (List[List[float]]): The raw coordinate pairs.

  Returns:
    np.ndarray: The points as an array of shape (n, 2).
  """
  try:
    array = np.asarray(points, dtype=np.float64)
  except (TypeError, ValueError):
    raise InvalidInputError("Every point needs exactly an x and a y value")

  if array.ndim != 2 or array.shape[1] != 2:
    raise InvalidInputError("Every point needs exactly an x and a y value")

  if array.shape[0] < 2:
    raise InvalidInputError("At least two points are required")

  if array.shape[0] > EngineConfig.MAX_DATASET_ROWS:
    raise InvalidInputError(
      f"At most {EngineConfig.MAX_DATASET_ROWS} points are supported"
    )

  if not np.all(np.isfinite(array)):
    raise InvalidInputError("Every coordinate must be a finite number")

  return array


def _seed_centroids(points: np.ndarray, clusters: int, generator) -> np.ndarray:
  """
  Choose starting centroids with the k-means++ rule.

  Spreading the seeds by squared distance avoids the poor local minima that
  uniform random seeding falls into, so the panel shows the algorithm working
  rather than failing.

  Args:
    points (np.ndarray): The dataset.
    clusters (int): How many centroids to pick.
    generator: A numpy random generator.

  Returns:
    np.ndarray: The seed centroids.
  """
  chosen = [points[generator.integers(points.shape[0])]]

  while len(chosen) < clusters:
    distances = np.min(
      np.linalg.norm(points[:, None, :] - np.array(chosen)[None, :, :], axis=2) ** 2,
      axis=1,
    )
    total = distances.sum()

    if total <= 0:
      chosen.append(points[generator.integers(points.shape[0])])
      continue

    chosen.append(points[generator.choice(points.shape[0], p=distances / total)])

  return np.array(chosen)


def _silhouette(
  points: np.ndarray, labels: np.ndarray, clusters: int, generator
) -> float:
  """
  Average silhouette width, measured over a sample when the dataset is large.

  The score needs every pairwise distance, so a full pass costs memory that
  grows with the square of the point count. Scoring a bounded sample keeps the
  figure within a few thousandths of the exact one while the cost stays flat.

  Args:
    points (np.ndarray): The dataset.
    labels (np.ndarray): Cluster index per point.
    clusters (int): How many clusters there are.
    generator: A numpy random generator, for a reproducible sample.

  Returns:
    float: The mean silhouette, between minus one and one.
  """
  if clusters < 2 or points.shape[0] <= clusters:
    return 0.0

  if points.shape[0] > SILHOUETTE_SAMPLE:
    chosen = generator.choice(points.shape[0], SILHOUETTE_SAMPLE, replace=False)
    points = points[chosen]
    labels = labels[chosen]

  distances = np.linalg.norm(points[:, None, :] - points[None, :, :], axis=2)
  scores = np.zeros(points.shape[0])

  for index in range(points.shape[0]):
    own = labels == labels[index]
    own_count = own.sum() - 1

    if own_count <= 0:
      continue

    cohesion = distances[index, own].sum() / own_count
    separations = [
      distances[index, labels == other].mean()
      for other in range(clusters)
      if other != labels[index] and np.any(labels == other)
    ]

    if not separations:
      continue

    separation = min(separations)
    widest = max(cohesion, separation)
    scores[index] = (separation - cohesion) / widest if widest > 0 else 0.0

  return float(scores.mean())


def kmeans(
  points: List[List[float]],
  clusters: int,
  iterations: int,
  seed: Optional[int],
) -> dict:
  """
  Run k-means and return every iteration so the panel can replay the fit.

  Args:
    points (List[List[float]]): The dataset.
    clusters (int): How many clusters to fit.
    iterations (int): Maximum passes before stopping.
    seed (Optional[int]): Seed for reproducible starts.

  Returns:
    dict: The dataset, the history of each pass and the final quality scores.
  """
  dataset = _as_points(points)
  clusters = int(clusters)

  if clusters < 1:
    raise InvalidInputError("At least one cluster is required")

  if clusters > dataset.shape[0]:
    raise InvalidInputError("There cannot be more clusters than points")

  iterations = max(1, min(int(iterations), 60))
  generator = np.random.default_rng(seed if seed is not None else 20240517)

  centroids = _seed_centroids(dataset, clusters, generator)
  history = []
  labels = np.zeros(dataset.shape[0], dtype=np.int64)
  converged = False

  for step in range(iterations):
    distances = np.linalg.norm(dataset[:, None, :] - centroids[None, :, :], axis=2)
    labels = np.argmin(distances, axis=1)
    inertia = float((np.min(distances, axis=1) ** 2).sum())

    history.append(
      {
        "step": step,
        "centroids": [[float(c[0]), float(c[1])] for c in centroids],
        "labels": labels.tolist(),
        "inertia": inertia,
      }
    )

    moved = np.array(centroids, dtype=np.float64)
    for index in range(clusters):
      members = dataset[labels == index]
      if members.shape[0]:
        moved[index] = members.mean(axis=0)

    shift = float(np.linalg.norm(moved - centroids, axis=1).max())
    centroids = moved

    if shift < 1e-10:
      converged = True
      break

  distances = np.linalg.norm(dataset[:, None, :] - centroids[None, :, :], axis=2)
  labels = np.argmin(distances, axis=1)
  inertia = float((np.min(distances, axis=1) ** 2).sum())

  history.append(
    {
      "step": len(history),
      "centroids": [[float(c[0]), float(c[1])] for c in centroids],
      "labels": labels.tolist(),
      "inertia": inertia,
    }
  )

  sizes = [int((labels == index).sum()) for index in range(clusters)]

  return {
    "points": dataset.tolist(),
    "clusters": clusters,
    "converged": converged,
    "passes": len(history),
    "history": history,
    "centroids": [[float(c[0]), float(c[1])] for c in centroids],
    "labels": labels.tolist(),
    "sizes": sizes,
    "inertia": inertia,
    "silhouette": _silhouette(dataset, labels, clusters, generator),
    "x_min": float(dataset[:, 0].min()),
    "x_max": float(dataset[:, 0].max()),
    "y_min": float(dataset[:, 1].min()),
    "y_max": float(dataset[:, 1].max()),
  }


def bivariate_normal(
  mean_x: float,
  mean_y: float,
  std_x: float,
  std_y: float,
  correlation: float,
  samples: int,
  conditional_x: Optional[float],
  seed: Optional[int],
) -> dict:
  """
  Describe a bivariate normal with its density, contours and marginals.

  Returns the joint density over a grid, the one, two and three sigma
  ellipses, both marginal curves, a scatter drawn from the distribution, and
  the conditional slice through a chosen x.

  Args:
    mean_x (float): Mean of x.
    mean_y (float): Mean of y.
    std_x (float): Standard deviation of x.
    std_y (float): Standard deviation of y.
    correlation (float): Correlation between x and y.
    samples (int): How many points to draw.
    conditional_x (Optional[float]): An x to condition on.
    seed (Optional[int]): Seed for reproducible draws.

  Returns:
    dict: The density grid, ellipses, marginals, samples and conditional slice.
  """
  if std_x <= 0 or std_y <= 0:
    raise InvalidInputError("Both standard deviations must be above zero")

  if not -1 < correlation < 1:
    raise InvalidInputError("Correlation must sit strictly between minus one and one")

  samples = max(0, min(int(samples), 3000))

  covariance = np.array(
    [
      [std_x**2, correlation * std_x * std_y],
      [correlation * std_x * std_y, std_y**2],
    ]
  )

  span = 3.6
  x_min, x_max = mean_x - span * std_x, mean_x + span * std_x
  y_min, y_max = mean_y - span * std_y, mean_y + span * std_y

  grid_x = np.linspace(x_min, x_max, GRID_SIZE)
  grid_y = np.linspace(y_min, y_max, GRID_SIZE)
  mesh_x, mesh_y = np.meshgrid(grid_x, grid_y)

  distribution = stats.multivariate_normal(mean=[mean_x, mean_y], cov=covariance)
  density = distribution.pdf(np.dstack((mesh_x, mesh_y)))

  values, vectors = np.linalg.eigh(covariance)
  order = np.argsort(values)[::-1]
  values, vectors = values[order], vectors[:, order]
  angle = float(np.degrees(np.arctan2(vectors[1, 0], vectors[0, 0])))

  theta = np.linspace(0, 2 * np.pi, ELLIPSE_POINTS)
  circle = np.vstack((np.cos(theta), np.sin(theta)))
  axes = vectors @ np.diag(np.sqrt(values))

  ellipses = []
  for level in SIGMA_LEVELS:
    ring = axes @ (level * circle)
    ellipses.append(
      {
        "sigma": float(level),
        "mass": float(1 - np.exp(-(level**2) / 2)),
        "points": [
          [_trim(mean_x + ring[0, index], 4), _trim(mean_y + ring[1, index], 4)]
          for index in range(ELLIPSE_POINTS)
        ],
      }
    )

  generator = np.random.default_rng(seed if seed is not None else 20240517)
  drawn = (
    [
      [_trim(point[0], 4), _trim(point[1], 4)]
      for point in generator.multivariate_normal([mean_x, mean_y], covariance, size=samples)
    ]
    if samples
    else []
  )

  marginal_x = stats.norm(mean_x, std_x).pdf(grid_x)
  marginal_y = stats.norm(mean_y, std_y).pdf(grid_y)

  conditional = None
  if conditional_x is not None:
    slice_mean = mean_y + correlation * (std_y / std_x) * (conditional_x - mean_x)
    slice_std = std_y * np.sqrt(1 - correlation**2)
    conditional = {
      "x": float(conditional_x),
      "mean": float(slice_mean),
      "std": float(slice_std),
      "density": stats.norm(slice_mean, slice_std).pdf(grid_y).tolist(),
    }

  return {
    "mean_x": float(mean_x),
    "mean_y": float(mean_y),
    "std_x": float(std_x),
    "std_y": float(std_y),
    "correlation": float(correlation),
    "covariance": [[float(value) for value in row] for row in covariance],
    "angle": angle,
    "major": float(np.sqrt(values[0])),
    "minor": float(np.sqrt(values[1])),
    "x_min": float(x_min),
    "x_max": float(x_max),
    "y_min": float(y_min),
    "y_max": float(y_max),
    "grid_x": [_trim(value) for value in grid_x],
    "grid_y": [_trim(value) for value in grid_y],
    "density": [[_trim(value, 4) for value in row] for row in density],
    "peak_density": float(density.max()),
    "ellipses": ellipses,
    "samples": drawn,
    "marginal_x": [_trim(value, 4) for value in marginal_x],
    "marginal_y": [_trim(value, 4) for value in marginal_y],
    "regression_slope": float(correlation * std_y / std_x),
    "conditional": conditional,
  }
