import { ComponentType, lazy } from 'react'
import { ScreenType } from '@/enums/screenType'
import { Panel } from '@/types/api'

export interface ScreenProps {
  panel: Panel
}

type ScreenComponent = ComponentType<ScreenProps>

const Placeholder = lazy(() => import('@/screens/Placeholder'))

const IMPLEMENTED: Partial<Record<ScreenType, ScreenComponent>> = {
  [ScreenType.FUNCTION_2D]: lazy(() => import('@/screens/maths/Function2D')),
  [ScreenType.PARAMETRIC_POLAR]: lazy(() => import('@/screens/maths/ParametricPolar')),
  [ScreenType.IMPLICIT_CURVES]: lazy(() => import('@/screens/maths/ImplicitCurves')),
  [ScreenType.SURFACE_3D]: lazy(() => import('@/screens/maths/Surface3D')),
  [ScreenType.AREA_TANGENT]: lazy(() => import('@/screens/maths/AreaTangent')),
  [ScreenType.INEQUALITY_REGIONS]: lazy(() => import('@/screens/maths/InequalityRegions')),
  [ScreenType.CONICS]: lazy(() => import('@/screens/maths/Conics')),
  [ScreenType.VECTORS_FIELD]: lazy(() => import('@/screens/maths/VectorsField')),
  [ScreenType.MATRIX_TRANSFORM]: lazy(() => import('@/screens/maths/MatrixTransform')),
  [ScreenType.COMPLEX_PLANE]: lazy(() => import('@/screens/maths/ComplexPlane')),
  [ScreenType.CONTOUR_HEATMAP]: lazy(() => import('@/screens/maths/ContourHeatmap')),
  [ScreenType.SEQUENCES_SERIES]: lazy(() => import('@/screens/maths/SequencesSeries')),
  [ScreenType.GEOMETRY]: lazy(() => import('@/screens/maths/Geometry')),
  [ScreenType.TAYLOR_SERIES]: lazy(() => import('@/screens/maths/TaylorSeries')),
  [ScreenType.RIEMANN_SUMS]: lazy(() => import('@/screens/maths/RiemannSums')),
  [ScreenType.SLOPE_FIELD]: lazy(() => import('@/screens/maths/SlopeField')),
  [ScreenType.NEWTON_METHOD]: lazy(() => import('@/screens/maths/NewtonMethod')),
  [ScreenType.FOURIER_SERIES]: lazy(() => import('@/screens/maths/FourierSeries')),
  [ScreenType.LINEAR_PROGRAMMING]: lazy(() => import('@/screens/maths/LinearProgramming')),
  [ScreenType.EIGENVECTORS]: lazy(() => import('@/screens/maths/Eigenvectors')),

  [ScreenType.DISTRIBUTIONS]: lazy(() => import('@/screens/stats/Distributions')),
  [ScreenType.SHADED_PROBABILITY]: lazy(() => import('@/screens/stats/ShadedProbability')),
  [ScreenType.HISTOGRAM_CHARTS]: lazy(() => import('@/screens/stats/HistogramCharts')),
  [ScreenType.REGRESSION]: lazy(() => import('@/screens/stats/Regression')),
  [ScreenType.PROBABILITY_TREE]: lazy(() => import('@/screens/stats/ProbabilityTree')),
  [ScreenType.VENN]: lazy(() => import('@/screens/stats/Venn')),
  [ScreenType.DICE_GRID]: lazy(() => import('@/screens/stats/DiceGrid')),
  [ScreenType.MARKOV_CHAIN]: lazy(() => import('@/screens/stats/MarkovChain')),
  [ScreenType.RANDOM_WALK]: lazy(() => import('@/screens/stats/RandomWalk')),
  [ScreenType.BINOMIAL_VS_NORMAL]: lazy(() => import('@/screens/stats/BinomialVsNormal')),
  [ScreenType.CENTRAL_LIMIT]: lazy(() => import('@/screens/stats/CentralLimit')),
  [ScreenType.HYPOTHESIS_TEST]: lazy(() => import('@/screens/stats/HypothesisTest')),
  [ScreenType.CONFIDENCE_INTERVALS]: lazy(() => import('@/screens/stats/ConfidenceIntervals')),
  [ScreenType.BAYES_UPDATE]: lazy(() => import('@/screens/stats/BayesUpdate')),
  [ScreenType.LAW_OF_LARGE_NUMBERS]: lazy(() => import('@/screens/stats/LawOfLargeNumbers')),
  [ScreenType.MONTE_CARLO]: lazy(() => import('@/screens/stats/MonteCarlo')),
  [ScreenType.CONDITIONAL_PROBABILITY]: lazy(() => import('@/screens/stats/ConditionalProbability')),
  [ScreenType.JOINT_DISTRIBUTION]: lazy(() => import('@/screens/stats/JointDistribution')),
  [ScreenType.POISSON_PROCESS]: lazy(() => import('@/screens/stats/PoissonProcess')),
  [ScreenType.ECDF]: lazy(() => import('@/screens/stats/Ecdf')),
  [ScreenType.QQ_PLOT]: lazy(() => import('@/screens/stats/QqPlot')),
  [ScreenType.VIOLIN]: lazy(() => import('@/screens/stats/Violin')),

  [ScreenType.LINE_SERIES]: lazy(() => import('@/screens/charts/LineSeries')),
  [ScreenType.AREA_STACKED]: lazy(() => import('@/screens/charts/AreaStacked')),
  [ScreenType.GROUPED_BAR]: lazy(() => import('@/screens/charts/GroupedBar')),
  [ScreenType.MATRIX_HEATMAP]: lazy(() => import('@/screens/charts/MatrixHeatmap')),
  [ScreenType.SANKEY]: lazy(() => import('@/screens/charts/Sankey')),
  [ScreenType.TREEMAP]: lazy(() => import('@/screens/charts/Treemap')),
  [ScreenType.RADAR]: lazy(() => import('@/screens/charts/Radar')),
  [ScreenType.GANTT_TIMELINE]: lazy(() => import('@/screens/charts/GanttTimeline')),

  [ScreenType.GRAPH]: lazy(() => import('@/screens/dsa/Graph')),
  [ScreenType.TREE_HEAP]: lazy(() => import('@/screens/dsa/TreeHeap')),
  [ScreenType.DP_TABLE]: lazy(() => import('@/screens/dsa/DpTable')),
  [ScreenType.TRIE]: lazy(() => import('@/screens/dsa/Trie')),
  [ScreenType.SEGMENT_TREE]: lazy(() => import('@/screens/dsa/SegmentTree')),
  [ScreenType.FENWICK_TREE]: lazy(() => import('@/screens/dsa/FenwickTree')),
  [ScreenType.UNION_FIND]: lazy(() => import('@/screens/dsa/UnionFind')),
  [ScreenType.HASH_CHAINING]: lazy(() => import('@/screens/dsa/HashChaining')),
  [ScreenType.RECURSION_TREE]: lazy(() => import('@/screens/dsa/RecursionTree')),
  [ScreenType.INTERVALS]: lazy(() => import('@/screens/dsa/Intervals')),
  [ScreenType.WINDOW_POINTERS]: lazy(() => import('@/screens/dsa/WindowPointers')),
  [ScreenType.BITMASK]: lazy(() => import('@/screens/dsa/Bitmask')),
  [ScreenType.ALGORITHM_RESULT]: lazy(() => import('@/screens/dsa/AlgorithmResult')),
  [ScreenType.STATE_MACHINE]: lazy(() => import('@/screens/dsa/StateMachine')),
  [ScreenType.SORTING_STEPS]: lazy(() => import('@/screens/dsa/SortingSteps')),
  [ScreenType.GRAPH_TRAVERSAL]: lazy(() => import('@/screens/dsa/GraphTraversal')),
  [ScreenType.LINKED_LIST]: lazy(() => import('@/screens/dsa/LinkedList')),
  [ScreenType.STACK_QUEUE]: lazy(() => import('@/screens/dsa/StackQueue')),
  [ScreenType.BINARY_SEARCH]: lazy(() => import('@/screens/dsa/BinarySearch')),
  [ScreenType.MST_STEPS]: lazy(() => import('@/screens/dsa/MstSteps')),
  [ScreenType.HUFFMAN_TREE]: lazy(() => import('@/screens/dsa/HuffmanTree')),

  [ScreenType.DATA_TABLE]: lazy(() => import('@/screens/data/DataTable')),
}

export function resolveScreen(screenType: ScreenType): ScreenComponent {
  return IMPLEMENTED[screenType] ?? Placeholder
}

export function isImplemented(screenType: ScreenType): boolean {
  return screenType in IMPLEMENTED
}
