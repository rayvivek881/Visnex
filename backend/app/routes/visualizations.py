from fastapi import APIRouter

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
  return VisualizationService.function_plot(payload)


@router.post("/parametric", response_model=ParametricResponse)
def parametric(payload: ParametricRequest) -> ParametricResponse:
  """
  Trace a parametric or polar curve.

  Args:
    payload (ParametricRequest): The request body.

  Returns:
    ParametricResponse: The computed result.
  """
  return VisualizationService.parametric(payload)


@router.post("/grid", response_model=GridResponse)
def grid(payload: GridRequest) -> GridResponse:
  """
  Evaluate a scalar field over a grid, for implicit curves, regions and heatmaps.

  Args:
    payload (GridRequest): The request body.

  Returns:
    GridResponse: The computed result.
  """
  return VisualizationService.grid(payload)


@router.post("/field", response_model=FieldResponse)
def field(payload: FieldRequest) -> FieldResponse:
  """
  Sample a vector field.

  Args:
    payload (FieldRequest): The request body.

  Returns:
    FieldResponse: The computed result.
  """
  return VisualizationService.field(payload)


@router.post("/area-tangent", response_model=AreaTangentResponse)
def area_tangent(payload: AreaTangentRequest) -> AreaTangentResponse:
  """
  Sample a curve with its shaded area and tangent line.

  Args:
    payload (AreaTangentRequest): The request body.

  Returns:
    AreaTangentResponse: The computed result.
  """
  return VisualizationService.area_tangent(payload)


@router.post("/sequence", response_model=SequenceResponse)
def sequence(payload: SequenceRequest) -> SequenceResponse:
  """
  Evaluate a sequence and its partial sums.

  Args:
    payload (SequenceRequest): The request body.

  Returns:
    SequenceResponse: The computed result.
  """
  return VisualizationService.sequence(payload)


@router.post("/distribution", response_model=DistributionResponse)
def distribution(payload: DistributionRequest) -> DistributionResponse:
  """
  Sample a probability distribution.

  Args:
    payload (DistributionRequest): The request body.

  Returns:
    DistributionResponse: The computed result.
  """
  return VisualizationService.distribution(payload)


@router.post("/binomial-normal", response_model=BinomialNormalResponse)
def binomial_normal(payload: BinomialNormalRequest) -> BinomialNormalResponse:
  """
  Compare a binomial distribution with its normal approximation.

  Args:
    payload (BinomialNormalRequest): The request body.

  Returns:
    BinomialNormalResponse: The computed result.
  """
  return VisualizationService.binomial_normal(payload)


@router.post("/regression", response_model=RegressionResponse)
def regression(payload: RegressionRequest) -> RegressionResponse:
  """
  Fit a least squares line to a set of points.

  Args:
    payload (RegressionRequest): The request body.

  Returns:
    RegressionResponse: The computed result.
  """
  return VisualizationService.regression(payload)


@router.post("/summary", response_model=SummaryResponse)
def summary(payload: SummaryRequest) -> SummaryResponse:
  """
  Build histogram bins and the five number summary.

  Args:
    payload (SummaryRequest): The request body.

  Returns:
    SummaryResponse: The computed result.
  """
  return VisualizationService.summary(payload)


@router.post("/random-walk", response_model=RandomWalkResponse)
def random_walk(payload: RandomWalkRequest) -> RandomWalkResponse:
  """
  Simulate a random walk.

  Args:
    payload (RandomWalkRequest): The request body.

  Returns:
    RandomWalkResponse: The computed result.
  """
  return VisualizationService.walk(payload)


@router.post("/markov", response_model=MarkovResponse)
def markov(payload: MarkovRequest) -> MarkovResponse:
  """
  Find a Markov chain's long run distribution.

  Args:
    payload (MarkovRequest): The request body.

  Returns:
    MarkovResponse: The computed result.
  """
  return VisualizationService.markov(payload)


@router.post("/central-limit", response_model=CentralLimitResponse)
def central_limit(payload: CentralLimitRequest) -> CentralLimitResponse:
  """
  Compute the central limit view.

  Args:
    payload (CentralLimitRequest): The request body.

  Returns:
    CentralLimitResponse: The computed result.
  """
  return VisualizationService.central_limit_demo(payload)


@router.post("/hypothesis-test", response_model=HypothesisTestResponse)
def hypothesis_test(payload: HypothesisTestRequest) -> HypothesisTestResponse:
  """
  Compute the hypothesis test view.

  Args:
    payload (HypothesisTestRequest): The request body.

  Returns:
    HypothesisTestResponse: The computed result.
  """
  return VisualizationService.hypothesis(payload)


@router.post("/confidence-intervals", response_model=ConfidenceResponse)
def confidence_intervals(payload: ConfidenceRequest) -> ConfidenceResponse:
  """
  Compute the confidence intervals view.

  Args:
    payload (ConfidenceRequest): The request body.

  Returns:
    ConfidenceResponse: The computed result.
  """
  return VisualizationService.confidence(payload)


@router.post("/bayes-update", response_model=BayesResponse)
def bayes_update(payload: BayesRequest) -> BayesResponse:
  """
  Compute the bayes update view.

  Args:
    payload (BayesRequest): The request body.

  Returns:
    BayesResponse: The computed result.
  """
  return VisualizationService.bayes(payload)


@router.post("/law-of-large-numbers", response_model=LargeNumbersResponse)
def law_of_large_numbers(payload: LargeNumbersRequest) -> LargeNumbersResponse:
  """
  Compute the law of large numbers view.

  Args:
    payload (LargeNumbersRequest): The request body.

  Returns:
    LargeNumbersResponse: The computed result.
  """
  return VisualizationService.large_numbers(payload)


@router.post("/monte-carlo", response_model=MonteCarloResponse)
def monte_carlo(payload: MonteCarloRequest) -> MonteCarloResponse:
  """
  Compute the monte carlo view.

  Args:
    payload (MonteCarloRequest): The request body.

  Returns:
    MonteCarloResponse: The computed result.
  """
  return VisualizationService.monte_carlo_run(payload)


@router.post("/ecdf", response_model=EcdfResponse)
def ecdf(payload: EcdfRequest) -> EcdfResponse:
  """
  Compute the ecdf view.

  Args:
    payload (EcdfRequest): The request body.

  Returns:
    EcdfResponse: The computed result.
  """
  return VisualizationService.ecdf(payload)


@router.post("/quantile-plot", response_model=QuantileResponse)
def quantile_plot(payload: QuantileRequest) -> QuantileResponse:
  """
  Compute the quantile plot view.

  Args:
    payload (QuantileRequest): The request body.

  Returns:
    QuantileResponse: The computed result.
  """
  return VisualizationService.quantile(payload)


@router.post("/violin", response_model=ViolinResponse)
def violin(payload: ViolinRequest) -> ViolinResponse:
  """
  Compute the violin view.

  Args:
    payload (ViolinRequest): The request body.

  Returns:
    ViolinResponse: The computed result.
  """
  return VisualizationService.violin(payload)


@router.post("/poisson-process", response_model=PoissonProcessResponse)
def poisson_process(payload: PoissonProcessRequest) -> PoissonProcessResponse:
  """
  Compute the poisson process view.

  Args:
    payload (PoissonProcessRequest): The request body.

  Returns:
    PoissonProcessResponse: The computed result.
  """
  return VisualizationService.poisson_run(payload)


@router.post("/joint-distribution", response_model=JointResponse)
def joint_distribution(payload: JointRequest) -> JointResponse:
  """
  Compute the joint distribution view.

  Args:
    payload (JointRequest): The request body.

  Returns:
    JointResponse: The computed result.
  """
  return VisualizationService.joint(payload)


@router.post("/conditional-table", response_model=ConditionalResponse)
def conditional_table(payload: ConditionalRequest) -> ConditionalResponse:
  """
  Compute the conditional table view.

  Args:
    payload (ConditionalRequest): The request body.

  Returns:
    ConditionalResponse: The computed result.
  """
  return VisualizationService.conditional(payload)


@router.post("/slope-field", response_model=SlopeFieldResponse)
def slope_field(payload: SlopeFieldRequest) -> SlopeFieldResponse:
  """
  Sample a direction field for dy/dx and trace solutions through it.

  Args:
    payload (SlopeFieldRequest): The derivative, the view and start points.

  Returns:
    SlopeFieldResponse: The slope marks and solution curves.
  """
  return VisualizationService.slope_field(payload)


@router.post("/taylor", response_model=TaylorResponse)
def taylor(payload: TaylorRequest) -> TaylorResponse:
  """
  Expand a function as Taylor polynomials of rising degree.

  Args:
    payload (TaylorRequest): The request body.

  Returns:
    TaylorResponse: The computed result.
  """
  return VisualizationService.taylor(payload)


@router.post("/riemann", response_model=RiemannResponse)
def riemann(payload: RiemannRequest) -> RiemannResponse:
  """
  Build Riemann rectangles for several partition sizes.

  Args:
    payload (RiemannRequest): The request body.

  Returns:
    RiemannResponse: The computed result.
  """
  return VisualizationService.riemann(payload)


@router.post("/newton", response_model=NewtonResponse)
def newton(payload: NewtonRequest) -> NewtonResponse:
  """
  Trace Newton's method from a starting guess.

  Args:
    payload (NewtonRequest): The request body.

  Returns:
    NewtonResponse: The computed result.
  """
  return VisualizationService.newton(payload)


@router.post("/fourier", response_model=FourierResponse)
def fourier(payload: FourierRequest) -> FourierResponse:
  """
  Build Fourier partial sums for a function over one period.

  Args:
    payload (FourierRequest): The request body.

  Returns:
    FourierResponse: The computed result.
  """
  return VisualizationService.fourier(payload)


@router.post("/eigen", response_model=EigenResponse)
def eigen(payload: EigenRequest) -> EigenResponse:
  """
  Find how a two by two matrix stretches the plane.

  Args:
    payload (EigenRequest): The request body.

  Returns:
    EigenResponse: The computed result.
  """
  return VisualizationService.eigen(payload)


@router.post("/linear-program", response_model=LinearProgramResponse)
def linear_program(payload: LinearProgramRequest) -> LinearProgramResponse:
  """
  Solve a two variable linear program and describe its region.

  Args:
    payload (LinearProgramRequest): The request body.

  Returns:
    LinearProgramResponse: The computed result.
  """
  return VisualizationService.linear_program(payload)


@router.post("/sorting", response_model=SortStepsResponse)
def sorting(payload: SortStepsRequest) -> SortStepsResponse:
  """
  Record every comparison and swap a sorting algorithm makes.

  Args:
    payload (SortStepsRequest): The request body.

  Returns:
    SortStepsResponse: The computed result.
  """
  return VisualizationService.sorting(payload)


@router.post("/binary-search", response_model=BinarySearchResponse)
def binary_search(payload: BinarySearchRequest) -> BinarySearchResponse:
  """
  Record each narrowing step of a binary search.

  Args:
    payload (BinarySearchRequest): The request body.

  Returns:
    BinarySearchResponse: The computed result.
  """
  return VisualizationService.binary_search(payload)


@router.post("/traversal", response_model=TraversalResponse)
def traversal(payload: TraversalRequest) -> TraversalResponse:
  """
  Walk a graph breadth first or depth first.

  Args:
    payload (TraversalRequest): The request body.

  Returns:
    TraversalResponse: The computed result.
  """
  return VisualizationService.traversal(payload)


@router.post("/mst", response_model=MstResponse)
def mst(payload: MstRequest) -> MstResponse:
  """
  Build a minimum spanning tree edge by edge.

  Args:
    payload (MstRequest): The request body.

  Returns:
    MstResponse: The computed result.
  """
  return VisualizationService.mst(payload)


@router.post("/huffman", response_model=HuffmanResponse)
def huffman(payload: HuffmanRequest) -> HuffmanResponse:
  """
  Build a Huffman tree and read the codes off it.

  Args:
    payload (HuffmanRequest): The request body.

  Returns:
    HuffmanResponse: The computed result.
  """
  return VisualizationService.huffman(payload)


@router.post("/surface", response_model=SurfaceResponse)
def surface(payload: SurfaceRequest) -> SurfaceResponse:
  """
  Sample a two variable expression for a 3D surface panel.

  Args:
    payload (SurfaceRequest): The expression and grid bounds.

  Returns:
    SurfaceResponse: The axis values and the height grid.
  """
  return VisualizationService.surface(payload)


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
  return VisualizationService.shaded_probability(payload)


@router.post("/shortest-path", response_model=ShortestPathResponse)
def shortest_path(payload: ShortestPathRequest) -> ShortestPathResponse:
  """
  Resolve the cheapest route through a weighted graph.

  Args:
    payload (ShortestPathRequest): The edges and the two endpoints.

  Returns:
    ShortestPathResponse: The path and its cost.
  """
  return VisualizationService.shortest_path(payload)


@router.post("/trie", response_model=TrieResponse)
def trie(payload: TrieRequest) -> TrieResponse:
  """
  Build the node list for a trie panel.

  Args:
    payload (TrieRequest): The words and the prefix to highlight.

  Returns:
    TrieResponse: The flat node list and any prefix matches.
  """
  return VisualizationService.trie(payload)
