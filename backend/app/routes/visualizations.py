from fastapi import APIRouter

from app.core.server_cache import cached
from app.services.visualization import VisualizationService
from app.utilities.structures import *

router = APIRouter()


@router.post("/function-plot", response_model=FunctionPlotResponse)
def function_plot(payload: FunctionPlotRequest) -> FunctionPlotResponse:
  """
  Sample one or more expressions for a 2D function panel.

  Args:
    payload (FunctionPlotRequest): The expressions and viewport.

  Returns:
    FunctionPlotResponse: One series per expression.
  """
  return cached("function-plot", payload, VisualizationService.function_plot)


@router.post("/parametric", response_model=ParametricResponse)
def parametric(payload: ParametricRequest) -> ParametricResponse:
  """
  Trace a parametric or polar curve.

  Args:
    payload (ParametricRequest): The request body.

  Returns:
    ParametricResponse: The computed result.
  """
  return cached("parametric", payload, VisualizationService.parametric)


@router.post("/grid", response_model=GridResponse)
def grid(payload: GridRequest) -> GridResponse:
  """
  Evaluate a scalar field over a grid, for implicit curves, regions and heatmaps.

  Args:
    payload (GridRequest): The request body.

  Returns:
    GridResponse: The computed result.
  """
  return cached("grid", payload, VisualizationService.grid)


@router.post("/field", response_model=FieldResponse)
def field(payload: FieldRequest) -> FieldResponse:
  """
  Sample a vector field.

  Args:
    payload (FieldRequest): The request body.

  Returns:
    FieldResponse: The computed result.
  """
  return cached("field", payload, VisualizationService.field)


@router.post("/area-tangent", response_model=AreaTangentResponse)
def area_tangent(payload: AreaTangentRequest) -> AreaTangentResponse:
  """
  Sample a curve with its shaded area and tangent line.

  Args:
    payload (AreaTangentRequest): The request body.

  Returns:
    AreaTangentResponse: The computed result.
  """
  return cached("area-tangent", payload, VisualizationService.area_tangent)


@router.post("/sequence", response_model=SequenceResponse)
def sequence(payload: SequenceRequest) -> SequenceResponse:
  """
  Evaluate a sequence and its partial sums.

  Args:
    payload (SequenceRequest): The request body.

  Returns:
    SequenceResponse: The computed result.
  """
  return cached("sequence", payload, VisualizationService.sequence)


@router.post("/distribution", response_model=DistributionResponse)
def distribution(payload: DistributionRequest) -> DistributionResponse:
  """
  Sample a probability distribution.

  Args:
    payload (DistributionRequest): The request body.

  Returns:
    DistributionResponse: The computed result.
  """
  return cached("distribution", payload, VisualizationService.distribution)


@router.post("/binomial-normal", response_model=BinomialNormalResponse)
def binomial_normal(payload: BinomialNormalRequest) -> BinomialNormalResponse:
  """
  Compare a binomial distribution with its normal approximation.

  Args:
    payload (BinomialNormalRequest): The request body.

  Returns:
    BinomialNormalResponse: The computed result.
  """
  return cached("binomial-normal", payload, VisualizationService.binomial_normal)


@router.post("/regression", response_model=RegressionResponse)
def regression(payload: RegressionRequest) -> RegressionResponse:
  """
  Fit a least squares line to a set of points.

  Args:
    payload (RegressionRequest): The request body.

  Returns:
    RegressionResponse: The computed result.
  """
  return cached("regression", payload, VisualizationService.regression)


@router.post("/summary", response_model=SummaryResponse)
def summary(payload: SummaryRequest) -> SummaryResponse:
  """
  Build histogram bins and the five number summary.

  Args:
    payload (SummaryRequest): The request body.

  Returns:
    SummaryResponse: The computed result.
  """
  return cached("summary", payload, VisualizationService.summary)


@router.post("/random-walk", response_model=RandomWalkResponse)
def random_walk(payload: RandomWalkRequest) -> RandomWalkResponse:
  """
  Simulate a random walk.

  Args:
    payload (RandomWalkRequest): The request body.

  Returns:
    RandomWalkResponse: The computed result.
  """
  return cached("random-walk", payload, VisualizationService.walk)


@router.post("/markov", response_model=MarkovResponse)
def markov(payload: MarkovRequest) -> MarkovResponse:
  """
  Find a Markov chain's long run distribution.

  Args:
    payload (MarkovRequest): The request body.

  Returns:
    MarkovResponse: The computed result.
  """
  return cached("markov", payload, VisualizationService.markov)


@router.post("/central-limit", response_model=CentralLimitResponse)
def central_limit(payload: CentralLimitRequest) -> CentralLimitResponse:
  """
  Compute the central limit view.

  Args:
    payload (CentralLimitRequest): The request body.

  Returns:
    CentralLimitResponse: The computed result.
  """
  return cached("central-limit", payload, VisualizationService.central_limit_demo)


@router.post("/hypothesis-test", response_model=HypothesisTestResponse)
def hypothesis_test(payload: HypothesisTestRequest) -> HypothesisTestResponse:
  """
  Compute the hypothesis test view.

  Args:
    payload (HypothesisTestRequest): The request body.

  Returns:
    HypothesisTestResponse: The computed result.
  """
  return cached("hypothesis-test", payload, VisualizationService.hypothesis)


@router.post("/confidence-intervals", response_model=ConfidenceResponse)
def confidence_intervals(payload: ConfidenceRequest) -> ConfidenceResponse:
  """
  Compute the confidence intervals view.

  Args:
    payload (ConfidenceRequest): The request body.

  Returns:
    ConfidenceResponse: The computed result.
  """
  return cached("confidence-intervals", payload, VisualizationService.confidence)


@router.post("/bayes-update", response_model=BayesResponse)
def bayes_update(payload: BayesRequest) -> BayesResponse:
  """
  Compute the bayes update view.

  Args:
    payload (BayesRequest): The request body.

  Returns:
    BayesResponse: The computed result.
  """
  return cached("bayes-update", payload, VisualizationService.bayes)


@router.post("/law-of-large-numbers", response_model=LargeNumbersResponse)
def law_of_large_numbers(payload: LargeNumbersRequest) -> LargeNumbersResponse:
  """
  Compute the law of large numbers view.

  Args:
    payload (LargeNumbersRequest): The request body.

  Returns:
    LargeNumbersResponse: The computed result.
  """
  return cached("law-of-large-numbers", payload, VisualizationService.large_numbers)


@router.post("/monte-carlo", response_model=MonteCarloResponse)
def monte_carlo(payload: MonteCarloRequest) -> MonteCarloResponse:
  """
  Compute the monte carlo view.

  Args:
    payload (MonteCarloRequest): The request body.

  Returns:
    MonteCarloResponse: The computed result.
  """
  return cached("monte-carlo", payload, VisualizationService.monte_carlo_run)


@router.post("/ecdf", response_model=EcdfResponse)
def ecdf(payload: EcdfRequest) -> EcdfResponse:
  """
  Compute the ecdf view.

  Args:
    payload (EcdfRequest): The request body.

  Returns:
    EcdfResponse: The computed result.
  """
  return cached("ecdf", payload, VisualizationService.ecdf)


@router.post("/quantile-plot", response_model=QuantileResponse)
def quantile_plot(payload: QuantileRequest) -> QuantileResponse:
  """
  Compute the quantile plot view.

  Args:
    payload (QuantileRequest): The request body.

  Returns:
    QuantileResponse: The computed result.
  """
  return cached("quantile-plot", payload, VisualizationService.quantile)


@router.post("/violin", response_model=ViolinResponse)
def violin(payload: ViolinRequest) -> ViolinResponse:
  """
  Compute the violin view.

  Args:
    payload (ViolinRequest): The request body.

  Returns:
    ViolinResponse: The computed result.
  """
  return cached("violin", payload, VisualizationService.violin)


@router.post("/poisson-process", response_model=PoissonProcessResponse)
def poisson_process(payload: PoissonProcessRequest) -> PoissonProcessResponse:
  """
  Compute the poisson process view.

  Args:
    payload (PoissonProcessRequest): The request body.

  Returns:
    PoissonProcessResponse: The computed result.
  """
  return cached("poisson-process", payload, VisualizationService.poisson_run)


@router.post("/joint-distribution", response_model=JointResponse)
def joint_distribution(payload: JointRequest) -> JointResponse:
  """
  Compute the joint distribution view.

  Args:
    payload (JointRequest): The request body.

  Returns:
    JointResponse: The computed result.
  """
  return cached("joint-distribution", payload, VisualizationService.joint)


@router.post("/conditional-table", response_model=ConditionalResponse)
def conditional_table(payload: ConditionalRequest) -> ConditionalResponse:
  """
  Compute the conditional table view.

  Args:
    payload (ConditionalRequest): The request body.

  Returns:
    ConditionalResponse: The computed result.
  """
  return cached("conditional-table", payload, VisualizationService.conditional)


@router.post("/slope-field", response_model=SlopeFieldResponse)
def slope_field(payload: SlopeFieldRequest) -> SlopeFieldResponse:
  """
  Sample a direction field for dy/dx and trace solutions through it.

  Args:
    payload (SlopeFieldRequest): The derivative, the view and start points.

  Returns:
    SlopeFieldResponse: The slope marks and solution curves.
  """
  return cached("slope-field", payload, VisualizationService.slope_field)


@router.post("/taylor", response_model=TaylorResponse)
def taylor(payload: TaylorRequest) -> TaylorResponse:
  """
  Expand a function as Taylor polynomials of rising degree.

  Args:
    payload (TaylorRequest): The request body.

  Returns:
    TaylorResponse: The computed result.
  """
  return cached("taylor", payload, VisualizationService.taylor)


@router.post("/riemann", response_model=RiemannResponse)
def riemann(payload: RiemannRequest) -> RiemannResponse:
  """
  Build Riemann rectangles for several partition sizes.

  Args:
    payload (RiemannRequest): The request body.

  Returns:
    RiemannResponse: The computed result.
  """
  return cached("riemann", payload, VisualizationService.riemann)


@router.post("/newton", response_model=NewtonResponse)
def newton(payload: NewtonRequest) -> NewtonResponse:
  """
  Trace Newton's method from a starting guess.

  Args:
    payload (NewtonRequest): The request body.

  Returns:
    NewtonResponse: The computed result.
  """
  return cached("newton", payload, VisualizationService.newton)


@router.post("/fourier", response_model=FourierResponse)
def fourier(payload: FourierRequest) -> FourierResponse:
  """
  Build Fourier partial sums for a function over one period.

  Args:
    payload (FourierRequest): The request body.

  Returns:
    FourierResponse: The computed result.
  """
  return cached("fourier", payload, VisualizationService.fourier)


@router.post("/eigen", response_model=EigenResponse)
def eigen(payload: EigenRequest) -> EigenResponse:
  """
  Find how a two by two matrix stretches the plane.

  Args:
    payload (EigenRequest): The request body.

  Returns:
    EigenResponse: The computed result.
  """
  return cached("eigen", payload, VisualizationService.eigen)


@router.post("/linear-program", response_model=LinearProgramResponse)
def linear_program(payload: LinearProgramRequest) -> LinearProgramResponse:
  """
  Solve a two variable linear program and describe its region.

  Args:
    payload (LinearProgramRequest): The request body.

  Returns:
    LinearProgramResponse: The computed result.
  """
  return cached("linear-program", payload, VisualizationService.linear_program)


@router.post("/sorting", response_model=SortStepsResponse)
def sorting(payload: SortStepsRequest) -> SortStepsResponse:
  """
  Record every comparison and swap a sorting algorithm makes.

  Args:
    payload (SortStepsRequest): The request body.

  Returns:
    SortStepsResponse: The computed result.
  """
  return cached("sorting", payload, VisualizationService.sorting)


@router.post("/binary-search", response_model=BinarySearchResponse)
def binary_search(payload: BinarySearchRequest) -> BinarySearchResponse:
  """
  Record each narrowing step of a binary search.

  Args:
    payload (BinarySearchRequest): The request body.

  Returns:
    BinarySearchResponse: The computed result.
  """
  return cached("binary-search", payload, VisualizationService.binary_search)


@router.post("/traversal", response_model=TraversalResponse)
def traversal(payload: TraversalRequest) -> TraversalResponse:
  """
  Walk a graph breadth first or depth first.

  Args:
    payload (TraversalRequest): The request body.

  Returns:
    TraversalResponse: The computed result.
  """
  return cached("traversal", payload, VisualizationService.traversal)


@router.post("/mst", response_model=MstResponse)
def mst(payload: MstRequest) -> MstResponse:
  """
  Build a minimum spanning tree edge by edge.

  Args:
    payload (MstRequest): The request body.

  Returns:
    MstResponse: The computed result.
  """
  return cached("mst", payload, VisualizationService.mst)


@router.post("/huffman", response_model=HuffmanResponse)
def huffman(payload: HuffmanRequest) -> HuffmanResponse:
  """
  Build a Huffman tree and read the codes off it.

  Args:
    payload (HuffmanRequest): The request body.

  Returns:
    HuffmanResponse: The computed result.
  """
  return cached("huffman", payload, VisualizationService.huffman)


@router.post("/surface", response_model=SurfaceResponse)
def surface(payload: SurfaceRequest) -> SurfaceResponse:
  """
  Sample a two variable expression for a 3D surface panel.

  Args:
    payload (SurfaceRequest): The expression and grid bounds.

  Returns:
    SurfaceResponse: The axis values and the height grid.
  """
  return cached("surface", payload, VisualizationService.surface)


@router.post("/shaded-probability", response_model=ShadedProbabilityResponse)
def shaded_probability(
  payload: ShadedProbabilityRequest,
) -> ShadedProbabilityResponse:
  """
  Build the curve and shaded area for a probability panel.

  Args:
    payload (ShadedProbabilityRequest): The distribution and bounds.

  Returns:
    ShadedProbabilityResponse: The sampled curve and its probability.
  """
  return cached("shaded-probability", payload, VisualizationService.shaded_probability)


@router.post("/shortest-path", response_model=ShortestPathResponse)
def shortest_path(payload: ShortestPathRequest) -> ShortestPathResponse:
  """
  Resolve the cheapest route through a weighted graph.

  Args:
    payload (ShortestPathRequest): The edges and the two endpoints.

  Returns:
    ShortestPathResponse: The path and its cost.
  """
  return cached("shortest-path", payload, VisualizationService.shortest_path)


@router.post("/trie", response_model=TrieResponse)
def trie(payload: TrieRequest) -> TrieResponse:
  """
  Build the node list for a trie panel.

  Args:
    payload (TrieRequest): The words and the prefix to highlight.

  Returns:
    TrieResponse: The flat node list and any prefix matches.
  """
  return cached("trie", payload, VisualizationService.trie)

@router.post("/fractal", response_model=FractalResponse)
def fractal(payload: FractalRequest) -> FractalResponse:
  """
  Render the escape field of a Mandelbrot or Julia set.

  Args:
    payload (FractalRequest): The viewport and iteration budget.

  Returns:
    FractalResponse: The packed escape raster.
  """
  return cached("fractal", payload, VisualizationService.fractal)

@router.post("/bifurcation", response_model=BifurcationResponse)
def bifurcation(payload: BifurcationRequest) -> BifurcationResponse:
  """
  Sweep a one dimensional map and return its attractor.

  Args:
    payload (BifurcationRequest): The map and the parameter range.

  Returns:
    BifurcationResponse: The density raster and the highlighted orbit.
  """
  return cached("bifurcation", payload, VisualizationService.bifurcation)

@router.post("/phase-portrait", response_model=PhasePortraitResponse)
def phase_portrait(payload: PhasePortraitRequest) -> PhasePortraitResponse:
  """
  Sample a planar system with nullclines, fixed points and trajectories.

  Args:
    payload (PhasePortraitRequest): The two derivatives and the viewport.

  Returns:
    PhasePortraitResponse: The field and everything drawn over it.
  """
  return cached("phase-portrait", payload, VisualizationService.phase_portrait)

@router.post("/gradient-descent", response_model=GradientDescentResponse)
def gradient_descent(payload: GradientDescentRequest) -> GradientDescentResponse:
  """
  Walk gradient descent over a loss surface.

  Args:
    payload (GradientDescentRequest): The objective and the step settings.

  Returns:
    GradientDescentResponse: The surface and the path across it.
  """
  return cached("gradient-descent", payload, VisualizationService.gradient_descent)

@router.post("/decompose", response_model=DecomposeResponse)
def decompose(payload: DecomposeRequest) -> DecomposeResponse:
  """
  Split a series into trend, seasonal and residual parts.

  Args:
    payload (DecomposeRequest): The observations and the seasonal period.

  Returns:
    DecomposeResponse: The three components.
  """
  return cached("decompose", payload, VisualizationService.decompose)

@router.post("/autocorrelation", response_model=AutocorrelationResponse)
def autocorrelation(payload: AutocorrelationRequest) -> AutocorrelationResponse:
  """
  Compute the autocorrelation and partial autocorrelation of a series.

  Args:
    payload (AutocorrelationRequest): The observations and the lag budget.

  Returns:
    AutocorrelationResponse: Both sequences and the significance band.
  """
  return cached("autocorrelation", payload, VisualizationService.autocorrelation)

@router.post("/ab-test", response_model=AbTestResponse)
def ab_test(payload: AbTestRequest) -> AbTestResponse:
  """
  Compare two conversion rates.

  Args:
    payload (AbTestRequest): The counts from both arms.

  Returns:
    AbTestResponse: The test result and both posteriors.
  """
  return cached("ab-test", payload, VisualizationService.ab_test)

@router.post("/clustering", response_model=ClusteringResponse)
def clustering(payload: ClusteringRequest) -> ClusteringResponse:
  """
  Fit k-means and return every pass.

  Args:
    payload (ClusteringRequest): The points and the cluster count.

  Returns:
    ClusteringResponse: The history and the final assignment.
  """
  return cached("clustering", payload, VisualizationService.clustering)

@router.post("/bivariate-normal", response_model=BivariateNormalResponse)
def bivariate_normal(payload: BivariateNormalRequest) -> BivariateNormalResponse:
  """
  Describe a bivariate normal with its ellipses and marginals.

  Args:
    payload (BivariateNormalRequest): The means, spreads and correlation.

  Returns:
    BivariateNormalResponse: Everything the panel draws.
  """
  return cached("bivariate-normal", payload, VisualizationService.bivariate_normal)

@router.post("/b-tree", response_model=BTreeResponse)
def b_tree(payload: BTreeRequest) -> BTreeResponse:
  """
  Insert keys into a B-tree.

  Args:
    payload (BTreeRequest): The keys, the degree and a key to look up.

  Returns:
    BTreeResponse: The nodes, the splits and the search path.
  """
  return cached("b-tree", payload, VisualizationService.b_tree)

@router.post("/bloom-filter", response_model=BloomFilterResponse)
def bloom_filter(payload: BloomFilterRequest) -> BloomFilterResponse:
  """
  Fill a Bloom filter and test it.

  Args:
    payload (BloomFilterRequest): The items, queries and filter size.

  Returns:
    BloomFilterResponse: The bit array and the query verdicts.
  """
  return cached("bloom-filter", payload, VisualizationService.bloom_filter)

@router.post("/quadtree", response_model=QuadtreeResponse)
def quadtree(payload: QuadtreeRequest) -> QuadtreeResponse:
  """
  Insert points into a quadtree.

  Args:
    payload (QuadtreeRequest): The points, the capacity and a query box.

  Returns:
    QuadtreeResponse: The cells and the range query result.
  """
  return cached("quadtree", payload, VisualizationService.quadtree)

@router.post("/skip-list", response_model=SkipListResponse)
def skip_list(payload: SkipListRequest) -> SkipListResponse:
  """
  Build a skip list and trace a search.

  Args:
    payload (SkipListRequest): The keys and the search target.

  Returns:
    SkipListResponse: The towers, the lanes and the trace.
  """
  return cached("skip-list", payload, VisualizationService.skip_list)

@router.post("/lru-cache", response_model=LruCacheResponse)
def lru_cache(payload: LruCacheRequest) -> LruCacheResponse:
  """
  Replay a read sequence through an LRU cache.

  Args:
    payload (LruCacheRequest): The capacity and the accesses.

  Returns:
    LruCacheResponse: Every step and the hit statistics.
  """
  return cached("lru-cache", payload, VisualizationService.lru_cache)

@router.post("/open-addressing", response_model=OpenAddressingResponse)
def open_addressing(payload: OpenAddressingRequest) -> OpenAddressingResponse:
  """
  Fill a hash table with open addressing.

  Args:
    payload (OpenAddressingRequest): The keys, the size and the probe rule.

  Returns:
    OpenAddressingResponse: The table and every probe trail.
  """
  return cached("open-addressing", payload, VisualizationService.open_addressing)

@router.post("/waterfall", response_model=WaterfallResponse)
def waterfall(payload: WaterfallRequest) -> WaterfallResponse:
  """
  Turn contributions into floating bars.

  Args:
    payload (WaterfallRequest): The steps and where the total starts.

  Returns:
    WaterfallResponse: Every bar with its base and top.
  """
  return cached("waterfall", payload, VisualizationService.waterfall)

@router.post("/chord", response_model=ChordResponse)
def chord(payload: ChordRequest) -> ChordResponse:
  """
  Lay out a chord diagram as arcs with ribbons.

  Args:
    payload (ChordRequest): The groups and the flow matrix.

  Returns:
    ChordResponse: The arcs and the ribbons.
  """
  return cached("chord", payload, VisualizationService.chord_diagram)

@router.post("/parallel-coordinates", response_model=ParallelCoordinatesResponse)
def parallel_coordinates(payload: ParallelCoordinatesRequest) -> ParallelCoordinatesResponse:
  """
  Scale a table onto one axis per column.

  Args:
    payload (ParallelCoordinatesRequest): The axes and the rows.

  Returns:
    ParallelCoordinatesResponse: The axes and the scaled records.
  """
  return cached("parallel-coordinates", payload, VisualizationService.parallel_coordinates)

@router.post("/calendar-heatmap", response_model=CalendarHeatmapResponse)
def calendar_heatmap(payload: CalendarHeatmapRequest) -> CalendarHeatmapResponse:
  """
  Place dated values on a week by weekday grid.

  Args:
    payload (CalendarHeatmapRequest): The dates and their values.

  Returns:
    CalendarHeatmapResponse: The placed cells and the colour breaks.
  """
  return cached("calendar-heatmap", payload, VisualizationService.calendar_heatmap)

@router.post("/choropleth", response_model=ChoroplethResponse)
def choropleth(payload: ChoroplethRequest) -> ChoroplethResponse:
  """
  Classify a value per region for a map.

  Args:
    payload (ChoroplethRequest): The regions, values and class scheme.

  Returns:
    ChoroplethResponse: Each region with its class and the legend breaks.
  """
  return cached("choropleth", payload, VisualizationService.choropleth)


@router.post("/topological", response_model=TopologicalResponse)
def topological(payload: TopologicalRequest) -> TopologicalResponse:
  """
  Order a directed graph with Kahn's algorithm.

  Args:
    payload (TopologicalRequest): The edges and any isolated vertices.

  Returns:
    TopologicalResponse: The order, every removal and any cycle found.
  """
  return cached("topological", payload, VisualizationService.topological_sort)

@router.post("/survival", response_model=SurvivalResponse)
def survival(payload: SurvivalRequest) -> SurvivalResponse:
  """
  Estimate survival over time with Kaplan-Meier.

  Args:
    payload (SurvivalRequest): The times, event flags and any groups.

  Returns:
    SurvivalResponse: One curve per group and the log rank comparison.
  """
  return cached("survival", payload, VisualizationService.survival)

@router.post("/control-chart", response_model=ControlChartResponse)
def control_chart(payload: ControlChartRequest) -> ControlChartResponse:
  """
  Build an individuals control chart.

  Args:
    payload (ControlChartRequest): The measurements in order.

  Returns:
    ControlChartResponse: The chart, its limits and every rule broken.
  """
  return cached("control-chart", payload, VisualizationService.control_chart)

@router.post("/diagnostics", response_model=DiagnosticsResponse)
def diagnostics(payload: DiagnosticsRequest) -> DiagnosticsResponse:
  """
  Fit a line and test whether it holds.

  Args:
    payload (DiagnosticsRequest): The predictor and the response.

  Returns:
    DiagnosticsResponse: The fit and its diagnostic series.
  """
  return cached("diagnostics", payload, VisualizationService.diagnostics)

@router.post("/candlestick", response_model=CandlestickResponse)
def candlestick(payload: CandlestickRequest) -> CandlestickResponse:
  """
  Shape price bars with their moving averages.

  Args:
    payload (CandlestickRequest): The open, high, low and close series.

  Returns:
    CandlestickResponse: The bars, the averages and the summary.
  """
  return cached("candlestick", payload, VisualizationService.candlestick)

@router.post("/funnel", response_model=FunnelResponse)
def funnel(payload: FunnelRequest) -> FunnelResponse:
  """
  Turn stage counts into a funnel.

  Args:
    payload (FunnelRequest): The stage names and counts.

  Returns:
    FunnelResponse: Each stage with both conversion rates.
  """
  return cached("funnel", payload, VisualizationService.funnel)

@router.post("/sunburst", response_model=SunburstResponse)
def sunburst(payload: SunburstRequest) -> SunburstResponse:
  """
  Lay a hierarchy out as nested rings.

  Args:
    payload (SunburstRequest): The roots of the hierarchy.

  Returns:
    SunburstResponse: Every slice with its ring and angles.
  """
  return cached("sunburst", payload, VisualizationService.sunburst)

@router.post("/avl", response_model=AvlResponse)
def avl(payload: AvlRequest) -> AvlResponse:
  """
  Insert keys into an AVL tree, recording every rotation.

  Args:
    payload (AvlRequest): The keys to insert in order.

  Returns:
    AvlResponse: Every snapshot and the rotation log.
  """
  return cached("avl", payload, VisualizationService.avl)
