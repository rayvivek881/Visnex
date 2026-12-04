from datetime import datetime
from typing import Any, Dict, List, Optional, Union

from pydantic import BaseModel, Field

from app.core.config import ChatConfig, EngineConfig
from app.utilities.enums import LayoutKind, MessageRole, ScreenType, TurnStatus


class CacheData(BaseModel):
  data: Any
  timestamp: datetime


class PanelSlot(BaseModel):
  panel_key: str
  width_percent: float = 100.0
  height_percent: float = 100.0


class LayoutSpec(BaseModel):
  kind: LayoutKind = LayoutKind.SINGLE
  slots: List[PanelSlot] = []


class Panel(BaseModel):
  panel_key: str
  screen_type: ScreenType
  title: str
  subtitle: Optional[str] = None
  params: Dict[str, Any] = {}
  variants: List[str] = []
  active_variant: Optional[str] = None
  column_start: int = 1
  row_start: int = 1
  column_span: int = 3
  row_span: int = 1


class TurnPlan(BaseModel):
  status: TurnStatus = TurnStatus.DRAWN
  reply: str = ""
  layout: LayoutSpec = LayoutSpec()
  panels: List[Panel] = []


class ChatMessage(BaseModel):
  message_uuid: str
  chat_uuid: str
  role: MessageRole
  content: str
  turn_plan: Optional[TurnPlan] = None
  created_at: Optional[datetime] = None


class ChatSummary(BaseModel):
  chat_uuid: str
  user_uuid: str
  title: Optional[str] = None
  created_at: Optional[datetime] = None
  updated_at: Optional[datetime] = None


class CreateChatRequest(BaseModel):
  title: Optional[str] = None


class SignupRequest(BaseModel):
  email: str
  password: str
  confirm_password: Optional[str] = None
  display_name: Optional[str] = None


class LoginRequest(BaseModel):
  email: str
  password: str


class UserProfile(BaseModel):
  user_uuid: str
  email: str
  display_name: Optional[str] = None
  plan: str = "free"


class AuthResponse(BaseModel):
  token: str
  refresh_token: str
  user: UserProfile


class RefreshRequest(BaseModel):
  refresh_token: str


class LogoutResponse(BaseModel):
  signed_out: bool


class SendMessageRequest(BaseModel):
  content: str = Field(min_length=1)
  viewport_width: int = 0
  viewport_height: int = 0


class SendMessageResponse(BaseModel):
  chat_uuid: str
  user_message: ChatMessage
  assistant_message: Optional[ChatMessage] = None
  cancelled: bool = False


class CancelResponse(BaseModel):
  chat_uuid: str
  cancelled: bool


class ChatHistoryResponse(BaseModel):
  chat: ChatSummary
  messages: List[ChatMessage] = []


class ScreenCatalogEntry(BaseModel):
  screen_type: ScreenType
  title: str
  group: str


class ScreenCatalogResponse(BaseModel):
  screens: List[ScreenCatalogEntry] = []


class Viewport(BaseModel):
  x_min: float = -10.0
  x_max: float = 10.0
  y_min: Optional[float] = None
  y_max: Optional[float] = None


class FunctionPlotRequest(BaseModel):
  expressions: List[str] = Field(min_length=1)
  viewport: Viewport = Viewport()
  points: int = EngineConfig.DEFAULT_SAMPLE_POINTS


class Series(BaseModel):
  label: str
  x: List[float] = []
  y: List[Optional[float]] = []


class FunctionPlotResponse(BaseModel):
  series: List[Series] = []
  viewport: Viewport


class ParametricRequest(BaseModel):
  x_expression: Optional[str] = None
  y_expression: Optional[str] = None
  r_expression: Optional[str] = None
  t_min: float = 0.0
  t_max: float = 6.283185307179586
  points: int = EngineConfig.DEFAULT_SAMPLE_POINTS


class ParametricResponse(BaseModel):
  t: List[float] = []
  x: List[Optional[float]] = []
  y: List[Optional[float]] = []
  r: List[Optional[float]] = []
  polar: bool = False


class GridRequest(BaseModel):
  expression: str
  x_min: float = -5.0
  x_max: float = 5.0
  y_min: float = -5.0
  y_max: float = 5.0
  resolution: int = 90
  levels: List[float] = []


class GridResponse(BaseModel):
  x: List[float] = []
  y: List[float] = []
  values: List[List[Optional[float]]] = []
  min: float = 0.0
  max: float = 0.0


class FieldRequest(BaseModel):
  u_expression: str
  v_expression: str
  x_min: float = -5.0
  x_max: float = 5.0
  y_min: float = -5.0
  y_max: float = 5.0
  density: int = 16


class FieldArrow(BaseModel):
  x: float
  y: float
  u: float
  v: float
  magnitude: float


class FieldResponse(BaseModel):
  arrows: List[FieldArrow] = []
  max_magnitude: float = 1.0


class AreaTangentRequest(BaseModel):
  expression: str
  x_min: float = -5.0
  x_max: float = 5.0
  area_from: Optional[float] = None
  area_to: Optional[float] = None
  tangent_at: Optional[float] = None
  points: int = EngineConfig.DEFAULT_SAMPLE_POINTS


class TangentLine(BaseModel):
  x: float
  y: float
  slope: float
  intercept: float


class AreaTangentResponse(BaseModel):
  x: List[float] = []
  y: List[Optional[float]] = []
  area: Optional[float] = None
  area_from: Optional[float] = None
  area_to: Optional[float] = None
  tangent: Optional[TangentLine] = None


class SequenceRequest(BaseModel):
  expression: str
  start: int = 1
  count: int = 30


class SequenceResponse(BaseModel):
  n: List[int] = []
  terms: List[Optional[float]] = []
  partial_sums: List[float] = []


class DistributionRequest(BaseModel):
  distribution: str = "normal"
  parameters: Dict[str, Any] = {}
  lower: Optional[float] = None
  upper: Optional[float] = None
  points: int = EngineConfig.DEFAULT_SAMPLE_POINTS


class DistributionResponse(BaseModel):
  name: str
  discrete: bool
  x: List[float] = []
  density: List[float] = []
  cdf: List[float] = []
  probability: float = 0.0
  lower: Optional[float] = None
  upper: Optional[float] = None
  mean: float = 0.0
  std_dev: float = 0.0


class BinomialNormalRequest(BaseModel):
  n: int = 40
  p: float = 0.3
  lower: Optional[int] = None
  upper: Optional[int] = None


class BinomialNormalResponse(BaseModel):
  k: List[int] = []
  pmf: List[float] = []
  curve_x: List[float] = []
  curve_y: List[float] = []
  mean: float = 0.0
  std_dev: float = 0.0
  lower: Optional[int] = None
  upper: Optional[int] = None
  exact: Optional[float] = None
  approximate: Optional[float] = None


class RegressionRequest(BaseModel):
  x: List[float] = Field(min_length=2)
  y: List[float] = Field(min_length=2)


class RegressionResponse(BaseModel):
  slope: float
  intercept: float
  r_value: float
  r_squared: float
  p_value: float
  std_error: float
  predicted: List[float] = []
  residuals: List[float] = []


class SummaryRequest(BaseModel):
  values: List[float] = Field(min_length=1)
  bins: int = 12


class SummaryResponse(BaseModel):
  counts: List[int] = []
  edges: List[float] = []
  min: float = 0.0
  q1: float = 0.0
  median: float = 0.0
  q3: float = 0.0
  max: float = 0.0
  whisker_low: float = 0.0
  whisker_high: float = 0.0
  outliers: List[float] = []
  mean: float = 0.0
  std_dev: float = 0.0


class RandomWalkRequest(BaseModel):
  steps: int = 500
  dimensions: int = 1
  seed: Optional[int] = None


class RandomWalkResponse(BaseModel):
  dimensions: int
  x: List[float] = []
  y: List[float] = []
  final_distance: float = 0.0
  max_distance: float = 0.0


class MarkovRequest(BaseModel):
  matrix: List[List[float]]


class MarkovResponse(BaseModel):
  steady_state: Optional[List[float]] = None
  size: int = 0


class SlopeFieldRequest(BaseModel):
  expression: str
  x_min: float = -5.0
  x_max: float = 5.0
  y_min: float = -5.0
  y_max: float = 5.0
  density: int = 18
  starts: List[List[float]] = []


class SlopeMark(BaseModel):
  x: float
  y: float
  slope: float


class SolutionCurve(BaseModel):
  start: List[float] = []
  points: List[List[float]] = []


class SlopeFieldResponse(BaseModel):
  marks: List[SlopeMark] = []
  curves: List[SolutionCurve] = []


class CentralLimitRequest(BaseModel):
  population: str = "uniform"
  sample_sizes: List[int] = [1, 2, 5, 30]
  trials: int = 3000
  seed: Optional[int] = 7


class CentralLimitStage(BaseModel):
  sample_size: int
  counts: List[int] = []
  edges: List[float] = []
  mean: float
  std_dev: float


class CentralLimitResponse(BaseModel):
  population: str
  population_counts: List[int] = []
  population_edges: List[float] = []
  population_mean: float = 0.0
  population_std_dev: float = 0.0
  stages: List[CentralLimitStage] = []


class HypothesisTestRequest(BaseModel):
  test: str = "z"
  statistic: float
  df: Optional[float] = None
  tail: str = "two"
  alpha: float = 0.05


class HypothesisTestResponse(BaseModel):
  test: str
  tail: str
  alpha: float
  statistic: float
  x: List[float] = []
  density: List[float] = []
  critical: List[float] = []
  p_value: float
  reject: bool


class ConfidenceRequest(BaseModel):
  mean: float = 100.0
  std_dev: float = 15.0
  sample_size: int = 30
  confidence: float = 0.95
  runs: int = 100
  seed: Optional[int] = 11


class ConfidenceInterval(BaseModel):
  low: float
  high: float
  centre: float
  covers: bool


class ConfidenceResponse(BaseModel):
  true_mean: float
  confidence: float
  sample_size: int
  intervals: List[ConfidenceInterval] = []
  covered: int = 0
  runs: int = 0
  coverage: float = 0.0


class BayesRequest(BaseModel):
  prior_alpha: float = 1.0
  prior_beta: float = 1.0
  successes: int = 7
  failures: int = 3


class BayesStep(BaseModel):
  observations: int
  alpha: float
  beta: float
  density: List[float] = []
  mean: float


class BayesResponse(BaseModel):
  x: List[float] = []
  steps: List[BayesStep] = []
  successes: int = 0
  failures: int = 0
  posterior_mean: float = 0.0
  credible_low: float = 0.0
  credible_high: float = 0.0


class LargeNumbersRequest(BaseModel):
  population: str = "dice"
  trials: int = 2000
  seed: Optional[int] = 3
  parameter: float = 0.5


class LargeNumbersResponse(BaseModel):
  population: str
  n: List[int] = []
  running_mean: List[float] = []
  expected: float = 0.0
  final: float = 0.0


class MonteCarloRequest(BaseModel):
  target: str = "pi"
  samples: int = 4000
  seed: Optional[int] = 42


class MonteCarloResponse(BaseModel):
  target: str
  x: List[float] = []
  y: List[float] = []
  inside: List[bool] = []
  n: List[int] = []
  estimate: List[float] = []
  final: float = 0.0
  exact: float = 0.0
  samples: int = 0


class EcdfRequest(BaseModel):
  values: List[float] = Field(min_length=1)
  compare: Optional[str] = None


class EcdfTheoretical(BaseModel):
  name: str
  x: List[float] = []
  cdf: List[float] = []


class EcdfResponse(BaseModel):
  x: List[float] = []
  cdf: List[float] = []
  theoretical: Optional[EcdfTheoretical] = None
  count: int = 0


class QuantileRequest(BaseModel):
  values: List[float] = Field(min_length=3)
  distribution: str = "normal"


class QuantileResponse(BaseModel):
  distribution: str
  theoretical: List[float] = []
  sample: List[float] = []
  slope: float = 1.0
  intercept: float = 0.0
  r_squared: float = 0.0


class ViolinGroup(BaseModel):
  label: str
  values: List[float] = []


class ViolinRequest(BaseModel):
  groups: List[ViolinGroup] = Field(min_length=1)


class ViolinShape(BaseModel):
  label: str
  grid: List[float] = []
  density: List[float] = []
  min: float = 0.0
  max: float = 0.0
  q1: float = 0.0
  median: float = 0.0
  q3: float = 0.0
  mean: float = 0.0
  count: int = 0


class ViolinResponse(BaseModel):
  groups: List[ViolinShape] = []


class PoissonProcessRequest(BaseModel):
  rate: float = 3.0
  duration: float = 20.0
  seed: Optional[int] = 5


class PoissonProcessResponse(BaseModel):
  rate: float
  duration: float
  times: List[float] = []
  gaps: List[float] = []
  counts: List[int] = []
  total: int = 0
  expected_total: float = 0.0
  mean_gap: float = 0.0


class JointRequest(BaseModel):
  x: List[float] = Field(min_length=3)
  y: List[float] = Field(min_length=3)
  bins: int = 20


class JointResponse(BaseModel):
  x: List[float] = []
  y: List[float] = []
  x_counts: List[int] = []
  x_edges: List[float] = []
  y_counts: List[int] = []
  y_edges: List[float] = []
  correlation: float = 0.0
  x_mean: float = 0.0
  y_mean: float = 0.0


class ConditionalRequest(BaseModel):
  rows: List[str] = Field(min_length=1)
  columns: List[str] = Field(min_length=1)
  counts: List[List[float]]


class ConditionalResponse(BaseModel):
  rows: List[str] = []
  columns: List[str] = []
  counts: List[List[float]] = []
  joint: List[List[float]] = []
  row_marginal: List[float] = []
  column_marginal: List[float] = []
  given_row: List[List[float]] = []
  given_column: List[List[float]] = []
  total: float = 0.0
  chi_square: float = 0.0
  degrees_of_freedom: int = 0
  p_value: float = 1.0


class TaylorRequest(BaseModel):
  expression: str
  centre: float = 0.0
  max_degree: int = 6
  x_min: float = -4.0
  x_max: float = 4.0
  points: int = 600


class TaylorApproximation(BaseModel):
  degree: int
  expression: str
  y: List[Optional[float]] = []


class TaylorResponse(BaseModel):
  x: List[float] = []
  y: List[Optional[float]] = []
  centre: float = 0.0
  approximations: List[TaylorApproximation] = []
  full_expression: str = ""


class RiemannRequest(BaseModel):
  expression: str
  lower: float = 0.0
  upper: float = 2.0
  counts: List[int] = [4, 8, 16, 32, 64]
  rule: str = "midpoint"


class RiemannPartition(BaseModel):
  count: int
  width: float
  edges: List[float] = []
  heights: List[Optional[float]] = []
  total: float
  error: float


class RiemannResponse(BaseModel):
  x: List[float] = []
  y: List[Optional[float]] = []
  lower: float
  upper: float
  rule: str
  exact: float
  partitions: List[RiemannPartition] = []


class NewtonRequest(BaseModel):
  expression: str
  guess: float = 1.0
  iterations: int = 12
  tolerance: float = 1e-10


class NewtonStep(BaseModel):
  index: int
  x: float
  y: float
  slope: float
  next_x: float


class NewtonResponse(BaseModel):
  steps: List[NewtonStep] = []
  root: Optional[float] = None
  converged: bool = False
  derivative: str = ""


class FourierRequest(BaseModel):
  expression: str
  period: float = 6.283185307179586
  harmonics: int = 8
  points: int = 600


class FourierTerm(BaseModel):
  n: int
  a: float
  b: float


class FourierPartial(BaseModel):
  harmonic: int
  y: List[float] = []


class FourierResponse(BaseModel):
  x: List[float] = []
  y: List[float] = []
  period: float
  a0: float
  terms: List[FourierTerm] = []
  partial_sums: List[FourierPartial] = []


class EigenRequest(BaseModel):
  matrix: List[List[float]]


class EigenPair(BaseModel):
  value: Optional[float] = None
  imaginary: Optional[float] = None
  vector: Optional[List[float]] = None


class EigenResponse(BaseModel):
  matrix: List[List[float]] = []
  determinant: float = 0.0
  trace: float = 0.0
  eigen: List[EigenPair] = []
  circle_x: List[float] = []
  circle_y: List[float] = []
  image_x: List[float] = []
  image_y: List[float] = []


class LinearProgramConstraint(BaseModel):
  a: float
  b: float
  sign: str = "<="
  rhs: float


class LinearProgramRequest(BaseModel):
  objective: List[float]
  constraints: List[LinearProgramConstraint]
  maximise: bool = True


class LinearProgramResponse(BaseModel):
  corners: List[List[float]] = []
  optimum: Optional[List[float]] = None
  objective_value: Optional[float] = None
  feasible: bool = False
  maximise: bool = True


class SortStepsRequest(BaseModel):
  values: List[float] = Field(min_length=1)
  algorithm: str = "bubble"


class SortFrame(BaseModel):
  values: List[float] = []
  highlight: List[int] = []
  compare: List[int] = []
  sorted_from: Optional[int] = None
  note: str = ""


class SortStepsResponse(BaseModel):
  algorithm: str
  frames: List[SortFrame] = []
  sorted: List[float] = []
  comparisons: int = 0
  swaps: int = 0


class BinarySearchRequest(BaseModel):
  values: List[float] = Field(min_length=1)
  target: float


class BinarySearchFrame(BaseModel):
  low: int
  high: int
  mid: int
  value: float
  note: str = ""


class BinarySearchResponse(BaseModel):
  values: List[float] = []
  target: float
  frames: List[BinarySearchFrame] = []
  found_at: Optional[int] = None
  comparisons: int = 0


class HuffmanRequest(BaseModel):
  symbols: List[str] = Field(min_length=2)
  weights: List[float] = Field(min_length=2)


class HuffmanNode(BaseModel):
  id: int
  symbol: Optional[str] = None
  weight: float
  left: Optional[int] = None
  right: Optional[int] = None


class HuffmanMerge(BaseModel):
  left: int
  right: int
  parent: int
  weight: float


class HuffmanResponse(BaseModel):
  nodes: List[HuffmanNode] = []
  root: int = 0
  codes: Dict[str, str] = {}
  merges: List[HuffmanMerge] = []
  average_length: float = 0.0


class SurfaceRequest(BaseModel):
  expression: str
  x_min: float = -5.0
  x_max: float = 5.0
  y_min: float = -5.0
  y_max: float = 5.0
  resolution: int = 60


class SurfaceResponse(BaseModel):
  x: List[float] = []
  y: List[float] = []
  z: List[List[Optional[float]]] = []
  z_min: float = 0.0
  z_max: float = 0.0


class GraphEdge(BaseModel):
  source: str
  target: str
  weight: Optional[float] = None


class ShortestPathRequest(BaseModel):
  edges: List[GraphEdge] = Field(min_length=1)
  source: str
  target: str
  directed: bool = True


class ShortestPathResponse(BaseModel):
  path: List[str] = []
  total_cost: Optional[float] = None
  distances: Dict[str, float] = {}
  reachable: bool = True
  weighted: bool = False


class ShadedProbabilityRequest(BaseModel):
  distribution: str = "normal"
  mean: float = 0.0
  std_dev: float = 1.0
  lower: Optional[float] = None
  upper: Optional[float] = None
  points: int = EngineConfig.DEFAULT_SAMPLE_POINTS


class ShadedProbabilityResponse(BaseModel):
  x: List[float] = []
  pdf: List[float] = []
  probability: float = 0.0
  lower: Optional[float] = None
  upper: Optional[float] = None
  lower_z: Optional[float] = None
  upper_z: Optional[float] = None


class TrieRequest(BaseModel):
  words: List[str] = Field(min_length=1)
  prefix: Optional[str] = None


class TrieNode(BaseModel):
  node_id: int
  char: str
  depth: int
  parent_id: Optional[int] = None
  is_word_end: bool = False
  in_prefix: bool = False


class TrieResponse(BaseModel):
  nodes: List[TrieNode] = []
  words: List[str] = []
  prefix: Optional[str] = None
  matches: List[str] = []


class ContextWindow(BaseModel):
  messages: List[ChatMessage] = []
  message_limit: int = ChatConfig.CONTEXT_MESSAGE_LIMIT
  char_limit: int = ChatConfig.CONTEXT_CHAR_LIMIT
  char_count: int = 0


class TraversalRequest(BaseModel):
  edges: List[GraphEdge] = Field(min_length=1)
  start: str
  mode: str = "bfs"
  directed: bool = False


class TraversalFrame(BaseModel):
  current: str
  visited: List[str] = []
  frontier: List[str] = []
  discovered: List[str] = []
  note: str = ""


class TraversalResponse(BaseModel):
  mode: str
  start: str
  order: List[str] = []
  frames: List[TraversalFrame] = []


class MstRequest(BaseModel):
  edges: List[GraphEdge] = Field(min_length=1)
  algorithm: str = "kruskal"


class MstEdge(BaseModel):
  source: str
  target: str
  weight: float


class MstFrame(BaseModel):
  edge: MstEdge
  accepted: bool
  chosen: List[MstEdge] = []
  total: float
  note: str = ""


class MstResponse(BaseModel):
  algorithm: str
  nodes: List[str] = []
  frames: List[MstFrame] = []
  chosen: List[MstEdge] = []
  total_weight: float = 0.0


class FractalRequest(BaseModel):
  kind: str = "mandelbrot"
  center_x: float = -0.5
  center_y: float = 0.0
  span: float = 3.0
  max_iterations: int = 220
  resolution: int = 420
  parameter_real: float = -0.70176
  parameter_imaginary: float = 0.3842


class FractalResponse(BaseModel):
  kind: str
  center_x: float
  center_y: float
  span: float
  x_min: float
  x_max: float
  y_min: float
  y_max: float
  resolution: int
  max_iterations: int
  parameter_real: float
  parameter_imaginary: float
  interior_fraction: float
  escape: str


class BifurcationRequest(BaseModel):
  kind: str = "logistic"
  parameter_min: float = 2.4
  parameter_max: float = 4.0
  columns: int = 520
  rows: int = 420
  transient: int = 400
  samples: int = 160
  highlight: Optional[float] = None


class BifurcationResponse(BaseModel):
  kind: str
  parameter_min: float
  parameter_max: float
  value_min: float
  value_max: float
  columns: int
  rows: int
  transient: int
  samples: int
  density: str
  highlight: Optional[float] = None
  orbit: List[float] = []


class PhasePortraitRequest(BaseModel):
  u_expression: str = Field(max_length=EngineConfig.EXPRESSION_MAX_LENGTH)
  v_expression: str = Field(max_length=EngineConfig.EXPRESSION_MAX_LENGTH)
  x_min: float = -4
  x_max: float = 4
  y_min: float = -4
  y_max: float = 4
  density: int = 17
  trajectories: int = 10
  duration: float = 12.0


class FixedPoint(BaseModel):
  x: float
  y: float
  kind: str
  jacobian: List[List[float]] = []


class PhasePortraitResponse(BaseModel):
  u_expression: str
  v_expression: str
  x_min: float
  x_max: float
  y_min: float
  y_max: float
  arrows: List[Dict[str, float]] = []
  max_magnitude: float = 0.0
  contour_x: List[float] = []
  contour_y: List[float] = []
  u_field: List[List[Optional[float]]] = []
  v_field: List[List[Optional[float]]] = []
  fixed_points: List[FixedPoint] = []
  trajectories: List[List[List[float]]] = []


class GradientDescentRequest(BaseModel):
  expression: str = Field(max_length=EngineConfig.EXPRESSION_MAX_LENGTH)
  start_x: float = 3.0
  start_y: float = 2.0
  learning_rate: float = 0.1
  steps: int = 40
  momentum: float = 0.0
  x_min: Optional[float] = None
  x_max: Optional[float] = None
  y_min: Optional[float] = None
  y_max: Optional[float] = None


class GradientStep(BaseModel):
  step: int
  x: float
  y: float
  value: Optional[float] = None
  gradient_x: float
  gradient_y: float
  gradient_norm: float


class GradientDescentResponse(BaseModel):
  expression: str
  gradient_x: str
  gradient_y: str
  learning_rate: float
  momentum: float
  steps: int
  converged: bool
  x_min: float
  x_max: float
  y_min: float
  y_max: float
  surface_x: List[float] = []
  surface_y: List[float] = []
  surface: List[List[Optional[float]]] = []
  surface_min: float
  surface_max: float
  path: List[GradientStep] = []
  final_value: Optional[float] = None


class DecomposeRequest(BaseModel):
  values: List[float] = Field(min_length=4)
  period: int = 12
  model: str = "additive"
  labels: Optional[List[str]] = None


class DecomposeResponse(BaseModel):
  model: str
  period: int
  labels: Optional[List[str]] = None
  observed: List[float] = []
  trend: List[Optional[float]] = []
  seasonal: List[float] = []
  residual: List[Optional[float]] = []
  seasonal_figure: List[float] = []
  residual_std: float = 0.0
  fit_strength: float = 0.0


class AutocorrelationRequest(BaseModel):
  values: List[float] = Field(min_length=4)
  max_lag: Optional[int] = None
  confidence: float = 0.95


class AutocorrelationResponse(BaseModel):
  count: int
  max_lag: int
  confidence: float
  band: float
  acf: List[float] = []
  pacf: List[float] = []
  significant_lags: List[int] = []
  mean: float
  std: float


class AbTestRequest(BaseModel):
  visitors_a: int
  conversions_a: int
  visitors_b: int
  conversions_b: int
  confidence: float = 0.95
  label_a: str = "A"
  label_b: str = "B"


class AbTestResponse(BaseModel):
  label_a: str
  label_b: str
  visitors_a: int
  visitors_b: int
  conversions_a: int
  conversions_b: int
  rate_a: float
  rate_b: float
  difference: float
  relative_lift: Optional[float] = None
  pooled_rate: float
  standard_error: float
  statistic: float
  p_value: float
  confidence: float
  interval: List[float] = []
  significant: bool
  probability_b_better: float
  grid: List[float] = []
  density_a: List[float] = []
  density_b: List[float] = []
  interval_a: List[float] = []
  interval_b: List[float] = []


class ClusteringRequest(BaseModel):
  points: List[List[float]] = Field(min_length=2)
  clusters: int = 3
  iterations: int = 30
  seed: Optional[int] = None


class ClusterPass(BaseModel):
  step: int
  centroids: List[List[float]] = []
  labels: List[int] = []
  inertia: float


class ClusteringResponse(BaseModel):
  points: List[List[float]] = []
  clusters: int
  converged: bool
  passes: int
  history: List[ClusterPass] = []
  centroids: List[List[float]] = []
  labels: List[int] = []
  sizes: List[int] = []
  inertia: float
  silhouette: float
  x_min: float
  x_max: float
  y_min: float
  y_max: float


class BivariateNormalRequest(BaseModel):
  mean_x: float = 0.0
  mean_y: float = 0.0
  std_x: float = 1.0
  std_y: float = 1.0
  correlation: float = 0.0
  samples: int = 400
  conditional_x: Optional[float] = None
  seed: Optional[int] = None


class SigmaEllipse(BaseModel):
  sigma: float
  mass: float
  points: List[List[float]] = []


class ConditionalSlice(BaseModel):
  x: float
  mean: float
  std: float
  density: List[float] = []


class BivariateNormalResponse(BaseModel):
  mean_x: float
  mean_y: float
  std_x: float
  std_y: float
  correlation: float
  covariance: List[List[float]] = []
  angle: float
  major: float
  minor: float
  x_min: float
  x_max: float
  y_min: float
  y_max: float
  grid_x: List[float] = []
  grid_y: List[float] = []
  density: List[List[float]] = []
  peak_density: float
  ellipses: List[SigmaEllipse] = []
  samples: List[List[float]] = []
  marginal_x: List[float] = []
  marginal_y: List[float] = []
  regression_slope: float
  conditional: Optional[ConditionalSlice] = None


class BTreeRequest(BaseModel):
  keys: List[float] = Field(min_length=1)
  degree: int = 2
  search_for: Optional[float] = None


class BTreeNode(BaseModel):
  node_id: int
  keys: List[float] = []
  children: List[int] = []
  leaf: bool
  depth: int
  parent_id: Optional[int] = None
  slot: int = 0


class BTreeResponse(BaseModel):
  degree: int
  max_keys: int
  root_id: int
  nodes: List[BTreeNode] = []
  height: int
  node_count: int
  key_count: int
  sorted_keys: List[float] = []
  balanced: bool
  events: List[Dict[str, Any]] = []
  search_for: Optional[float] = None
  search_path: List[int] = []
  found: bool = False


class BloomFilterRequest(BaseModel):
  items: List[Union[str, int, float]] = Field(min_length=1)
  queries: List[Union[str, int, float]] = []
  bits: int = 64
  hashes: int = 3


class BloomEntry(BaseModel):
  item: str
  positions: List[int] = []
  already_set: int = 0


class BloomQuery(BaseModel):
  item: str
  positions: List[int] = []
  probably_present: bool
  truly_present: bool
  false_positive: bool


class BloomFilterResponse(BaseModel):
  bits: int
  hashes: int
  items: List[BloomEntry] = []
  array: List[int] = []
  filled: int
  fill_ratio: float
  item_count: int
  queries: List[BloomQuery] = []
  false_positives: int
  predicted_error_rate: float
  optimal_hashes: int
  bits_per_item: float


class QuadtreeRequest(BaseModel):
  points: List[List[float]] = Field(min_length=1)
  capacity: int = 4
  query: Optional[List[float]] = None


class QuadtreeCell(BaseModel):
  cell_id: int
  x: float
  y: float
  size: float
  depth: int
  parent_id: Optional[int] = None
  quadrant: Optional[int] = None
  indices: List[int] = []
  leaf: bool
  children: List[int] = []


class QuadtreeBounds(BaseModel):
  x: float
  y: float
  size: float


class QuadtreeResponse(BaseModel):
  points: List[List[float]] = []
  capacity: int
  cells: List[QuadtreeCell] = []
  cell_count: int
  leaf_count: int
  depth: int
  stored: int
  query: Optional[List[float]] = None
  visited: List[int] = []
  matches: List[int] = []
  bounds: QuadtreeBounds


class SkipListRequest(BaseModel):
  keys: List[float] = Field(min_length=1)
  probability: float = 0.5
  max_level: int = 5
  search_for: Optional[float] = None
  seed: Optional[int] = None


class SkipTower(BaseModel):
  key: float
  height: int
  rank: int


class SkipStep(BaseModel):
  level: int
  rank: int
  key: float
  kind: str


class SkipListResponse(BaseModel):
  probability: float
  max_level: int
  levels_used: int
  towers: List[SkipTower] = []
  lanes: List[List[int]] = []
  search_for: Optional[float] = None
  search_trace: List[SkipStep] = []
  comparisons: int
  found: bool
  expected_height: float


class LruCacheRequest(BaseModel):
  capacity: int = 3
  accesses: List[Union[str, int, float]] = Field(min_length=1)


class LruStep(BaseModel):
  step: int
  key: str
  hit: bool
  evicted: Optional[str] = None
  cache: List[str] = []


class LruCacheResponse(BaseModel):
  capacity: int
  accesses: List[str] = []
  steps: List[LruStep] = []
  cache: List[str] = []
  hits: int
  misses: int
  evictions: int
  hit_rate: float


class OpenAddressingRequest(BaseModel):
  keys: List[float] = Field(min_length=1)
  size: int = 11
  probe: str = "linear"
  lookups: List[float] = []


class ProbePlacement(BaseModel):
  key: int
  home: int
  slot: Optional[int] = None
  trail: List[int] = []
  probes: int


class ProbeLookup(BaseModel):
  key: int
  trail: List[int] = []
  probes: int
  outcome: str


class OpenAddressingResponse(BaseModel):
  size: int
  probe: str
  table: List[Optional[int]] = []
  placements: List[ProbePlacement] = []
  lookups: List[ProbeLookup] = []
  load_factor: float
  occupied: int
  average_probes: float
  worst_probes: int
  longest_cluster: int
  clusters: List[int] = []


class WaterfallRequest(BaseModel):
  labels: List[str] = Field(min_length=1)
  values: List[float] = Field(min_length=1)
  totals: Optional[List[int]] = None
  start_label: Optional[str] = None
  start_value: float = 0.0


class WaterfallBar(BaseModel):
  label: str
  value: float
  base: float
  top: float
  kind: str
  running: float


class WaterfallResponse(BaseModel):
  bars: List[WaterfallBar] = []
  start_value: float
  total: float
  net_change: float
  total_increase: float
  total_decrease: float
  min: float
  max: float


class ChordRequest(BaseModel):
  names: List[str] = Field(min_length=2)
  matrix: List[List[float]]
  padding: float = 0.025
  sort_groups: bool = False


class ChordArc(BaseModel):
  source: int
  target: int
  start_angle: float
  end_angle: float
  value: float


class ChordGroup(BaseModel):
  index: int
  name: str
  start_angle: float
  end_angle: float
  outgoing: float
  incoming: float
  self_flow: float


class ChordRibbon(BaseModel):
  source: int
  target: int
  source_arc: ChordArc
  target_arc: ChordArc
  forward: float
  backward: float
  value: float


class ChordResponse(BaseModel):
  names: List[str] = []
  groups: List[ChordGroup] = []
  ribbons: List[ChordRibbon] = []
  total: float
  padding: float
  balanced: bool


class ParallelCoordinatesRequest(BaseModel):
  axes: List[str] = Field(min_length=2)
  rows: List[List[float]] = Field(min_length=1)
  labels: Optional[List[str]] = None
  color_by: Optional[str] = None
  invert: Optional[List[str]] = None


class ParallelAxis(BaseModel):
  name: str
  min: float
  max: float
  mean: float
  median: float
  inverted: bool


class ParallelRecord(BaseModel):
  label: Optional[str] = None
  values: List[float] = []
  scaled: List[float] = []
  color_value: Optional[float] = None


class ParallelCoordinatesResponse(BaseModel):
  axes: List[ParallelAxis] = []
  records: List[ParallelRecord] = []
  color_by: Optional[str] = None
  neighbour_correlation: List[float] = []
  row_count: int


class CalendarHeatmapRequest(BaseModel):
  dates: List[str] = Field(min_length=1)
  values: List[float] = Field(min_length=1)
  week_start: str = "sunday"
  scheme: str = "quantile"
  bins: int = 5


class CalendarCell(BaseModel):
  date: str
  value: float
  week: int
  weekday: int
  bin: int
  month: int
  day: int


class CalendarMonth(BaseModel):
  label: str
  year: int
  week: int


class CalendarHeatmapResponse(BaseModel):
  cells: List[CalendarCell] = []
  weeks: int
  week_start: str
  months: List[CalendarMonth] = []
  breaks: List[float] = []
  scheme: str
  start: str
  end: str
  total: float
  best_day: str
  min: float
  max: float
  mean: float


class ChoroplethRequest(BaseModel):
  regions: List[str] = Field(min_length=1)
  values: List[float] = Field(min_length=1)
  atlas: str = "world"
  scheme: str = "quantile"
  bins: int = 5


class ChoroplethRegion(BaseModel):
  region: str
  value: float
  bin: int


class ChoroplethResponse(BaseModel):
  atlas: str
  scheme: str
  regions: List[ChoroplethRegion] = []
  breaks: List[float] = []
  bin_counts: List[int] = []
  min: float
  max: float
  mean: float
  median: float
  total: float
  highest: List[ChoroplethRegion] = []
  lowest: List[ChoroplethRegion] = []


class TopologicalRequest(BaseModel):
  edges: List[GraphEdge] = []
  nodes: List[str] = []


class TopologicalFrame(BaseModel):
  removed: Optional[str] = None
  order: List[str] = []
  ready: List[str] = []
  indegree: Dict[str, int] = {}
  relaxed: List[str] = []
  note: str = ""


class TopologicalEdge(BaseModel):
  source: str
  target: str


class TopologicalResponse(BaseModel):
  nodes: List[str] = []
  edges: List[TopologicalEdge] = []
  order: List[str] = []
  frames: List[TopologicalFrame] = []
  indegree: Dict[str, int] = {}
  acyclic: bool = True
  cycle: List[str] = []
  levels: Dict[str, int] = {}


class SurvivalRequest(BaseModel):
  times: List[float] = Field(min_length=1)
  events: List[int] = Field(min_length=1)
  groups: Optional[List[str]] = None
  confidence: float = 0.95


class SurvivalPoint(BaseModel):
  time: float
  survival: float
  at_risk: int
  events: int
  censored: int
  lower: float
  upper: float


class SurvivalCurve(BaseModel):
  name: str
  points: List[SurvivalPoint] = []
  censored: List[Dict[str, float]] = []
  subjects: int
  events: int
  median: Optional[float] = None
  final_survival: float


class SurvivalResponse(BaseModel):
  curves: List[SurvivalCurve] = []
  confidence: float
  max_time: float
  subjects: int
  events: int
  censored: int
  log_rank_statistic: Optional[float] = None
  log_rank_p_value: Optional[float] = None


class ControlChartRequest(BaseModel):
  values: List[float] = Field(min_length=4)
  labels: Optional[List[str]] = None
  target: Optional[float] = None


class ControlViolation(BaseModel):
  index: int
  rule: int
  note: str


class ControlChartResponse(BaseModel):
  values: List[float] = []
  labels: Optional[List[str]] = None
  centre: float
  upper: float
  lower: float
  sigma: float
  average_moving_range: float
  moving_range: List[float] = []
  range_limit: float
  zones: List[List[float]] = []
  violations: List[ControlViolation] = []
  flagged: List[int] = []
  in_control: bool
  target: Optional[float] = None
  capability: Optional[float] = None


class DiagnosticsRequest(BaseModel):
  x: List[float] = Field(min_length=3)
  y: List[float] = Field(min_length=3)


class DiagnosticsResponse(BaseModel):
  x: List[float] = []
  y: List[float] = []
  fitted: List[float] = []
  residuals: List[float] = []
  standardised: List[float] = []
  leverage: List[float] = []
  cooks: List[float] = []
  root_standardised: List[float] = []
  theoretical_quantiles: List[float] = []
  sample_quantiles: List[float] = []
  quantile_order: List[int] = []
  slope: float
  intercept: float
  r_squared: float
  p_value: float
  residual_std: float
  shapiro_p: Optional[float] = None
  durbin_watson: Optional[float] = None
  influential: List[int] = []
  high_leverage: List[int] = []
  cooks_threshold: float
  leverage_threshold: float


class CandlestickRequest(BaseModel):
  labels: List[str] = []
  opens: List[float] = Field(min_length=1)
  highs: List[float] = Field(min_length=1)
  lows: List[float] = Field(min_length=1)
  closes: List[float] = Field(min_length=1)
  volumes: Optional[List[float]] = None
  averages: Optional[List[int]] = None


class CandleBar(BaseModel):
  label: str
  open: float
  high: float
  low: float
  close: float
  volume: Optional[float] = None
  direction: str
  change: float
  change_percent: float
  range: float


class MovingAverage(BaseModel):
  window: int
  values: List[Optional[float]] = []


class CandlestickResponse(BaseModel):
  bars: List[CandleBar] = []
  averages: List[MovingAverage] = []
  low: float
  high: float
  first_close: float
  last_close: float
  total_change: float
  total_change_percent: float
  up_bars: int
  down_bars: int
  volatility: float
  max_volume: Optional[float] = None


class FunnelRequest(BaseModel):
  labels: List[str] = Field(min_length=2)
  counts: List[float] = Field(min_length=2)


class FunnelStage(BaseModel):
  label: str
  count: float
  from_previous: float
  from_top: float
  dropped: float
  drop_rate: float
  width: float


class FunnelResponse(BaseModel):
  stages: List[FunnelStage] = []
  top: float
  bottom: float
  overall_conversion: float
  total_dropped: float
  worst_step: Optional[str] = None
  worst_drop_rate: float = 0.0


class SunburstRequest(BaseModel):
  items: List[Dict[str, Any]] = Field(min_length=1)


class SunburstNode(BaseModel):
  node_id: int
  parent_id: Optional[int] = None
  label: str
  value: float
  depth: int
  start_angle: float
  end_angle: float
  share: float
  leaf: bool


class SunburstResponse(BaseModel):
  nodes: List[SunburstNode] = []
  total: float
  depth: int
  leaves: int
  rings: int


class AvlRequest(BaseModel):
  keys: List[float] = Field(min_length=1)


class AvlNode(BaseModel):
  key: float
  depth: int
  parent: Optional[float] = None
  side: str
  height: int
  balance: int


class AvlRotation(BaseModel):
  step: int
  kind: str
  pivot: float
  key: float


class AvlFrame(BaseModel):
  step: int
  inserted: float
  nodes: List[AvlNode] = []
  rotations: List[AvlRotation] = []
  height: int
  note: str = ""


class AvlResponse(BaseModel):
  keys: List[float] = []
  frames: List[AvlFrame] = []
  nodes: List[AvlNode] = []
  height: int
  node_count: int
  rotations: List[AvlRotation] = []
  rotation_count: int
  sorted_keys: List[float] = []
  balanced: bool
