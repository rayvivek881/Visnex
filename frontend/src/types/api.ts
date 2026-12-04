import { LayoutKind, MessageRole, TurnStatus } from '@/enums/turnStatus'
import { ScreenGroup, ScreenType } from '@/enums/screenType'

export interface PanelSlot {
  panel_key: string
  width_percent: number
  height_percent: number
}

export interface LayoutSpec {
  kind: LayoutKind
  slots: PanelSlot[]
}

export interface Panel {
  panel_key: string
  screen_type: ScreenType
  title: string
  subtitle: string | null
  params: Record<string, unknown>
  variants: string[]
  active_variant: string | null
  column_start: number
  row_start: number
  column_span: number
  row_span: number
}

export interface TurnPlan {
  status: TurnStatus
  reply: string
  layout: LayoutSpec
  panels: Panel[]
}

export interface ChatMessage {
  message_uuid: string
  chat_uuid: string
  role: MessageRole
  content: string
  turn_plan: TurnPlan | null
  created_at: string | null
}

export interface ChatSummary {
  chat_uuid: string
  user_uuid: string
  title: string | null
  created_at: string | null
  updated_at: string | null
}

export interface UserProfile {
  user_uuid: string
  email: string
  display_name: string | null
  plan: string
}

export interface AuthResponse {
  token: string
  user: UserProfile
}

export interface SendMessageResponse {
  chat_uuid: string
  user_message: ChatMessage
  assistant_message: ChatMessage | null
  cancelled: boolean
}

export interface ChatHistoryResponse {
  chat: ChatSummary
  messages: ChatMessage[]
}

export interface ScreenCatalogEntry {
  screen_type: ScreenType
  title: string
  group: ScreenGroup
}

export interface ScreenCatalogResponse {
  screens: ScreenCatalogEntry[]
}

export interface Series {
  label: string
  x: number[]
  y: (number | null)[]
}

export interface FunctionPlotResponse {
  series: Series[]
  viewport: {
    x_min: number
    x_max: number
    y_min: number | null
    y_max: number | null
  }
}

export interface ShadedProbabilityResponse {
  x: number[]
  pdf: number[]
  probability: number
  lower: number | null
  upper: number | null
  lower_z: number | null
  upper_z: number | null
}

export interface SurfaceResponse {
  x: number[]
  y: number[]
  z: (number | null)[][]
  z_min: number
  z_max: number
}

export interface ShortestPathResponse {
  path: string[]
  total_cost: number | null
  distances: Record<string, number>
  reachable: boolean
  weighted: boolean
}

export interface TrieNode {
  node_id: number
  char: string
  depth: number
  parent_id: number | null
  is_word_end: boolean
  in_prefix: boolean
}

export interface TrieResponse {
  nodes: TrieNode[]
  words: string[]
  prefix: string | null
  matches: string[]
}

export interface ParametricResponse {
  t: number[]
  x: (number | null)[]
  y: (number | null)[]
  r: (number | null)[]
  polar: boolean
}

export interface GridResponse {
  x: number[]
  y: number[]
  values: (number | null)[][]
  min: number
  max: number
}

export interface FieldArrow {
  x: number
  y: number
  u: number
  v: number
  magnitude: number
}

export interface FieldResponse {
  arrows: FieldArrow[]
  max_magnitude: number
}

export interface TangentLine {
  x: number
  y: number
  slope: number
  intercept: number
}

export interface AreaTangentResponse {
  x: number[]
  y: (number | null)[]
  area: number | null
  area_from: number | null
  area_to: number | null
  tangent: TangentLine | null
}

export interface SequenceResponse {
  n: number[]
  terms: (number | null)[]
  partial_sums: number[]
}

export interface DistributionResponse {
  name: string
  discrete: boolean
  x: number[]
  density: number[]
  cdf: number[]
  probability: number
  lower: number | null
  upper: number | null
  mean: number
  std_dev: number
}

export interface BinomialNormalResponse {
  k: number[]
  pmf: number[]
  curve_x: number[]
  curve_y: number[]
  mean: number
  std_dev: number
  lower: number | null
  upper: number | null
  exact: number | null
  approximate: number | null
}

export interface RegressionResponse {
  slope: number
  intercept: number
  r_value: number
  r_squared: number
  p_value: number
  std_error: number
  predicted: number[]
  residuals: number[]
}

export interface SummaryResponse {
  counts: number[]
  edges: number[]
  min: number
  q1: number
  median: number
  q3: number
  max: number
  whisker_low: number
  whisker_high: number
  outliers: number[]
  mean: number
  std_dev: number
}

export interface RandomWalkResponse {
  dimensions: number
  x: number[]
  y: number[]
  final_distance: number
  max_distance: number
}

export interface MarkovResponse {
  steady_state: number[] | null
  size: number
}

export interface TaylorApproximation {
  degree: number
  expression: string
  y: (number | null)[]
}

export interface TaylorResponse {
  x: number[]
  y: (number | null)[]
  centre: number
  approximations: TaylorApproximation[]
  full_expression: string
}

export interface RiemannPartition {
  count: number
  width: number
  edges: number[]
  heights: (number | null)[]
  total: number
  error: number
}

export interface RiemannResponse {
  x: number[]
  y: (number | null)[]
  lower: number
  upper: number
  rule: string
  exact: number
  partitions: RiemannPartition[]
}

export interface NewtonStep {
  index: number
  x: number
  y: number
  slope: number
  next_x: number
}

export interface NewtonResponse {
  steps: NewtonStep[]
  root: number | null
  converged: boolean
  derivative: string
}

export interface FourierResponse {
  x: number[]
  y: number[]
  period: number
  a0: number
  terms: { n: number; a: number; b: number }[]
  partial_sums: { harmonic: number; y: number[] }[]
}

export interface EigenResponse {
  matrix: number[][]
  determinant: number
  trace: number
  eigen: { value: number | null; imaginary: number | null; vector: number[] | null }[]
  circle_x: number[]
  circle_y: number[]
  image_x: number[]
  image_y: number[]
}

export interface LinearProgramResponse {
  corners: number[][]
  optimum: number[] | null
  objective_value: number | null
  feasible: boolean
  maximise: boolean
}

export interface SortFrame {
  values: number[]
  highlight: number[]
  compare: number[]
  sorted_from: number | null
  note: string
}

export interface SortStepsResponse {
  algorithm: string
  frames: SortFrame[]
  sorted: number[]
  comparisons: number
  swaps: number
}

export interface BinarySearchFrame {
  low: number
  high: number
  mid: number
  value: number
  note: string
}

export interface BinarySearchResponse {
  values: number[]
  target: number
  frames: BinarySearchFrame[]
  found_at: number | null
  comparisons: number
}

export interface TraversalFrame {
  current: string
  visited: string[]
  frontier: string[]
  discovered: string[]
  note: string
}

export interface TraversalResponse {
  mode: string
  start: string
  order: string[]
  frames: TraversalFrame[]
}

export interface MstEdgeResult {
  source: string
  target: string
  weight: number
}

export interface MstFrame {
  edge: MstEdgeResult
  accepted: boolean
  chosen: MstEdgeResult[]
  total: number
  note: string
}

export interface MstResponse {
  algorithm: string
  nodes: string[]
  frames: MstFrame[]
  chosen: MstEdgeResult[]
  total_weight: number
}

export interface HuffmanNodeResult {
  id: number
  symbol: string | null
  weight: number
  left: number | null
  right: number | null
}

export interface HuffmanResponse {
  nodes: HuffmanNodeResult[]
  root: number
  codes: Record<string, string>
  merges: { left: number; right: number; parent: number; weight: number }[]
  average_length: number
}

export interface SlopeMark {
  x: number
  y: number
  slope: number
}

export interface SolutionCurve {
  start: number[]
  points: number[][]
}

export interface SlopeFieldResponse {
  marks: SlopeMark[]
  curves: SolutionCurve[]
}

export interface CentralLimitStage {
  sample_size: number
  counts: number[]
  edges: number[]
  mean: number
  std_dev: number
}

export interface CentralLimitResponse {
  population: string
  population_counts: number[]
  population_edges: number[]
  population_mean: number
  population_std_dev: number
  stages: CentralLimitStage[]
}

export interface HypothesisTestResponse {
  test: string
  tail: string
  alpha: number
  statistic: number
  x: number[]
  density: number[]
  critical: number[]
  p_value: number
  reject: boolean
}

export interface ConfidenceInterval {
  low: number
  high: number
  centre: number
  covers: boolean
}

export interface ConfidenceResponse {
  true_mean: number
  confidence: number
  sample_size: number
  intervals: ConfidenceInterval[]
  covered: number
  runs: number
  coverage: number
}

export interface BayesStep {
  observations: number
  alpha: number
  beta: number
  density: number[]
  mean: number
}

export interface BayesResponse {
  x: number[]
  steps: BayesStep[]
  successes: number
  failures: number
  posterior_mean: number
  credible_low: number
  credible_high: number
}

export interface LargeNumbersResponse {
  population: string
  n: number[]
  running_mean: number[]
  expected: number
  final: number
}

export interface MonteCarloResponse {
  target: string
  x: number[]
  y: number[]
  inside: boolean[]
  n: number[]
  estimate: number[]
  final: number
  exact: number
  samples: number
}

export interface EcdfResponse {
  x: number[]
  cdf: number[]
  theoretical: { name: string; x: number[]; cdf: number[] } | null
  count: number
}

export interface QuantileResponse {
  distribution: string
  theoretical: number[]
  sample: number[]
  slope: number
  intercept: number
  r_squared: number
}

export interface ViolinShape {
  label: string
  grid: number[]
  density: number[]
  min: number
  max: number
  q1: number
  median: number
  q3: number
  mean: number
  count: number
}

export interface ViolinResponse {
  groups: ViolinShape[]
}

export interface PoissonProcessResponse {
  rate: number
  duration: number
  times: number[]
  gaps: number[]
  counts: number[]
  total: number
  expected_total: number
  mean_gap: number
}

export interface JointResponse {
  x: number[]
  y: number[]
  x_counts: number[]
  x_edges: number[]
  y_counts: number[]
  y_edges: number[]
  correlation: number
  x_mean: number
  y_mean: number
}

export interface ConditionalResponse {
  rows: string[]
  columns: string[]
  counts: number[][]
  joint: number[][]
  row_marginal: number[]
  column_marginal: number[]
  given_row: number[][]
  given_column: number[][]
  total: number
  chi_square: number
  degrees_of_freedom: number
  p_value: number
}
