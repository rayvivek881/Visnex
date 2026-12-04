import heapq
from collections import deque
from typing import Dict, List, Tuple

from app.core.exceptions import InvalidInputError

MAX_VALUES = 80
MAX_FRAMES = 1200


def _frame(values, highlight=None, compare=None, sorted_from=None, note=""):
  """
  Build one playback frame for an array based algorithm.

  Args:
    values: The array as it stands.
    highlight: Indices being written.
    compare: Indices being compared.
    sorted_from: Index from which the tail is already final.
    note (str): A short line describing the step.

  Returns:
    dict: The frame.
  """
  return {
    "values": list(values),
    "highlight": list(highlight or []),
    "compare": list(compare or []),
    "sorted_from": sorted_from,
    "note": note,
  }


def sort_steps(values: List[float], algorithm: str) -> dict:
  """
  Record every comparison and swap a sorting algorithm makes.

  Args:
    values (List[float]): The array to sort.
    algorithm (str): bubble, selection, insertion, merge or quick.

  Returns:
    dict: The frames, the sorted array and the operation counts.
  """
  if not values:
    raise InvalidInputError("An array is required")
  if len(values) > MAX_VALUES:
    raise InvalidInputError(f"At most {MAX_VALUES} values can be animated")

  algorithm = (algorithm or "bubble").lower()
  working = list(values)
  frames = [_frame(working, note="start")]
  counts = {"comparisons": 0, "swaps": 0}

  def record(**kwargs):
    if len(frames) < MAX_FRAMES:
      frames.append(_frame(working, **kwargs))

  if algorithm == "bubble":
    n = len(working)
    for i in range(n):
      for j in range(n - i - 1):
        counts["comparisons"] += 1
        record(compare=[j, j + 1], sorted_from=n - i, note=f"compare {j} and {j + 1}")
        if working[j] > working[j + 1]:
          working[j], working[j + 1] = working[j + 1], working[j]
          counts["swaps"] += 1
          record(highlight=[j, j + 1], sorted_from=n - i, note="swap")

  elif algorithm == "selection":
    n = len(working)
    for i in range(n):
      smallest = i
      for j in range(i + 1, n):
        counts["comparisons"] += 1
        record(compare=[smallest, j], sorted_from=i, note=f"looking for the smallest from {i}")
        if working[j] < working[smallest]:
          smallest = j
      if smallest != i:
        working[i], working[smallest] = working[smallest], working[i]
        counts["swaps"] += 1
        record(highlight=[i, smallest], sorted_from=i, note=f"place the smallest at {i}")

  elif algorithm == "insertion":
    for i in range(1, len(working)):
      key = working[i]
      j = i - 1
      record(compare=[i], note=f"take {key}")
      while j >= 0 and working[j] > key:
        counts["comparisons"] += 1
        working[j + 1] = working[j]
        counts["swaps"] += 1
        record(highlight=[j, j + 1], note="shift right")
        j -= 1
      working[j + 1] = key
      record(highlight=[j + 1], note="insert")

  elif algorithm == "quick":
    def partition(low, high):
      pivot = working[high]
      i = low - 1
      record(compare=[high], note=f"pivot {pivot}")
      for j in range(low, high):
        counts["comparisons"] += 1
        record(compare=[j, high], note=f"compare with pivot {pivot}")
        if working[j] <= pivot:
          i += 1
          working[i], working[j] = working[j], working[i]
          counts["swaps"] += 1
          record(highlight=[i, j], note="swap into the smaller side")
      working[i + 1], working[high] = working[high], working[i + 1]
      counts["swaps"] += 1
      record(highlight=[i + 1, high], note="place the pivot")
      return i + 1

    def quicksort(low, high):
      if low < high:
        pivot = partition(low, high)
        quicksort(low, pivot - 1)
        quicksort(pivot + 1, high)

    quicksort(0, len(working) - 1)

  elif algorithm == "merge":
    def merge_sort(low, high):
      if high - low <= 1:
        return
      mid = (low + high) // 2
      merge_sort(low, mid)
      merge_sort(mid, high)

      merged = []
      left, right = low, mid
      while left < mid and right < high:
        counts["comparisons"] += 1
        record(compare=[left, right], note=f"merge {low} to {high - 1}")
        if working[left] <= working[right]:
          merged.append(working[left])
          left += 1
        else:
          merged.append(working[right])
          right += 1
      merged.extend(working[left:mid])
      merged.extend(working[right:high])

      for offset, value in enumerate(merged):
        working[low + offset] = value
      counts["swaps"] += len(merged)
      record(highlight=list(range(low, high)), note="write the merged run back")

    merge_sort(0, len(working))

  else:
    raise InvalidInputError(
      "Algorithm must be bubble, selection, insertion, merge or quick"
    )

  frames.append(_frame(working, sorted_from=0, note="sorted"))

  return {
    "algorithm": algorithm,
    "frames": frames,
    "sorted": working,
    "comparisons": counts["comparisons"],
    "swaps": counts["swaps"],
  }


def binary_search_steps(values: List[float], target: float) -> dict:
  """
  Record each narrowing step of a binary search.

  Args:
    values (List[float]): A sorted array.
    target (float): The value being looked for.

  Returns:
    dict: The frames and whether the target was found.
  """
  if not values:
    raise InvalidInputError("An array is required")

  ordered = sorted(values)
  low, high = 0, len(ordered) - 1
  frames = []
  found = None

  while low <= high:
    mid = (low + high) // 2
    frames.append(
      {
        "low": low,
        "high": high,
        "mid": mid,
        "value": ordered[mid],
        "note": f"middle is {ordered[mid]}",
      }
    )

    if ordered[mid] == target:
      found = mid
      frames[-1]["note"] = f"found {target} at {mid}"
      break
    if ordered[mid] < target:
      low = mid + 1
      frames[-1]["note"] = f"{ordered[mid]} is below {target}, go right"
    else:
      high = mid - 1
      frames[-1]["note"] = f"{ordered[mid]} is above {target}, go left"

  return {
    "values": ordered,
    "target": target,
    "frames": frames,
    "found_at": found,
    "comparisons": len(frames),
  }


def traversal_steps(
  edges: List[Tuple[str, str]], start: str, mode: str, directed: bool
) -> dict:
  """
  Walk a graph breadth first or depth first, one visit at a time.

  Args:
    edges (List[Tuple[str, str]]): The edges.
    start (str): Where to begin.
    mode (str): bfs or dfs.
    directed (bool): Whether edges run one way.

  Returns:
    dict: The visit order and the frontier at every step.
  """
  adjacency: Dict[str, List[str]] = {}
  for source, target in edges:
    adjacency.setdefault(source, []).append(target)
    adjacency.setdefault(target, [])
    if not directed:
      adjacency[target].append(source)

  if start not in adjacency:
    raise InvalidInputError(f"Start node {start} is not in the graph")

  mode = (mode or "bfs").lower()
  if mode not in ("bfs", "dfs"):
    raise InvalidInputError("Mode must be bfs or dfs")

  visited: List[str] = []
  seen = {start}
  frontier = deque([start])
  frames = []

  while frontier:
    node = frontier.popleft() if mode == "bfs" else frontier.pop()
    visited.append(node)

    neighbours = sorted(set(adjacency.get(node, [])))
    added = []
    for neighbour in neighbours:
      if neighbour not in seen:
        seen.add(neighbour)
        frontier.append(neighbour)
        added.append(neighbour)

    frames.append(
      {
        "current": node,
        "visited": list(visited),
        "frontier": list(frontier),
        "discovered": added,
        "note": f"visit {node}"
        + (f", queue {', '.join(added)}" if added else ""),
      }
    )

  return {
    "mode": mode,
    "start": start,
    "order": visited,
    "frames": frames,
  }


def mst_steps(edges: List[dict], algorithm: str) -> dict:
  """
  Build a minimum spanning tree edge by edge.

  Args:
    edges (List[dict]): Each with source, target and weight.
    algorithm (str): kruskal or prim.

  Returns:
    dict: Every considered edge, whether it was taken, and the total weight.
  """
  if not edges:
    raise InvalidInputError("At least one edge is required")

  algorithm = (algorithm or "kruskal").lower()
  nodes = sorted({edge["source"] for edge in edges} | {edge["target"] for edge in edges})
  frames = []
  chosen = []
  total = 0.0

  if algorithm == "kruskal":
    parent = {node: node for node in nodes}

    def find(node):
      while parent[node] != node:
        parent[node] = parent[parent[node]]
        node = parent[node]
      return node

    for edge in sorted(edges, key=lambda item: item["weight"]):
      a, b = find(edge["source"]), find(edge["target"])
      accepted = a != b
      if accepted:
        parent[b] = a
        chosen.append(edge)
        total += float(edge["weight"])

      frames.append(
        {
          "edge": {"source": edge["source"], "target": edge["target"], "weight": edge["weight"]},
          "accepted": accepted,
          "chosen": [dict(item) for item in chosen],
          "total": total,
          "note": "take it" if accepted else "skip, it would make a cycle",
        }
      )

  elif algorithm == "prim":
    adjacency: Dict[str, List[Tuple[float, str, str]]] = {node: [] for node in nodes}
    for edge in edges:
      weight = float(edge["weight"])
      adjacency[edge["source"]].append((weight, edge["source"], edge["target"]))
      adjacency[edge["target"]].append((weight, edge["target"], edge["source"]))

    start = nodes[0]
    inside = {start}
    queue = list(adjacency[start])
    heapq.heapify(queue)

    while queue and len(inside) < len(nodes):
      weight, source, target = heapq.heappop(queue)
      accepted = target not in inside

      if accepted:
        inside.add(target)
        chosen.append({"source": source, "target": target, "weight": weight})
        total += weight
        for item in adjacency[target]:
          if item[2] not in inside:
            heapq.heappush(queue, item)

      frames.append(
        {
          "edge": {"source": source, "target": target, "weight": weight},
          "accepted": accepted,
          "chosen": [dict(item) for item in chosen],
          "total": total,
          "note": "take it" if accepted else "skip, already reached",
        }
      )

  else:
    raise InvalidInputError("Algorithm must be kruskal or prim")

  return {
    "algorithm": algorithm,
    "nodes": nodes,
    "frames": frames,
    "chosen": chosen,
    "total_weight": total,
  }


def huffman_tree(symbols: List[str], weights: List[float]) -> dict:
  """
  Build a Huffman tree and read the code off it.

  Args:
    symbols (List[str]): The symbols to encode.
    weights (List[float]): How often each occurs.

  Returns:
    dict: The tree nodes, the codes and the average code length.
  """
  if len(symbols) != len(weights):
    raise InvalidInputError("Give one weight for every symbol")
  if len(symbols) < 2:
    raise InvalidInputError("At least two symbols are needed")

  nodes = []
  heap = []

  for index, (symbol, weight) in enumerate(zip(symbols, weights)):
    nodes.append(
      {"id": index, "symbol": symbol, "weight": float(weight), "left": None, "right": None}
    )
    heapq.heappush(heap, (float(weight), index, index))

  counter = len(symbols)
  merges = []

  while len(heap) > 1:
    left_weight, _, left = heapq.heappop(heap)
    right_weight, _, right = heapq.heappop(heap)

    nodes.append(
      {
        "id": counter,
        "symbol": None,
        "weight": left_weight + right_weight,
        "left": left,
        "right": right,
      }
    )
    merges.append(
      {
        "left": left,
        "right": right,
        "parent": counter,
        "weight": left_weight + right_weight,
      }
    )
    heapq.heappush(heap, (left_weight + right_weight, counter, counter))
    counter += 1

  root = heap[0][2]
  codes: Dict[str, str] = {}

  def walk(node_id, prefix):
    node = nodes[node_id]
    if node["symbol"] is not None:
      codes[node["symbol"]] = prefix or "0"
      return
    if node["left"] is not None:
      walk(node["left"], prefix + "0")
    if node["right"] is not None:
      walk(node["right"], prefix + "1")

  walk(root, "")

  total_weight = sum(weights) or 1
  average = sum(
    weights[index] * len(codes[symbols[index]]) for index in range(len(symbols))
  ) / total_weight

  return {
    "nodes": nodes,
    "root": root,
    "codes": codes,
    "merges": merges,
    "average_length": float(average),
  }


def topological_steps(
  edges: List[Tuple[str, str]], nodes: List[str]
) -> dict:
  """
  Order a directed graph with Kahn's algorithm, one removal at a time.

  Every vertex with nothing pointing at it is ready to go next, so the
  algorithm repeatedly takes one, records it, and decrements the in-degree of
  everything it pointed to. Whatever is left when nothing is ready sits on a
  cycle, which is how this also answers whether the graph is acyclic at all.

  Args:
    edges (List[Tuple[str, str]]): The directed edges, source first.
    nodes (List[str]): Vertices to include even when no edge mentions them.

  Returns:
    dict: The order, each removal as a frame, and any cycle that blocked it.
  """
  adjacency: Dict[str, List[str]] = {}
  indegree: Dict[str, int] = {}

  for name in nodes or []:
    marker = str(name).strip()
    if marker:
      adjacency.setdefault(marker, [])
      indegree.setdefault(marker, 0)

  for source, target in edges:
    source, target = str(source).strip(), str(target).strip()
    if not source or not target:
      raise InvalidInputError("Every edge needs a source and a target")

    adjacency.setdefault(source, [])
    adjacency.setdefault(target, [])
    indegree.setdefault(source, 0)
    indegree.setdefault(target, 0)

    adjacency[source].append(target)
    indegree[target] += 1

  if not adjacency:
    raise InvalidInputError("At least one edge or node is required")

  if len(adjacency) > MAX_VALUES:
    raise InvalidInputError(f"At most {MAX_VALUES} vertices are supported")

  remaining = dict(indegree)
  ready = sorted(name for name, count in remaining.items() if count == 0)
  order: List[str] = []
  frames = []

  frames.append(
    {
      "removed": None,
      "order": [],
      "ready": list(ready),
      "indegree": dict(remaining),
      "relaxed": [],
      "note": f"{len(ready)} vertex with nothing pointing at it"
      if len(ready) == 1
      else f"{len(ready)} vertices with nothing pointing at them",
    }
  )

  while ready:
    current = ready.pop(0)
    order.append(current)
    relaxed = []

    for target in sorted(adjacency[current]):
      remaining[target] -= 1
      relaxed.append(target)
      if remaining[target] == 0:
        ready.append(target)

    ready.sort()

    frames.append(
      {
        "removed": current,
        "order": list(order),
        "ready": list(ready),
        "indegree": dict(remaining),
        "relaxed": relaxed,
        "note": f"take {current}, freeing {', '.join(relaxed)}"
        if relaxed
        else f"take {current}, it pointed at nothing",
      }
    )

  cycle = sorted(name for name in adjacency if name not in set(order))

  return {
    "nodes": sorted(adjacency),
    "edges": [
      {"source": source, "target": target}
      for source in sorted(adjacency)
      for target in sorted(adjacency[source])
    ],
    "order": order,
    "frames": frames,
    "indegree": dict(indegree),
    "acyclic": not cycle,
    "cycle": cycle,
    "levels": _depth_levels(adjacency, indegree),
  }


def _depth_levels(
  adjacency: Dict[str, List[str]], indegree: Dict[str, int]
) -> Dict[str, int]:
  """
  Give every vertex the length of the longest path that reaches it.

  Drawing a DAG in these layers puts every edge pointing the same way down
  the page, which is what makes the ordering readable.

  Args:
    adjacency (Dict[str, List[str]]): Outgoing edges per vertex.
    indegree (Dict[str, int]): How many edges point at each vertex.

  Returns:
    Dict[str, int]: The layer each vertex belongs in.
  """
  level = {name: 0 for name in adjacency}
  remaining = dict(indegree)
  ready = sorted(name for name, count in remaining.items() if count == 0)

  while ready:
    current = ready.pop(0)
    for target in adjacency[current]:
      level[target] = max(level[target], level[current] + 1)
      remaining[target] -= 1
      if remaining[target] == 0:
        ready.append(target)
    ready.sort()

  return level
