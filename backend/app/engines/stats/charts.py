from typing import List, Optional

import numpy as np
from scipy import stats

from app.core.exceptions import InvalidInputError

CONTINUOUS = {"normal", "uniform", "exponential", "t", "chi2", "beta", "gamma"}
DISCRETE = {"binomial", "poisson", "geometric", "bernoulli"}


def _frozen(name: str, parameters: dict):
  """
  Build a scipy distribution from a name and its parameters.

  Args:
    name (str): The distribution name.
    parameters (dict): Whatever that distribution needs.

  Returns:
    The frozen scipy distribution.
  """
  get = parameters.get

  if name == "normal":
    scale = float(get("std_dev", get("sigma", 1)))
    if scale <= 0:
      raise InvalidInputError("Standard deviation must be greater than zero")
    return stats.norm(loc=float(get("mean", get("mu", 0))), scale=scale)

  if name == "uniform":
    low = float(get("low", get("a", 0)))
    high = float(get("high", get("b", 1)))
    if high <= low:
      raise InvalidInputError("The upper bound must be above the lower bound")
    return stats.uniform(loc=low, scale=high - low)

  if name == "exponential":
    rate = float(get("rate", get("lambda", 1)))
    if rate <= 0:
      raise InvalidInputError("Rate must be greater than zero")
    return stats.expon(scale=1 / rate)

  if name == "t":
    return stats.t(df=float(get("df", 10)))

  if name == "chi2":
    return stats.chi2(df=float(get("df", 3)))

  if name == "beta":
    return stats.beta(a=float(get("alpha", 2)), b=float(get("beta", 2)))

  if name == "gamma":
    return stats.gamma(a=float(get("shape", 2)), scale=1 / float(get("rate", 1)))

  if name == "binomial":
    return stats.binom(n=int(get("n", 10)), p=float(get("p", 0.5)))

  if name == "poisson":
    return stats.poisson(mu=float(get("mu", get("lambda", 3))))

  if name == "geometric":
    return stats.geom(p=float(get("p", 0.3)))

  if name == "bernoulli":
    return stats.bernoulli(p=float(get("p", 0.5)))

  raise InvalidInputError(f"Distribution {name} is not supported")


def sample_distribution(
  name: str,
  parameters: dict,
  lower: Optional[float],
  upper: Optional[float],
  points: int,
) -> dict:
  """
  Sample a distribution's density or mass, with an optional shaded region.

  Discrete distributions come back as bars over integer outcomes and
  continuous ones as a smooth curve, so the renderer never has to guess which
  it is looking at.

  Args:
    name (str): The distribution name.
    parameters (dict): Its parameters.
    lower (Optional[float]): Lower bound of the shaded region.
    upper (Optional[float]): Upper bound of the shaded region.
    points (int): Samples for a continuous curve.

  Returns:
    dict: The sampled distribution and the enclosed probability.
  """
  name = (name or "normal").strip().lower()
  distribution = _frozen(name, parameters or {})
  discrete = name in DISCRETE

  if discrete:
    low = int(max(distribution.ppf(0.0001), 0))
    high = int(distribution.ppf(0.9999)) + 1
    xs = np.arange(low, high + 1)
    density = distribution.pmf(xs)
  else:
    low = float(distribution.ppf(0.0005))
    high = float(distribution.ppf(0.9995))
    if lower is not None:
      low = min(low, lower)
    if upper is not None:
      high = max(high, upper)
    xs = np.linspace(low, high, max(2, min(points, 4000)))
    density = distribution.pdf(xs)

  lower_cdf = distribution.cdf(lower) if lower is not None else 0.0
  if discrete and lower is not None:
    lower_cdf = distribution.cdf(lower - 1)
  upper_cdf = distribution.cdf(upper) if upper is not None else 1.0

  return {
    "name": name,
    "discrete": discrete,
    "x": [float(value) for value in xs],
    "density": [float(value) for value in density],
    "cdf": [float(value) for value in distribution.cdf(xs)],
    "probability": float(max(0.0, upper_cdf - lower_cdf)),
    "lower": lower,
    "upper": upper,
    "mean": float(distribution.mean()),
    "std_dev": float(distribution.std()),
  }


def binomial_against_normal(n: int, p: float, lower, upper) -> dict:
  """
  Compare a binomial distribution with its normal approximation.

  Args:
    n (int): Number of trials.
    p (float): Probability of success.
    lower: Lower bound of the shaded region.
    upper: Upper bound of the shaded region.

  Returns:
    dict: The bars, the matching curve and both probabilities.
  """
  if n <= 0:
    raise InvalidInputError("n must be greater than zero")
  if not 0 < p < 1:
    raise InvalidInputError("p must be between zero and one")

  binomial = stats.binom(n=n, p=p)
  mean = n * p
  std_dev = float(np.sqrt(n * p * (1 - p)))
  normal = stats.norm(loc=mean, scale=std_dev)

  ks = np.arange(0, n + 1)
  curve_x = np.linspace(max(0, mean - 4 * std_dev), min(n, mean + 4 * std_dev), 400)

  exact = None
  approximate = None
  if lower is not None and upper is not None:
    exact = float(binomial.cdf(upper) - binomial.cdf(lower - 1))
    approximate = float(normal.cdf(upper + 0.5) - normal.cdf(lower - 0.5))

  return {
    "k": [int(value) for value in ks],
    "pmf": [float(value) for value in binomial.pmf(ks)],
    "curve_x": [float(value) for value in curve_x],
    "curve_y": [float(value) for value in normal.pdf(curve_x)],
    "mean": float(mean),
    "std_dev": std_dev,
    "lower": lower,
    "upper": upper,
    "exact": exact,
    "approximate": approximate,
  }


def fit_regression(xs: List[float], ys: List[float]) -> dict:
  """
  Fit a least squares line and report how well it explains the data.

  Args:
    xs (List[float]): The independent values.
    ys (List[float]): The dependent values.

  Returns:
    dict: The fitted line, its statistics and the residuals.
  """
  if len(xs) != len(ys):
    raise InvalidInputError("x and y must have the same number of values")
  if len(xs) < 2:
    raise InvalidInputError("At least two points are needed to fit a line")

  x_array = np.asarray(xs, dtype=float)
  y_array = np.asarray(ys, dtype=float)
  result = stats.linregress(x_array, y_array)
  predicted = result.slope * x_array + result.intercept

  return {
    "slope": float(result.slope),
    "intercept": float(result.intercept),
    "r_value": float(result.rvalue),
    "r_squared": float(result.rvalue**2),
    "p_value": float(result.pvalue),
    "std_error": float(result.stderr),
    "predicted": [float(value) for value in predicted],
    "residuals": [float(value) for value in (y_array - predicted)],
  }


def summarise_values(values: List[float], bins: int) -> dict:
  """
  Build histogram bins and the five number summary for a set of values.

  Args:
    values (List[float]): The observations.
    bins (int): How many histogram bins to use.

  Returns:
    dict: Bin edges, counts and the box plot statistics.
  """
  if not values:
    raise InvalidInputError("At least one value is required")

  array = np.asarray(values, dtype=float)
  bins = max(1, min(bins, 80))
  counts, edges = np.histogram(array, bins=bins)

  q1, median, q3 = np.percentile(array, [25, 50, 75])
  iqr = q3 - q1
  low_fence = q1 - 1.5 * iqr
  high_fence = q3 + 1.5 * iqr
  inside = array[(array >= low_fence) & (array <= high_fence)]

  return {
    "counts": [int(value) for value in counts],
    "edges": [float(value) for value in edges],
    "min": float(array.min()),
    "q1": float(q1),
    "median": float(median),
    "q3": float(q3),
    "max": float(array.max()),
    "whisker_low": float(inside.min()) if inside.size else float(array.min()),
    "whisker_high": float(inside.max()) if inside.size else float(array.max()),
    "outliers": [
      float(value) for value in array[(array < low_fence) | (array > high_fence)]
    ],
    "mean": float(array.mean()),
    "std_dev": float(array.std(ddof=1)) if array.size > 1 else 0.0,
  }


def random_walk(steps: int, dimensions: int, seed: Optional[int]) -> dict:
  """
  Simulate a random walk and report how far it strayed.

  Args:
    steps (int): How many steps to take.
    dimensions (int): One for a time series, two for a plane walk.
    seed (Optional[int]): A seed, so the same walk can be redrawn.

  Returns:
    dict: The path and its summary statistics.
  """
  steps = max(1, min(steps, 20000))
  generator = np.random.default_rng(seed)

  if dimensions == 2:
    moves = generator.choice([-1, 1], size=(steps, 2))
    path = np.vstack([np.zeros(2), np.cumsum(moves, axis=0)])
    return {
      "dimensions": 2,
      "x": [float(value) for value in path[:, 0]],
      "y": [float(value) for value in path[:, 1]],
      "final_distance": float(np.hypot(path[-1][0], path[-1][1])),
      "max_distance": float(np.max(np.hypot(path[:, 0], path[:, 1]))),
    }

  moves = generator.choice([-1, 1], size=steps)
  path = np.concatenate([[0], np.cumsum(moves)])

  return {
    "dimensions": 1,
    "x": [float(value) for value in range(len(path))],
    "y": [float(value) for value in path],
    "final_distance": float(abs(path[-1])),
    "max_distance": float(np.max(np.abs(path))),
  }


def markov_steady_state(matrix: List[List[float]]) -> dict:
  """
  Find the long run distribution of a Markov chain.

  Args:
    matrix (List[List[float]]): The row stochastic transition matrix.

  Returns:
    dict: The steady state, when one exists.
  """
  array = np.asarray(matrix, dtype=float)
  if array.ndim != 2 or array.shape[0] != array.shape[1]:
    raise InvalidInputError("The transition matrix must be square")

  sums = array.sum(axis=1)
  if not np.allclose(sums, 1.0, atol=1e-6):
    raise InvalidInputError("Every row of the transition matrix must sum to one")

  values, vectors = np.linalg.eig(array.T)
  index = int(np.argmin(np.abs(values - 1.0)))
  vector = np.real(vectors[:, index])
  total = vector.sum()

  steady = (vector / total).tolist() if abs(total) > 1e-12 else None

  return {
    "steady_state": [float(value) for value in steady] if steady else None,
    "size": int(array.shape[0]),
  }
