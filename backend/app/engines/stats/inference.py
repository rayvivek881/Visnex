from typing import List, Optional

import numpy as np
from scipy import stats

from app.core.exceptions import InvalidInputError

MAX_TRIALS = 20000
POPULATIONS = ("uniform", "exponential", "dice", "bernoulli", "normal", "skewed")


def _draw(population: str, size, generator, parameter: float):
  """
  Draw samples from one of the demonstration populations.

  Args:
    population (str): Which population to draw from.
    size: The shape to draw.
    generator: The random generator to use.
    parameter (float): The population's single parameter.

  Returns:
    np.ndarray: The drawn samples.
  """
  if population == "uniform":
    return generator.uniform(0, 1, size)
  if population == "exponential":
    return generator.exponential(1 / max(parameter, 0.01), size)
  if population == "dice":
    return generator.integers(1, 7, size).astype(float)
  if population == "bernoulli":
    return (generator.random(size) < parameter).astype(float)
  if population == "skewed":
    return generator.lognormal(0, 0.9, size)
  return generator.normal(0, 1, size)


def central_limit(
  population: str, sample_sizes: List[int], trials: int, seed: Optional[int]
) -> dict:
  """
  Show the sampling distribution of the mean tightening as samples grow.

  The population itself is returned alongside each sampling distribution, so
  the renderer can put a skewed source next to an almost normal result.

  Args:
    population (str): uniform, exponential, dice, bernoulli, normal or skewed.
    sample_sizes (List[int]): The sample sizes to show.
    trials (int): How many samples to draw at each size.
    seed (Optional[int]): A seed, so the demonstration can be repeated.

  Returns:
    dict: The population and one sampling distribution per sample size.
  """
  population = (population or "uniform").lower()
  if population not in POPULATIONS:
    raise InvalidInputError(f"Population must be one of {', '.join(POPULATIONS)}")

  trials = max(100, min(trials, MAX_TRIALS))
  sizes = [max(1, min(int(size), 500)) for size in (sample_sizes or [1, 2, 5, 30])]
  generator = np.random.default_rng(seed)

  raw = _draw(population, 4000, generator, 0.5)
  counts, edges = np.histogram(raw, bins=40)

  stages = []
  for size in sizes:
    means = _draw(population, (trials, size), generator, 0.5).mean(axis=1)
    stage_counts, stage_edges = np.histogram(means, bins=40)

    stages.append(
      {
        "sample_size": size,
        "counts": [int(value) for value in stage_counts],
        "edges": [float(value) for value in stage_edges],
        "mean": float(means.mean()),
        "std_dev": float(means.std(ddof=1)),
      }
    )

  return {
    "population": population,
    "population_counts": [int(value) for value in counts],
    "population_edges": [float(value) for value in edges],
    "population_mean": float(raw.mean()),
    "population_std_dev": float(raw.std(ddof=1)),
    "stages": stages,
  }


def hypothesis_test(
  test: str,
  statistic: float,
  df: Optional[float],
  tail: str,
  alpha: float,
) -> dict:
  """
  Describe a null distribution with its rejection region and p value.

  Args:
    test (str): z, t or chi2.
    statistic (float): The observed test statistic.
    df (Optional[float]): Degrees of freedom, for t and chi2.
    tail (str): two, left or right.
    alpha (float): The significance level.

  Returns:
    dict: The curve, the critical values and the p value.
  """
  test = (test or "z").lower()
  tail = (tail or "two").lower()

  if test == "z":
    distribution = stats.norm()
  elif test == "t":
    distribution = stats.t(df=float(df or 10))
  elif test == "chi2":
    distribution = stats.chi2(df=float(df or 3))
    tail = "right"
  else:
    raise InvalidInputError("Test must be z, t or chi2")

  if not 0 < alpha < 1:
    raise InvalidInputError("Alpha must be between zero and one")

  low = float(distribution.ppf(0.0005))
  high = float(distribution.ppf(0.9995))
  low = min(low, statistic - 0.5)
  high = max(high, statistic + 0.5)

  xs = np.linspace(low, high, 900)

  if tail == "two":
    critical = [float(distribution.ppf(alpha / 2)), float(distribution.ppf(1 - alpha / 2))]
    p_value = float(2 * min(distribution.cdf(statistic), distribution.sf(statistic)))
  elif tail == "left":
    critical = [float(distribution.ppf(alpha))]
    p_value = float(distribution.cdf(statistic))
  else:
    critical = [float(distribution.ppf(1 - alpha))]
    p_value = float(distribution.sf(statistic))

  return {
    "test": test,
    "tail": tail,
    "alpha": alpha,
    "statistic": float(statistic),
    "x": [float(value) for value in xs],
    "density": [float(value) for value in distribution.pdf(xs)],
    "critical": critical,
    "p_value": min(max(p_value, 0.0), 1.0),
    "reject": p_value < alpha,
  }


def confidence_intervals(
  mean: float,
  std_dev: float,
  sample_size: int,
  confidence: float,
  runs: int,
  seed: Optional[int],
) -> dict:
  """
  Simulate many confidence intervals and count how many hold the true mean.

  The point of the picture is the count: a 95 per cent interval misses about
  one time in twenty, which is the part people do not expect.

  Args:
    mean (float): The true population mean.
    std_dev (float): The true population standard deviation.
    sample_size (int): How many observations per interval.
    confidence (float): The confidence level, between zero and one.
    runs (int): How many intervals to simulate.
    seed (Optional[int]): A seed, so the run can be repeated.

  Returns:
    dict: Every interval and how many covered the truth.
  """
  if std_dev <= 0:
    raise InvalidInputError("Standard deviation must be greater than zero")
  if not 0 < confidence < 1:
    raise InvalidInputError("Confidence must be between zero and one")

  sample_size = max(2, min(sample_size, 2000))
  runs = max(5, min(runs, 400))
  generator = np.random.default_rng(seed)

  samples = generator.normal(mean, std_dev, (runs, sample_size))
  means = samples.mean(axis=1)
  errors = samples.std(axis=1, ddof=1) / np.sqrt(sample_size)
  critical = float(stats.t.ppf(0.5 + confidence / 2, df=sample_size - 1))

  intervals = []
  covered = 0
  for index in range(runs):
    low = float(means[index] - critical * errors[index])
    high = float(means[index] + critical * errors[index])
    holds = low <= mean <= high
    covered += int(holds)
    intervals.append({"low": low, "high": high, "centre": float(means[index]), "covers": holds})

  return {
    "true_mean": float(mean),
    "confidence": confidence,
    "sample_size": sample_size,
    "intervals": intervals,
    "covered": covered,
    "runs": runs,
    "coverage": covered / runs,
  }


def bayes_update(
  prior_alpha: float, prior_beta: float, successes: int, failures: int
) -> dict:
  """
  Update a beta prior with binomial evidence, one observation at a time.

  Args:
    prior_alpha (float): The prior's alpha.
    prior_beta (float): The prior's beta.
    successes (int): Observed successes.
    failures (int): Observed failures.

  Returns:
    dict: The prior, the posterior and every step between them.
  """
  if prior_alpha <= 0 or prior_beta <= 0:
    raise InvalidInputError("Prior parameters must be greater than zero")

  successes = max(0, min(successes, 500))
  failures = max(0, min(failures, 500))
  xs = np.linspace(0.001, 0.999, 400)

  order = [1] * successes + [0] * failures
  alpha, beta = float(prior_alpha), float(prior_beta)

  steps = [
    {
      "observations": 0,
      "alpha": alpha,
      "beta": beta,
      "density": [float(value) for value in stats.beta(alpha, beta).pdf(xs)],
      "mean": float(alpha / (alpha + beta)),
    }
  ]

  for index, outcome in enumerate(order, start=1):
    alpha += outcome
    beta += 1 - outcome
    if index % max(1, len(order) // 24) == 0 or index == len(order):
      steps.append(
        {
          "observations": index,
          "alpha": alpha,
          "beta": beta,
          "density": [float(value) for value in stats.beta(alpha, beta).pdf(xs)],
          "mean": float(alpha / (alpha + beta)),
        }
      )

  posterior = stats.beta(alpha, beta)

  return {
    "x": [float(value) for value in xs],
    "steps": steps,
    "successes": successes,
    "failures": failures,
    "posterior_mean": float(alpha / (alpha + beta)),
    "credible_low": float(posterior.ppf(0.025)),
    "credible_high": float(posterior.ppf(0.975)),
  }


def law_of_large_numbers(
  population: str, trials: int, seed: Optional[int], parameter: float
) -> dict:
  """
  Track a running average settling onto the expected value.

  Args:
    population (str): Which population to draw from.
    trials (int): How many draws to take.
    seed (Optional[int]): A seed, so the run can be repeated.
    parameter (float): The population's single parameter.

  Returns:
    dict: The running average and the value it is heading for.
  """
  population = (population or "dice").lower()
  trials = max(10, min(trials, MAX_TRIALS))
  generator = np.random.default_rng(seed)

  draws = _draw(population, trials, generator, parameter)
  running = np.cumsum(draws) / np.arange(1, trials + 1)

  expected = {
    "dice": 3.5,
    "uniform": 0.5,
    "bernoulli": parameter,
    "exponential": 1 / max(parameter, 0.01),
    "normal": 0.0,
  }.get(population, float(draws.mean()))

  stride = max(1, trials // 1200)
  indices = list(range(0, trials, stride))

  return {
    "population": population,
    "n": [index + 1 for index in indices],
    "running_mean": [float(running[index]) for index in indices],
    "expected": float(expected),
    "final": float(running[-1]),
  }


def monte_carlo(target: str, samples: int, seed: Optional[int]) -> dict:
  """
  Estimate a quantity by scattering random points at it.

  Args:
    target (str): pi or quarter_circle.
    samples (int): How many points to throw.
    seed (Optional[int]): A seed, so the run can be repeated.

  Returns:
    dict: The points, whether each landed inside, and the running estimate.
  """
  samples = max(10, min(samples, 20000))
  generator = np.random.default_rng(seed)

  xs = generator.uniform(0, 1, samples)
  ys = generator.uniform(0, 1, samples)
  inside = (xs**2 + ys**2) <= 1
  running = 4 * np.cumsum(inside) / np.arange(1, samples + 1)

  stride = max(1, samples // 1000)
  indices = list(range(0, samples, stride))
  point_stride = max(1, samples // 3000)

  return {
    "target": target or "pi",
    "x": [float(xs[index]) for index in range(0, samples, point_stride)],
    "y": [float(ys[index]) for index in range(0, samples, point_stride)],
    "inside": [bool(inside[index]) for index in range(0, samples, point_stride)],
    "n": [index + 1 for index in indices],
    "estimate": [float(running[index]) for index in indices],
    "final": float(running[-1]),
    "exact": float(np.pi),
    "samples": samples,
  }


def empirical_cdf(values: List[float], compare: Optional[str]) -> dict:
  """
  Build an empirical CDF, with a fitted theoretical curve for comparison.

  Args:
    values (List[float]): The observations.
    compare (Optional[str]): A distribution to fit and overlay.

  Returns:
    dict: The step function and the fitted curve.
  """
  if not values:
    raise InvalidInputError("At least one value is required")

  array = np.sort(np.asarray(values, dtype=float))
  steps = np.arange(1, len(array) + 1) / len(array)

  theoretical = None
  if compare:
    name = compare.lower()
    if name == "normal":
      fitted = stats.norm(loc=array.mean(), scale=array.std(ddof=1) or 1)
    elif name == "exponential":
      fitted = stats.expon(scale=array.mean() or 1)
    elif name == "uniform":
      fitted = stats.uniform(loc=array.min(), scale=(array.max() - array.min()) or 1)
    else:
      fitted = None

    if fitted is not None:
      grid = np.linspace(array.min(), array.max(), 300)
      theoretical = {
        "name": name,
        "x": [float(value) for value in grid],
        "cdf": [float(value) for value in fitted.cdf(grid)],
      }

  return {
    "x": [float(value) for value in array],
    "cdf": [float(value) for value in steps],
    "theoretical": theoretical,
    "count": len(array),
  }


def quantile_plot(values: List[float], distribution: str) -> dict:
  """
  Build a quantile plot comparing data against a theoretical distribution.

  Args:
    values (List[float]): The observations.
    distribution (str): normal, exponential or uniform.

  Returns:
    dict: Paired quantiles and the reference line.
  """
  if len(values) < 3:
    raise InvalidInputError("At least three values are needed")

  array = np.sort(np.asarray(values, dtype=float))
  name = (distribution or "normal").lower()
  positions = (np.arange(1, len(array) + 1) - 0.5) / len(array)

  if name == "normal":
    theoretical = stats.norm.ppf(positions)
  elif name == "exponential":
    theoretical = stats.expon.ppf(positions)
  elif name == "uniform":
    theoretical = stats.uniform.ppf(positions)
  else:
    raise InvalidInputError("Distribution must be normal, exponential or uniform")

  slope, intercept, r_value, _, _ = stats.linregress(theoretical, array)

  return {
    "distribution": name,
    "theoretical": [float(value) for value in theoretical],
    "sample": [float(value) for value in array],
    "slope": float(slope),
    "intercept": float(intercept),
    "r_squared": float(r_value**2),
  }


def violin_shape(groups: List[dict]) -> dict:
  """
  Build a smoothed density outline for each group, with its quartiles.

  Args:
    groups (List[dict]): Each with a label and its values.

  Returns:
    dict: One outline and summary per group.
  """
  if not groups:
    raise InvalidInputError("At least one group is required")

  shapes = []
  for group in groups:
    values = np.asarray(group.get("values", []), dtype=float)
    if values.size < 2:
      continue

    grid = np.linspace(values.min(), values.max(), 120)
    try:
      density = stats.gaussian_kde(values)(grid)
    except Exception:
      counts, edges = np.histogram(values, bins=20, density=True)
      grid = (edges[:-1] + edges[1:]) / 2
      density = counts

    q1, median, q3 = np.percentile(values, [25, 50, 75])

    shapes.append(
      {
        "label": str(group.get("label", "")),
        "grid": [float(value) for value in grid],
        "density": [float(value) for value in density],
        "min": float(values.min()),
        "max": float(values.max()),
        "q1": float(q1),
        "median": float(median),
        "q3": float(q3),
        "mean": float(values.mean()),
        "count": int(values.size),
      }
    )

  if not shapes:
    raise InvalidInputError("Each group needs at least two values")

  return {"groups": shapes}


def poisson_process(rate: float, duration: float, seed: Optional[int]) -> dict:
  """
  Simulate a Poisson process and report its inter arrival times.

  Args:
    rate (float): Events per unit of time.
    duration (float): How long to run for.
    seed (Optional[int]): A seed, so the run can be repeated.

  Returns:
    dict: The event times, the gaps between them and the counts per unit.
  """
  if rate <= 0:
    raise InvalidInputError("Rate must be greater than zero")
  if duration <= 0:
    raise InvalidInputError("Duration must be greater than zero")

  generator = np.random.default_rng(seed)
  times = []
  clock = 0.0

  while clock < duration and len(times) < 4000:
    clock += generator.exponential(1 / rate)
    if clock < duration:
      times.append(float(clock))

  gaps = [float(times[0])] if times else []
  gaps += [float(times[i] - times[i - 1]) for i in range(1, len(times))]

  buckets = int(np.ceil(duration))
  counts = [0] * buckets
  for time in times:
    index = min(int(time), buckets - 1)
    counts[index] += 1

  return {
    "rate": float(rate),
    "duration": float(duration),
    "times": times,
    "gaps": gaps,
    "counts": counts,
    "total": len(times),
    "expected_total": float(rate * duration),
    "mean_gap": float(np.mean(gaps)) if gaps else 0.0,
  }


def joint_distribution(
  x: List[float], y: List[float], bins: int
) -> dict:
  """
  Describe a pair of variables together with each one on its own.

  Args:
    x (List[float]): The first variable.
    y (List[float]): The second variable.
    bins (int): Bins for each marginal.

  Returns:
    dict: The points, both marginals and the correlation.
  """
  if len(x) != len(y):
    raise InvalidInputError("x and y must have the same number of values")
  if len(x) < 3:
    raise InvalidInputError("At least three points are needed")

  xs = np.asarray(x, dtype=float)
  ys = np.asarray(y, dtype=float)
  bins = max(4, min(bins, 50))

  x_counts, x_edges = np.histogram(xs, bins=bins)
  y_counts, y_edges = np.histogram(ys, bins=bins)
  correlation = float(np.corrcoef(xs, ys)[0, 1])

  return {
    "x": [float(value) for value in xs],
    "y": [float(value) for value in ys],
    "x_counts": [int(value) for value in x_counts],
    "x_edges": [float(value) for value in x_edges],
    "y_counts": [int(value) for value in y_counts],
    "y_edges": [float(value) for value in y_edges],
    "correlation": correlation,
    "x_mean": float(xs.mean()),
    "y_mean": float(ys.mean()),
  }


def conditional_table(
  rows: List[str], columns: List[str], counts: List[List[float]]
) -> dict:
  """
  Turn a contingency table into joint, marginal and conditional probabilities.

  All three views come from the same counts, so the difference between
  P(A given B) and P(B given A) is visible side by side rather than stated.

  Args:
    rows (List[str]): Row labels.
    columns (List[str]): Column labels.
    counts (List[List[float]]): The observed counts.

  Returns:
    dict: Every probability view of the table.
  """
  array = np.asarray(counts, dtype=float)
  if array.ndim != 2:
    raise InvalidInputError("Counts must be a two dimensional table")
  if array.shape[0] != len(rows) or array.shape[1] != len(columns):
    raise InvalidInputError("Labels must match the shape of the counts")

  total = array.sum()
  if total <= 0:
    raise InvalidInputError("The table must contain at least one observation")

  row_totals = array.sum(axis=1)
  column_totals = array.sum(axis=0)

  with np.errstate(invalid="ignore", divide="ignore"):
    given_row = np.where(row_totals[:, None] > 0, array / row_totals[:, None], 0.0)
    given_column = np.where(column_totals[None, :] > 0, array / column_totals[None, :], 0.0)

  expected = np.outer(row_totals, column_totals) / total
  chi_square = float(((array - expected) ** 2 / np.where(expected > 0, expected, 1)).sum())
  degrees = (array.shape[0] - 1) * (array.shape[1] - 1)

  return {
    "rows": rows,
    "columns": columns,
    "counts": array.tolist(),
    "joint": (array / total).tolist(),
    "row_marginal": (row_totals / total).tolist(),
    "column_marginal": (column_totals / total).tolist(),
    "given_row": given_row.tolist(),
    "given_column": given_column.tolist(),
    "total": float(total),
    "chi_square": chi_square,
    "degrees_of_freedom": int(degrees),
    "p_value": float(stats.chi2.sf(chi_square, degrees)) if degrees > 0 else 1.0,
  }
