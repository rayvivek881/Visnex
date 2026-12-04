from datetime import datetime
from typing import Any, Dict, List, Optional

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
  user: UserProfile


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
