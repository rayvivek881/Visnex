import heapq
from typing import Dict, List, Tuple

from app.core.exceptions import InvalidInputError


def dijkstra(
  edges: List[Tuple[str, str, float]], source: str, target: str, directed: bool
) -> dict:
  """
  Find the cheapest route between two nodes using Dijkstra's algorithm.

  Args:
    edges (List[Tuple[str, str, float]]): Edges as source, target, weight.
    source (str): The node to start from.
    target (str): The node to reach.
    directed (bool): Whether edges may only be travelled in one direction.

  Returns:
    dict: The resolved path, its cost, and the distance to every node.
  """
  adjacency: Dict[str, List[Tuple[str, float]]] = {}

  for edge_source, edge_target, weight in edges:
    if weight < 0:
      raise InvalidInputError("Dijkstra cannot be used with negative weights")

    adjacency.setdefault(edge_source, []).append((edge_target, weight))
    adjacency.setdefault(edge_target, [])

    if not directed:
      adjacency[edge_target].append((edge_source, weight))

  if source not in adjacency:
    raise InvalidInputError(f"Source node {source} is not present in the edges")
  if target not in adjacency:
    raise InvalidInputError(f"Target node {target} is not present in the edges")

  distances: Dict[str, float] = {node: float("inf") for node in adjacency}
  previous: Dict[str, str] = {}
  distances[source] = 0.0
  visited = set()
  queue = [(0.0, source)]

  while queue:
    distance, node = heapq.heappop(queue)
    if node in visited:
      continue

    visited.add(node)
    if node == target:
      break

    for neighbour, weight in adjacency[node]:
      candidate = distance + weight
      if candidate < distances[neighbour]:
        distances[neighbour] = candidate
        previous[neighbour] = node
        heapq.heappush(queue, (candidate, neighbour))

  if distances[target] == float("inf"):
    return {"path": [], "total_cost": None, "distances": {}, "reachable": False}

  path = [target]
  while path[-1] != source:
    path.append(previous[path[-1]])
  path.reverse()

  reachable_distances = {
    node: value for node, value in distances.items() if value != float("inf")
  }

  return {
    "path": path,
    "total_cost": distances[target],
    "distances": reachable_distances,
    "reachable": True,
  }
