from app.core.exceptions import InvalidInputError
from app.engines.dsa.shortest_path import dijkstra
from app.engines.dsa.trie import build_trie
from app.engines.dsa.structures import (
  avl_tree,
  b_tree,
  bloom_filter,
  lru_cache,
  open_addressing,
  quadtree,
  skip_list,
)
from app.engines.data.business import candlestick, funnel, sunburst
from app.engines.stats.diagnostics import (
  control_chart,
  kaplan_meier,
  regression_diagnostics,
)
from app.engines.data.layouts import (
  calendar_heatmap,
  choropleth,
  chord_layout,
  parallel_coordinates,
  waterfall,
)
from app.engines.maths.dynamics import (
  bifurcation_diagram,
  escape_fractal,
  gradient_descent,
  phase_portrait,
)
from app.engines.stats.experiments import ab_test
from app.engines.stats.multivariate import bivariate_normal, kmeans
from app.engines.stats.timeseries import autocorrelation, decompose
from app.engines.maths.function_2d import sample_expression
from app.engines.dsa.steps import (
  binary_search_steps,
  huffman_tree,
  mst_steps,
  sort_steps,
  topological_steps,
  traversal_steps,
)
from app.engines.maths.calculus import (
  fourier_series,
  newton_method,
  riemann_sums,
  taylor_series,
)
from app.engines.maths.linalg import eigen_decomposition, solve_linear_program
from app.engines.maths.curves import (
  area_and_tangent,
  sample_field,
  slope_field,
  sample_grid,
  sample_parametric,
  sample_polar,
  sample_sequence,
)
from app.engines.maths.surface_3d import sample_surface
from app.engines.stats.inference import (
  bayes_update,
  central_limit,
  conditional_table,
  confidence_intervals,
  empirical_cdf,
  hypothesis_test,
  joint_distribution,
  law_of_large_numbers,
  monte_carlo,
  poisson_process,
  quantile_plot,
  violin_shape,
)
from app.engines.stats.charts import (
  binomial_against_normal,
  fit_regression,
  markov_steady_state,
  random_walk,
  sample_distribution,
  summarise_values,
)
from app.engines.stats.shaded_probability import shaded_normal
from app.utilities.structures import (
  AbTestRequest,
  AbTestResponse,
  AutocorrelationRequest,
  AutocorrelationResponse,
  BTreeRequest,
  BTreeResponse,
  BifurcationRequest,
  BifurcationResponse,
  BivariateNormalRequest,
  BivariateNormalResponse,
  BloomFilterRequest,
  BloomFilterResponse,
  CalendarHeatmapRequest,
  CalendarHeatmapResponse,
  ChordRequest,
  ChordResponse,
  ChoroplethRequest,
  ChoroplethResponse,
  ClusteringRequest,
  ClusteringResponse,
  DecomposeRequest,
  DecomposeResponse,
  FractalRequest,
  FractalResponse,
  GradientDescentRequest,
  GradientDescentResponse,
  LruCacheRequest,
  LruCacheResponse,
  OpenAddressingRequest,
  OpenAddressingResponse,
  ParallelCoordinatesRequest,
  ParallelCoordinatesResponse,
  PhasePortraitRequest,
  PhasePortraitResponse,
  QuadtreeRequest,
  QuadtreeResponse,
  SkipListRequest,
  SkipListResponse,
  AvlRequest,
  AvlResponse,
  CandlestickRequest,
  CandlestickResponse,
  ControlChartRequest,
  ControlChartResponse,
  DiagnosticsRequest,
  DiagnosticsResponse,
  FunnelRequest,
  FunnelResponse,
  SunburstRequest,
  SunburstResponse,
  SurvivalRequest,
  SurvivalResponse,
  TopologicalRequest,
  TopologicalResponse,
  WaterfallRequest,
  WaterfallResponse,
  BayesRequest,
  BayesResponse,
  CentralLimitRequest,
  CentralLimitResponse,
  ConditionalRequest,
  ConditionalResponse,
  ConfidenceRequest,
  ConfidenceResponse,
  EcdfRequest,
  EcdfResponse,
  HypothesisTestRequest,
  HypothesisTestResponse,
  JointRequest,
  JointResponse,
  LargeNumbersRequest,
  LargeNumbersResponse,
  MonteCarloRequest,
  MonteCarloResponse,
  PoissonProcessRequest,
  PoissonProcessResponse,
  QuantileRequest,
  QuantileResponse,
  ViolinRequest,
  ViolinResponse,
  BinarySearchRequest,
  BinarySearchResponse,
  EigenRequest,
  EigenResponse,
  FourierRequest,
  FourierResponse,
  HuffmanRequest,
  HuffmanResponse,
  LinearProgramRequest,
  LinearProgramResponse,
  MstRequest,
  MstResponse,
  NewtonRequest,
  NewtonResponse,
  RiemannRequest,
  RiemannResponse,
  SortStepsRequest,
  SortStepsResponse,
  SlopeFieldRequest,
  SlopeFieldResponse,
  TaylorRequest,
  TaylorResponse,
  TraversalRequest,
  TraversalResponse,
  AreaTangentRequest,
  AreaTangentResponse,
  BinomialNormalRequest,
  BinomialNormalResponse,
  DistributionRequest,
  DistributionResponse,
  FieldRequest,
  FieldResponse,
  FunctionPlotRequest,
  GridRequest,
  GridResponse,
  MarkovRequest,
  MarkovResponse,
  ParametricRequest,
  ParametricResponse,
  RandomWalkRequest,
  RandomWalkResponse,
  RegressionRequest,
  RegressionResponse,
  SequenceRequest,
  SequenceResponse,
  SummaryRequest,
  SummaryResponse,
  FunctionPlotResponse,
  Series,
  ShadedProbabilityRequest,
  ShadedProbabilityResponse,
  ShortestPathRequest,
  ShortestPathResponse,
  SurfaceRequest,
  SurfaceResponse,
  TrieRequest,
  TrieResponse,
)


class VisualizationService:

  @staticmethod
  def function_plot(request: FunctionPlotRequest) -> FunctionPlotResponse:
    """
    Sample every expression in a 2D function panel.

    Args:
      request (FunctionPlotRequest): The expressions and viewport to sample.

    Returns:
      FunctionPlotResponse: One series per expression.
    """
    series = []

    for expression in request.expressions:
      xs, ys = sample_expression(
        expression,
        request.viewport.x_min,
        request.viewport.x_max,
        request.points,
      )
      series.append(Series(label=expression, x=xs, y=ys))

    return FunctionPlotResponse(series=series, viewport=request.viewport)

  @staticmethod
  def parametric(request: ParametricRequest) -> ParametricResponse:
    """
    Trace a parametric or polar curve.

    A request carrying r_expression is read as polar, otherwise the pair of
    x and y expressions is traced directly.

    Args:
      request (ParametricRequest): The expressions and parameter range.

    Returns:
      ParametricResponse: The traced points.
    """
    if request.r_expression:
      result = sample_polar(
        request.r_expression, request.t_min, request.t_max, request.points
      )
      return ParametricResponse(polar=True, **result)

    if not request.x_expression or not request.y_expression:
      raise InvalidInputError("Give either r_expression or both x and y expressions")

    result = sample_parametric(
      request.x_expression,
      request.y_expression,
      request.t_min,
      request.t_max,
      request.points,
    )

    return ParametricResponse(polar=False, **result)

  @staticmethod
  def grid(request: GridRequest) -> GridResponse:
    """
    Evaluate a scalar field over a grid.

    This one result backs implicit curves, inequality regions, conics and
    heatmaps, which differ only in how the field is drawn.

    Args:
      request (GridRequest): The expression and the grid to sample.

    Returns:
      GridResponse: The field and its range.
    """
    return GridResponse(
      **sample_grid(
        request.expression,
        request.x_min,
        request.x_max,
        request.y_min,
        request.y_max,
        request.resolution,
      )
    )

  @staticmethod
  def field(request: FieldRequest) -> FieldResponse:
    """
    Sample a vector field.

    Args:
      request (FieldRequest): The component expressions and the grid.

    Returns:
      FieldResponse: One arrow per sampled point.
    """
    return FieldResponse(
      **sample_field(
        request.u_expression,
        request.v_expression,
        request.x_min,
        request.x_max,
        request.y_min,
        request.y_max,
        request.density,
      )
    )

  @staticmethod
  def area_tangent(request: AreaTangentRequest) -> AreaTangentResponse:
    """
    Sample a curve with its shaded area and tangent line.

    Args:
      request (AreaTangentRequest): The expression, region and tangent point.

    Returns:
      AreaTangentResponse: The curve, area and tangent.
    """
    return AreaTangentResponse(
      **area_and_tangent(
        request.expression,
        request.x_min,
        request.x_max,
        request.area_from,
        request.area_to,
        request.tangent_at,
        request.points,
      )
    )

  @staticmethod
  def sequence(request: SequenceRequest) -> SequenceResponse:
    """
    Evaluate a sequence and its partial sums.

    Args:
      request (SequenceRequest): The term expression and how many to take.

    Returns:
      SequenceResponse: The terms and running totals.
    """
    return SequenceResponse(
      **sample_sequence(request.expression, request.start, request.count)
    )

  @staticmethod
  def distribution(request: DistributionRequest) -> DistributionResponse:
    """
    Sample a probability distribution.

    Args:
      request (DistributionRequest): The distribution, parameters and bounds.

    Returns:
      DistributionResponse: The sampled distribution.
    """
    return DistributionResponse(
      **sample_distribution(
        request.distribution,
        request.parameters,
        request.lower,
        request.upper,
        request.points,
      )
    )

  @staticmethod
  def binomial_normal(request: BinomialNormalRequest) -> BinomialNormalResponse:
    """
    Compare a binomial distribution with its normal approximation.

    Args:
      request (BinomialNormalRequest): The trial count, probability and bounds.

    Returns:
      BinomialNormalResponse: Both distributions and both probabilities.
    """
    return BinomialNormalResponse(
      **binomial_against_normal(request.n, request.p, request.lower, request.upper)
    )

  @staticmethod
  def regression(request: RegressionRequest) -> RegressionResponse:
    """
    Fit a least squares line to a set of points.

    Args:
      request (RegressionRequest): The paired observations.

    Returns:
      RegressionResponse: The fitted line and its statistics.
    """
    return RegressionResponse(**fit_regression(request.x, request.y))

  @staticmethod
  def summary(request: SummaryRequest) -> SummaryResponse:
    """
    Build histogram bins and the five number summary.

    Args:
      request (SummaryRequest): The observations and bin count.

    Returns:
      SummaryResponse: Bins, quartiles and outliers.
    """
    return SummaryResponse(**summarise_values(request.values, request.bins))

  @staticmethod
  def walk(request: RandomWalkRequest) -> RandomWalkResponse:
    """
    Simulate a random walk.

    Args:
      request (RandomWalkRequest): Steps, dimensions and an optional seed.

    Returns:
      RandomWalkResponse: The path and how far it strayed.
    """
    return RandomWalkResponse(
      **random_walk(request.steps, request.dimensions, request.seed)
    )

  @staticmethod
  def markov(request: MarkovRequest) -> MarkovResponse:
    """
    Find a Markov chain's long run distribution.

    Args:
      request (MarkovRequest): The transition matrix.

    Returns:
      MarkovResponse: The steady state.
    """
    return MarkovResponse(**markov_steady_state(request.matrix))

  @staticmethod
  def central_limit_demo(request):
    """
    Show the sampling distribution of the mean tightening as samples grow.

    Args:
      request: The request body.

    Returns:
      CentralLimitResponse: The computed result.
    """
    return CentralLimitResponse(**central_limit(request.population, request.sample_sizes, request.trials, request.seed))

  @staticmethod
  def hypothesis(request):
    """
    Describe a null distribution with its rejection region and p value.

    Args:
      request: The request body.

    Returns:
      HypothesisTestResponse: The computed result.
    """
    return HypothesisTestResponse(**hypothesis_test(request.test, request.statistic, request.df, request.tail, request.alpha))

  @staticmethod
  def confidence(request):
    """
    Simulate many confidence intervals and count how many hold the truth.

    Args:
      request: The request body.

    Returns:
      ConfidenceResponse: The computed result.
    """
    return ConfidenceResponse(**confidence_intervals(request.mean, request.std_dev, request.sample_size, request.confidence, request.runs, request.seed))

  @staticmethod
  def bayes(request):
    """
    Update a beta prior with binomial evidence.

    Args:
      request: The request body.

    Returns:
      BayesResponse: The computed result.
    """
    return BayesResponse(**bayes_update(request.prior_alpha, request.prior_beta, request.successes, request.failures))

  @staticmethod
  def large_numbers(request):
    """
    Track a running average settling onto the expected value.

    Args:
      request: The request body.

    Returns:
      LargeNumbersResponse: The computed result.
    """
    return LargeNumbersResponse(**law_of_large_numbers(request.population, request.trials, request.seed, request.parameter))

  @staticmethod
  def monte_carlo_run(request):
    """
    Estimate a quantity by scattering random points at it.

    Args:
      request: The request body.

    Returns:
      MonteCarloResponse: The computed result.
    """
    return MonteCarloResponse(**monte_carlo(request.target, request.samples, request.seed))

  @staticmethod
  def ecdf(request):
    """
    Build an empirical cumulative distribution.

    Args:
      request: The request body.

    Returns:
      EcdfResponse: The computed result.
    """
    return EcdfResponse(**empirical_cdf(request.values, request.compare))

  @staticmethod
  def quantile(request):
    """
    Compare sample quantiles against a theoretical distribution.

    Args:
      request: The request body.

    Returns:
      QuantileResponse: The computed result.
    """
    return QuantileResponse(**quantile_plot(request.values, request.distribution))

  @staticmethod
  def violin(request):
    """
    Build a smoothed density outline for each group.

    Args:
      request: The request body.

    Returns:
      ViolinResponse: The computed result.
    """
    return ViolinResponse(**violin_shape([group.model_dump() for group in request.groups]))

  @staticmethod
  def poisson_run(request):
    """
    Simulate a Poisson process and report its inter arrival times.

    Args:
      request: The request body.

    Returns:
      PoissonProcessResponse: The computed result.
    """
    return PoissonProcessResponse(**poisson_process(request.rate, request.duration, request.seed))

  @staticmethod
  def joint(request):
    """
    Describe a pair of variables together and separately.

    Args:
      request: The request body.

    Returns:
      JointResponse: The computed result.
    """
    return JointResponse(**joint_distribution(request.x, request.y, request.bins))

  @staticmethod
  def conditional(request):
    """
    Turn a contingency table into joint, marginal and conditional views.

    Args:
      request: The request body.

    Returns:
      ConditionalResponse: The computed result.
    """
    return ConditionalResponse(**conditional_table(request.rows, request.columns, request.counts))

  @staticmethod
  def slope_field(request):
    """
    Sample a direction field and trace solutions through it.

    Args:
      request (SlopeFieldRequest): The derivative, the view and start points.

    Returns:
      SlopeFieldResponse: The slope marks and solution curves.
    """
    return SlopeFieldResponse(
      **slope_field(
        request.expression,
        request.x_min,
        request.x_max,
        request.y_min,
        request.y_max,
        request.density,
        request.starts,
      )
    )

  @staticmethod
  def taylor(request):
    """
    Expand a function as Taylor polynomials of rising degree.

    Args:
      request (TaylorRequest): The function, centre and highest degree.

    Returns:
      TaylorResponse: The function and every approximation.
    """
    return TaylorResponse(
      **taylor_series(
        request.expression,
        request.centre,
        request.max_degree,
        request.x_min,
        request.x_max,
        request.points,
      )
    )

  @staticmethod
  def riemann(request):
    """
    Build Riemann rectangles for several partition sizes.

    Args:
      request (RiemannRequest): The function, region, counts and rule.

    Returns:
      RiemannResponse: Each partition and the exact integral.
    """
    return RiemannResponse(
      **riemann_sums(
        request.expression, request.lower, request.upper, request.counts, request.rule
      )
    )

  @staticmethod
  def newton(request):
    """
    Trace Newton's method from a starting guess.

    Args:
      request (NewtonRequest): The function, guess and iteration budget.

    Returns:
      NewtonResponse: Every step and the root, when it converged.
    """
    return NewtonResponse(
      **newton_method(
        request.expression, request.guess, request.iterations, request.tolerance
      )
    )

  @staticmethod
  def fourier(request):
    """
    Build Fourier partial sums for a function over one period.

    Args:
      request (FourierRequest): The function, period and harmonic count.

    Returns:
      FourierResponse: The coefficients and each partial sum.
    """
    return FourierResponse(
      **fourier_series(
        request.expression, request.period, request.harmonics, request.points
      )
    )

  @staticmethod
  def eigen(request):
    """
    Find how a two by two matrix stretches the plane.

    Args:
      request (EigenRequest): The matrix.

    Returns:
      EigenResponse: The eigen pairs and the transformed unit circle.
    """
    return EigenResponse(**eigen_decomposition(request.matrix))

  @staticmethod
  def linear_program(request):
    """
    Solve a two variable linear program and describe its region.

    Args:
      request (LinearProgramRequest): The objective and constraints.

    Returns:
      LinearProgramResponse: The feasible corners and the optimum.
    """
    constraints = [item.model_dump() for item in request.constraints]

    return LinearProgramResponse(
      **solve_linear_program(request.objective, constraints, request.maximise)
    )

  @staticmethod
  def sorting(request):
    """
    Record every comparison and swap a sorting algorithm makes.

    Args:
      request (SortStepsRequest): The array and the algorithm.

    Returns:
      SortStepsResponse: The frames and the operation counts.
    """
    return SortStepsResponse(**sort_steps(request.values, request.algorithm))

  @staticmethod
  def binary_search(request):
    """
    Record each narrowing step of a binary search.

    Args:
      request (BinarySearchRequest): The array and the target.

    Returns:
      BinarySearchResponse: The frames and where the target was found.
    """
    return BinarySearchResponse(**binary_search_steps(request.values, request.target))

  @staticmethod
  def traversal(request):
    """
    Walk a graph breadth first or depth first, one visit at a time.

    Args:
      request (TraversalRequest): The edges, start node and mode.

    Returns:
      TraversalResponse: The visit order and the frontier at each step.
    """
    edges = [(edge.source, edge.target) for edge in request.edges]

    return TraversalResponse(
      **traversal_steps(edges, request.start, request.mode, request.directed)
    )

  @staticmethod
  def mst(request):
    """
    Build a minimum spanning tree edge by edge.

    Args:
      request (MstRequest): The edges and the algorithm.

    Returns:
      MstResponse: Every considered edge and the total weight.
    """
    edges = [
      {
        "source": edge.source,
        "target": edge.target,
        "weight": 1.0 if edge.weight is None else edge.weight,
      }
      for edge in request.edges
    ]

    return MstResponse(**mst_steps(edges, request.algorithm))

  @staticmethod
  def huffman(request):
    """
    Build a Huffman tree and read the codes off it.

    Args:
      request (HuffmanRequest): The symbols and their weights.

    Returns:
      HuffmanResponse: The tree, the codes and the average length.
    """
    return HuffmanResponse(**huffman_tree(request.symbols, request.weights))

  @staticmethod
  def surface(request: SurfaceRequest) -> SurfaceResponse:
    """
    Sample a two variable expression for a 3D surface panel.

    Args:
      request (SurfaceRequest): The expression and the grid to sample over.

    Returns:
      SurfaceResponse: The axis values and the height grid.
    """
    result = sample_surface(
      request.expression,
      request.x_min,
      request.x_max,
      request.y_min,
      request.y_max,
      request.resolution,
    )

    return SurfaceResponse(**result)

  @staticmethod
  def shaded_probability(
    request: ShadedProbabilityRequest,
  ) -> ShadedProbabilityResponse:
    """
    Build the curve and enclosed area for a shaded probability panel.

    Args:
      request (ShadedProbabilityRequest): The distribution and bounds.

    Returns:
      ShadedProbabilityResponse: The sampled curve and its probability.
    """
    result = shaded_normal(
      request.mean,
      request.std_dev,
      request.lower,
      request.upper,
      request.points,
    )

    return ShadedProbabilityResponse(**result)

  @staticmethod
  def shortest_path(request: ShortestPathRequest) -> ShortestPathResponse:
    """
    Resolve the cheapest route for a graph panel.

    Args:
      request (ShortestPathRequest): The edges and the two endpoints.

    Returns:
      ShortestPathResponse: The path, its cost and the distance map.
    """
    weighted = any(edge.weight is not None for edge in request.edges)
    edges = [
      (edge.source, edge.target, 1.0 if edge.weight is None else edge.weight)
      for edge in request.edges
    ]
    result = dijkstra(edges, request.source, request.target, request.directed)

    return ShortestPathResponse(weighted=weighted, **result)

  @staticmethod
  def trie(request: TrieRequest) -> TrieResponse:
    """
    Build the node list for a trie panel.

    Args:
      request (TrieRequest): The words and the prefix to highlight.

    Returns:
      TrieResponse: The flat node list and any prefix matches.
    """
    result = build_trie(request.words, request.prefix)

    return TrieResponse(**result)

  @staticmethod
  def fractal(request: FractalRequest) -> FractalResponse:
    """
    Compute the escape raster of a Mandelbrot or Julia set.

    Args:
      request (FractalRequest): The viewport and iteration budget.

    Returns:
      FractalResponse: The packed escape field.
    """
    return FractalResponse(
      **escape_fractal(
        request.kind,
        request.center_x,
        request.center_y,
        request.span,
        request.max_iterations,
        request.resolution,
        request.parameter_real,
        request.parameter_imaginary,
      )
    )

  @staticmethod
  def bifurcation(request: BifurcationRequest) -> BifurcationResponse:
    """
    Sweep a one dimensional map and return its attractor as a density raster.

    Args:
      request (BifurcationRequest): The map and the parameter range.

    Returns:
      BifurcationResponse: The density field and the highlighted orbit.
    """
    return BifurcationResponse(
      **bifurcation_diagram(
        request.kind,
        request.parameter_min,
        request.parameter_max,
        request.columns,
        request.rows,
        request.transient,
        request.samples,
        request.highlight,
      )
    )

  @staticmethod
  def phase_portrait(request: PhasePortraitRequest) -> PhasePortraitResponse:
    """
    Sample a planar system with its nullclines, fixed points and trajectories.

    Args:
      request (PhasePortraitRequest): The two derivatives and the viewport.

    Returns:
      PhasePortraitResponse: The field and everything drawn over it.
    """
    return PhasePortraitResponse(
      **phase_portrait(
        request.u_expression,
        request.v_expression,
        request.x_min,
        request.x_max,
        request.y_min,
        request.y_max,
        request.density,
        request.trajectories,
        request.duration,
      )
    )

  @staticmethod
  def gradient_descent(request: GradientDescentRequest) -> GradientDescentResponse:
    """
    Walk gradient descent over a surface and return the contour and the trail.

    Args:
      request (GradientDescentRequest): The objective and the step settings.

    Returns:
      GradientDescentResponse: The surface and the path across it.
    """
    return GradientDescentResponse(
      **gradient_descent(
        request.expression,
        request.start_x,
        request.start_y,
        request.learning_rate,
        request.steps,
        request.momentum,
        request.x_min,
        request.x_max,
        request.y_min,
        request.y_max,
      )
    )

  @staticmethod
  def decompose(request: DecomposeRequest) -> DecomposeResponse:
    """
    Split a series into trend, seasonal and residual parts.

    Args:
      request (DecomposeRequest): The observations and the seasonal period.

    Returns:
      DecomposeResponse: The three components.
    """
    return DecomposeResponse(
      **decompose(request.values, request.period, request.model, request.labels)
    )

  @staticmethod
  def autocorrelation(request: AutocorrelationRequest) -> AutocorrelationResponse:
    """
    Compute the autocorrelation and partial autocorrelation of a series.

    Args:
      request (AutocorrelationRequest): The observations and the lag budget.

    Returns:
      AutocorrelationResponse: Both sequences and the significance band.
    """
    return AutocorrelationResponse(
      **autocorrelation(request.values, request.max_lag, request.confidence)
    )

  @staticmethod
  def ab_test(request: AbTestRequest) -> AbTestResponse:
    """
    Compare two conversion rates and return the verdict with both posteriors.

    Args:
      request (AbTestRequest): The counts from both arms.

    Returns:
      AbTestResponse: The test result and the belief curves.
    """
    return AbTestResponse(
      **ab_test(
        request.visitors_a,
        request.conversions_a,
        request.visitors_b,
        request.conversions_b,
        request.confidence,
        request.label_a,
        request.label_b,
      )
    )

  @staticmethod
  def clustering(request: ClusteringRequest) -> ClusteringResponse:
    """
    Fit k-means and return every pass so the panel can replay the fit.

    Args:
      request (ClusteringRequest): The points and the cluster count.

    Returns:
      ClusteringResponse: The history and the final assignment.
    """
    return ClusteringResponse(
      **kmeans(request.points, request.clusters, request.iterations, request.seed)
    )

  @staticmethod
  def bivariate_normal(request: BivariateNormalRequest) -> BivariateNormalResponse:
    """
    Describe a bivariate normal with its density, ellipses and marginals.

    Args:
      request (BivariateNormalRequest): The means, spreads and correlation.

    Returns:
      BivariateNormalResponse: Everything the panel draws.
    """
    return BivariateNormalResponse(
      **bivariate_normal(
        request.mean_x,
        request.mean_y,
        request.std_x,
        request.std_y,
        request.correlation,
        request.samples,
        request.conditional_x,
        request.seed,
      )
    )

  @staticmethod
  def b_tree(request: BTreeRequest) -> BTreeResponse:
    """
    Insert keys into a B-tree and return its nodes laid out for drawing.

    Args:
      request (BTreeRequest): The keys, the degree and a key to look up.

    Returns:
      BTreeResponse: The nodes, the splits and the search path.
    """
    return BTreeResponse(**b_tree(request.keys, request.degree, request.search_for))

  @staticmethod
  def bloom_filter(request: BloomFilterRequest) -> BloomFilterResponse:
    """
    Fill a Bloom filter and test it.

    Args:
      request (BloomFilterRequest): The items, queries and filter size.

    Returns:
      BloomFilterResponse: The bit array and the query verdicts.
    """
    return BloomFilterResponse(
      **bloom_filter(
        [str(value) for value in request.items],
        [str(value) for value in request.queries],
        request.bits,
        request.hashes,
      )
    )

  @staticmethod
  def quadtree(request: QuadtreeRequest) -> QuadtreeResponse:
    """
    Insert points into a quadtree and return every cell.

    Args:
      request (QuadtreeRequest): The points, the capacity and a query box.

    Returns:
      QuadtreeResponse: The cells and the range query result.
    """
    return QuadtreeResponse(
      **quadtree(request.points, request.capacity, request.query)
    )

  @staticmethod
  def skip_list(request: SkipListRequest) -> SkipListResponse:
    """
    Build a skip list and trace a search through its lanes.

    Args:
      request (SkipListRequest): The keys and the search target.

    Returns:
      SkipListResponse: The towers, the lanes and the trace.
    """
    return SkipListResponse(
      **skip_list(
        request.keys,
        request.probability,
        request.max_level,
        request.search_for,
        request.seed,
      )
    )

  @staticmethod
  def lru_cache(request: LruCacheRequest) -> LruCacheResponse:
    """
    Replay a read sequence through an LRU cache.

    Args:
      request (LruCacheRequest): The capacity and the accesses.

    Returns:
      LruCacheResponse: Every step and the hit statistics.
    """
    return LruCacheResponse(
      **lru_cache(request.capacity, [str(value) for value in request.accesses])
    )

  @staticmethod
  def open_addressing(request: OpenAddressingRequest) -> OpenAddressingResponse:
    """
    Fill a hash table with open addressing and count the probes.

    Args:
      request (OpenAddressingRequest): The keys, the size and the probe rule.

    Returns:
      OpenAddressingResponse: The table and every probe trail.
    """
    return OpenAddressingResponse(
      **open_addressing(
        [int(value) for value in request.keys],
        request.size,
        request.probe,
        [int(value) for value in request.lookups],
      )
    )

  @staticmethod
  def waterfall(request: WaterfallRequest) -> WaterfallResponse:
    """
    Turn contributions into floating bars with a running total.

    Args:
      request (WaterfallRequest): The steps and where the total starts.

    Returns:
      WaterfallResponse: Every bar with its base and top.
    """
    return WaterfallResponse(
      **waterfall(
        request.labels,
        request.values,
        request.totals,
        request.start_label,
        request.start_value,
      )
    )

  @staticmethod
  def chord_diagram(request: ChordRequest) -> ChordResponse:
    """
    Lay out a chord diagram as arcs with ribbons between them.

    Args:
      request (ChordRequest): The groups and the flow matrix.

    Returns:
      ChordResponse: The arcs and the ribbons.
    """
    return ChordResponse(
      **chord_layout(request.names, request.matrix, request.padding, request.sort_groups)
    )

  @staticmethod
  def parallel_coordinates(
    request: ParallelCoordinatesRequest,
  ) -> ParallelCoordinatesResponse:
    """
    Scale a table onto one axis per column.

    Args:
      request (ParallelCoordinatesRequest): The axes and the rows.

    Returns:
      ParallelCoordinatesResponse: The axes and the scaled records.
    """
    return ParallelCoordinatesResponse(
      **parallel_coordinates(
        request.axes,
        request.rows,
        request.labels,
        request.color_by,
        request.invert,
      )
    )

  @staticmethod
  def calendar_heatmap(request: CalendarHeatmapRequest) -> CalendarHeatmapResponse:
    """
    Place dated values on a week by weekday grid.

    Args:
      request (CalendarHeatmapRequest): The dates and their values.

    Returns:
      CalendarHeatmapResponse: The placed cells and the colour breaks.
    """
    return CalendarHeatmapResponse(
      **calendar_heatmap(
        request.dates,
        request.values,
        request.week_start,
        request.scheme,
        request.bins,
      )
    )

  @staticmethod
  def choropleth(request: ChoroplethRequest) -> ChoroplethResponse:
    """
    Classify a value per region for a map.

    Args:
      request (ChoroplethRequest): The regions, values and class scheme.

    Returns:
      ChoroplethResponse: Each region with its class and the legend breaks.
    """
    return ChoroplethResponse(
      **choropleth(
        request.regions, request.values, request.scheme, request.bins, request.atlas
      )
    )

  @staticmethod
  def topological_sort(request: TopologicalRequest) -> TopologicalResponse:
    """
    Order a directed graph with Kahn's algorithm, step by step.

    Args:
      request (TopologicalRequest): The edges and any isolated vertices.

    Returns:
      TopologicalResponse: The order, every removal and any cycle found.
    """
    edges = [(edge.source, edge.target) for edge in request.edges]

    return TopologicalResponse(**topological_steps(edges, request.nodes))

  @staticmethod
  def survival(request: SurvivalRequest) -> SurvivalResponse:
    """
    Estimate survival over time with Kaplan-Meier.

    Args:
      request (SurvivalRequest): The times, event flags and any groups.

    Returns:
      SurvivalResponse: One curve per group and the log rank comparison.
    """
    return SurvivalResponse(
      **kaplan_meier(request.times, request.events, request.groups, request.confidence)
    )

  @staticmethod
  def control_chart(request: ControlChartRequest) -> ControlChartResponse:
    """
    Build an individuals control chart with its limits and violations.

    Args:
      request (ControlChartRequest): The measurements in order.

    Returns:
      ControlChartResponse: The chart, its limits and every rule broken.
    """
    return ControlChartResponse(
      **control_chart(request.values, request.labels, request.target)
    )

  @staticmethod
  def diagnostics(request: DiagnosticsRequest) -> DiagnosticsResponse:
    """
    Fit a line and return the four plots that test whether it holds.

    Args:
      request (DiagnosticsRequest): The predictor and the response.

    Returns:
      DiagnosticsResponse: The fit and its diagnostic series.
    """
    return DiagnosticsResponse(**regression_diagnostics(request.x, request.y))

  @staticmethod
  def candlestick(request: CandlestickRequest) -> CandlestickResponse:
    """
    Shape price bars with their moving averages.

    Args:
      request (CandlestickRequest): The open, high, low and close series.

    Returns:
      CandlestickResponse: The bars, the averages and the summary.
    """
    return CandlestickResponse(
      **candlestick(
        request.labels,
        request.opens,
        request.highs,
        request.lows,
        request.closes,
        request.volumes,
        request.averages,
      )
    )

  @staticmethod
  def funnel(request: FunnelRequest) -> FunnelResponse:
    """
    Turn stage counts into a funnel with its drop off.

    Args:
      request (FunnelRequest): The stage names and counts.

    Returns:
      FunnelResponse: Each stage with both conversion rates.
    """
    return FunnelResponse(**funnel(request.labels, request.counts))

  @staticmethod
  def sunburst(request: SunburstRequest) -> SunburstResponse:
    """
    Lay a hierarchy out as nested rings.

    Args:
      request (SunburstRequest): The roots of the hierarchy.

    Returns:
      SunburstResponse: Every slice with its ring and angles.
    """
    return SunburstResponse(**sunburst(request.items))

  @staticmethod
  def avl(request: AvlRequest) -> AvlResponse:
    """
    Insert keys into an AVL tree, recording every rotation.

    Args:
      request (AvlRequest): The keys to insert in order.

    Returns:
      AvlResponse: Every snapshot and the rotation log.
    """
    return AvlResponse(**avl_tree(request.keys))
