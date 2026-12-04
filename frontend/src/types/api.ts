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
  refresh_token: string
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

export interface FractalResponse {
  kind: string
  center_x: number
  center_y: number
  span: number
  x_min: number
  x_max: number
  y_min: number
  y_max: number
  resolution: number
  max_iterations: number
  parameter_real: number
  parameter_imaginary: number
  interior_fraction: number
  escape: string
}

export interface BifurcationResponse {
  kind: string
  parameter_min: number
  parameter_max: number
  value_min: number
  value_max: number
  columns: number
  rows: number
  transient: number
  samples: number
  density: string
  highlight: number | null
  orbit: number[]
}

export interface FixedPoint {
  x: number
  y: number
  kind: string
  jacobian: number[][]
}

export interface PhasePortraitResponse {
  u_expression: string
  v_expression: string
  x_min: number
  x_max: number
  y_min: number
  y_max: number
  arrows: { x: number; y: number; u: number; v: number; magnitude: number }[]
  max_magnitude: number
  contour_x: number[]
  contour_y: number[]
  u_field: (number | null)[][]
  v_field: (number | null)[][]
  fixed_points: FixedPoint[]
  trajectories: number[][][]
}

export interface GradientStep {
  step: number
  x: number
  y: number
  value: number | null
  gradient_x: number
  gradient_y: number
  gradient_norm: number
}

export interface GradientDescentResponse {
  expression: string
  gradient_x: string
  gradient_y: string
  learning_rate: number
  momentum: number
  steps: number
  converged: boolean
  x_min: number
  x_max: number
  y_min: number
  y_max: number
  surface_x: number[]
  surface_y: number[]
  surface: (number | null)[][]
  surface_min: number
  surface_max: number
  path: GradientStep[]
  final_value: number | null
}

export interface DecomposeResponse {
  model: string
  period: number
  labels: string[] | null
  observed: number[]
  trend: (number | null)[]
  seasonal: number[]
  residual: (number | null)[]
  seasonal_figure: number[]
  residual_std: number
  fit_strength: number
}

export interface AutocorrelationResponse {
  count: number
  max_lag: number
  confidence: number
  band: number
  acf: number[]
  pacf: number[]
  significant_lags: number[]
  mean: number
  std: number
}

export interface AbTestResponse {
  label_a: string
  label_b: string
  visitors_a: number
  visitors_b: number
  conversions_a: number
  conversions_b: number
  rate_a: number
  rate_b: number
  difference: number
  relative_lift: number | null
  pooled_rate: number
  standard_error: number
  statistic: number
  p_value: number
  confidence: number
  interval: number[]
  significant: boolean
  probability_b_better: number
  grid: number[]
  density_a: number[]
  density_b: number[]
  interval_a: number[]
  interval_b: number[]
}

export interface ClusterPass {
  step: number
  centroids: number[][]
  labels: number[]
  inertia: number
}

export interface ClusteringResponse {
  points: number[][]
  clusters: number
  converged: boolean
  passes: number
  history: ClusterPass[]
  centroids: number[][]
  labels: number[]
  sizes: number[]
  inertia: number
  silhouette: number
  x_min: number
  x_max: number
  y_min: number
  y_max: number
}

export interface BivariateNormalResponse {
  mean_x: number
  mean_y: number
  std_x: number
  std_y: number
  correlation: number
  covariance: number[][]
  angle: number
  major: number
  minor: number
  x_min: number
  x_max: number
  y_min: number
  y_max: number
  grid_x: number[]
  grid_y: number[]
  density: number[][]
  peak_density: number
  ellipses: { sigma: number; mass: number; points: number[][] }[]
  samples: number[][]
  marginal_x: number[]
  marginal_y: number[]
  regression_slope: number
  conditional: { x: number; mean: number; std: number; density: number[] } | null
}

export interface BTreeNode {
  node_id: number
  keys: number[]
  children: number[]
  leaf: boolean
  depth: number
  parent_id: number | null
  slot: number
}

export interface BTreeResponse {
  degree: number
  max_keys: number
  root_id: number
  nodes: BTreeNode[]
  height: number
  node_count: number
  key_count: number
  sorted_keys: number[]
  balanced: boolean
  events: { kind: string; key: number; node: number; sibling: number | null }[]
  search_for: number | null
  search_path: number[]
  found: boolean
}

export interface BloomFilterResponse {
  bits: number
  hashes: number
  items: { item: string; positions: number[]; already_set: number }[]
  array: number[]
  filled: number
  fill_ratio: number
  item_count: number
  queries: {
    item: string
    positions: number[]
    probably_present: boolean
    truly_present: boolean
    false_positive: boolean
  }[]
  false_positives: number
  predicted_error_rate: number
  optimal_hashes: number
  bits_per_item: number
}

export interface QuadtreeCell {
  cell_id: number
  x: number
  y: number
  size: number
  depth: number
  parent_id: number | null
  quadrant: number | null
  indices: number[]
  leaf: boolean
  children: number[]
}

export interface QuadtreeResponse {
  points: number[][]
  capacity: number
  cells: QuadtreeCell[]
  cell_count: number
  leaf_count: number
  depth: number
  stored: number
  query: number[] | null
  visited: number[]
  matches: number[]
  bounds: { x: number; y: number; size: number }
}

export interface SkipListResponse {
  probability: number
  max_level: number
  levels_used: number
  towers: { key: number; height: number; rank: number }[]
  lanes: number[][]
  search_for: number | null
  search_trace: { level: number; rank: number; key: number; kind: string }[]
  comparisons: number
  found: boolean
  expected_height: number
}

export interface LruCacheResponse {
  capacity: number
  accesses: string[]
  steps: { step: number; key: string; hit: boolean; evicted: string | null; cache: string[] }[]
  cache: string[]
  hits: number
  misses: number
  evictions: number
  hit_rate: number
}

export interface OpenAddressingResponse {
  size: number
  probe: string
  table: (number | null)[]
  placements: { key: number; home: number; slot: number | null; trail: number[]; probes: number }[]
  lookups: { key: number; trail: number[]; probes: number; outcome: string }[]
  load_factor: number
  occupied: number
  average_probes: number
  worst_probes: number
  longest_cluster: number
  clusters: number[]
}

export interface WaterfallResponse {
  bars: { label: string; value: number; base: number; top: number; kind: string; running: number }[]
  start_value: number
  total: number
  net_change: number
  total_increase: number
  total_decrease: number
  min: number
  max: number
}

export interface ChordArc {
  source: number
  target: number
  start_angle: number
  end_angle: number
  value: number
}

export interface ChordResponse {
  names: string[]
  groups: {
    index: number
    name: string
    start_angle: number
    end_angle: number
    outgoing: number
    incoming: number
    self_flow: number
  }[]
  ribbons: {
    source: number
    target: number
    source_arc: ChordArc
    target_arc: ChordArc
    forward: number
    backward: number
    value: number
  }[]
  total: number
  padding: number
  balanced: boolean
}

export interface ParallelCoordinatesResponse {
  axes: { name: string; min: number; max: number; mean: number; median: number; inverted: boolean }[]
  records: { label: string | null; values: number[]; scaled: number[]; color_value: number | null }[]
  color_by: string | null
  neighbour_correlation: number[]
  row_count: number
}

export interface CalendarHeatmapResponse {
  cells: { date: string; value: number; week: number; weekday: number; bin: number; month: number; day: number }[]
  weeks: number
  week_start: string
  months: { label: string; year: number; week: number }[]
  breaks: number[]
  scheme: string
  start: string
  end: string
  total: number
  best_day: string
  min: number
  max: number
  mean: number
}

export interface ChoroplethRegion {
  region: string
  value: number
  bin: number
}

export interface ChoroplethResponse {
  atlas: string
  scheme: string
  regions: ChoroplethRegion[]
  breaks: number[]
  bin_counts: number[]
  min: number
  max: number
  mean: number
  median: number
  total: number
  highest: ChoroplethRegion[]
  lowest: ChoroplethRegion[]
}

export interface AtlasRegion {
  key: string
  name: string
  d: string
  aliases?: string[]
}

export interface Atlas {
  width: number
  height: number
  regions: AtlasRegion[]
}

export interface TopologicalFrame {
  removed: string | null
  order: string[]
  ready: string[]
  indegree: Record<string, number>
  relaxed: string[]
  note: string
}

export interface TopologicalResponse {
  nodes: string[]
  edges: { source: string; target: string }[]
  order: string[]
  frames: TopologicalFrame[]
  indegree: Record<string, number>
  acyclic: boolean
  cycle: string[]
  levels: Record<string, number>
}

export interface SurvivalResponse {
  curves: {
    name: string
    points: { time: number; survival: number; at_risk: number; events: number; censored: number; lower: number; upper: number }[]
    censored: { time: number; survival: number }[]
    subjects: number
    events: number
    median: number | null
    final_survival: number
  }[]
  confidence: number
  max_time: number
  subjects: number
  events: number
  censored: number
  log_rank_statistic: number | null
  log_rank_p_value: number | null
}

export interface ControlChartResponse {
  values: number[]
  labels: string[] | null
  centre: number
  upper: number
  lower: number
  sigma: number
  average_moving_range: number
  moving_range: number[]
  range_limit: number
  zones: number[][]
  violations: { index: number; rule: number; note: string }[]
  flagged: number[]
  in_control: boolean
  target: number | null
  capability: number | null
}

export interface DiagnosticsResponse {
  x: number[]
  y: number[]
  fitted: number[]
  residuals: number[]
  standardised: number[]
  leverage: number[]
  cooks: number[]
  root_standardised: number[]
  theoretical_quantiles: number[]
  sample_quantiles: number[]
  quantile_order: number[]
  slope: number
  intercept: number
  r_squared: number
  p_value: number
  residual_std: number
  shapiro_p: number | null
  durbin_watson: number | null
  influential: number[]
  high_leverage: number[]
  cooks_threshold: number
  leverage_threshold: number
}

export interface CandlestickResponse {
  bars: {
    label: string
    open: number
    high: number
    low: number
    close: number
    volume: number | null
    direction: string
    change: number
    change_percent: number
    range: number
  }[]
  averages: { window: number; values: (number | null)[] }[]
  low: number
  high: number
  first_close: number
  last_close: number
  total_change: number
  total_change_percent: number
  up_bars: number
  down_bars: number
  volatility: number
  max_volume: number | null
}

export interface FunnelResponse {
  stages: {
    label: string
    count: number
    from_previous: number
    from_top: number
    dropped: number
    drop_rate: number
    width: number
  }[]
  top: number
  bottom: number
  overall_conversion: number
  total_dropped: number
  worst_step: string | null
  worst_drop_rate: number
}

export interface SunburstResponse {
  nodes: {
    node_id: number
    parent_id: number | null
    label: string
    value: number
    depth: number
    start_angle: number
    end_angle: number
    share: number
    leaf: boolean
  }[]
  total: number
  depth: number
  leaves: number
  rings: number
}

export interface AvlNode {
  key: number
  depth: number
  parent: number | null
  side: string
  height: number
  balance: number
}

export interface AvlResponse {
  keys: number[]
  frames: {
    step: number
    inserted: number
    nodes: AvlNode[]
    rotations: { step: number; kind: string; pivot: number; key: number }[]
    height: number
    note: string
  }[]
  nodes: AvlNode[]
  height: number
  node_count: number
  rotations: { step: number; kind: string; pivot: number; key: number }[]
  rotation_count: number
  sorted_keys: number[]
  balanced: boolean
}
