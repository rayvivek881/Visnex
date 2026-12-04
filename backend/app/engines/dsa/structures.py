import hashlib
import math
import random
from typing import Dict, List, Optional

from app.core.exceptions import InvalidInputError

MAX_KEYS = 400
MAX_BITS = 4096
MAX_TABLE = 512
MAX_POINTS = 600
MAX_DEPTH = 8

PROBE_KINDS = ("linear", "quadratic", "double")


def _hash(value: str, seed: int) -> int:
  """
  A seeded digest, so every run of a panel produces the same picture.

  Blake2b is used rather than a hand rolled hash because the Bloom filter
  panel compares its measured error rate against the theoretical one, and a
  hash that spreads unevenly makes that comparison meaningless.

  Args:
    value (str): The text to hash.
    seed (int): A seed mixed into the digest.

  Returns:
    int: An unsigned 64 bit digest.
  """
  digest = hashlib.blake2b(
    value.encode("utf-8"), digest_size=8, salt=str(seed).encode("utf-8")
  )

  return int.from_bytes(digest.digest(), "big")


def _keys(values: List, limit: int = MAX_KEYS) -> List:
  """
  Validate a key list and strip repeats while keeping the given order.

  Args:
    values (List): The raw keys.
    limit (int): The largest list accepted.

  Returns:
    List: The cleaned keys.
  """
  if not values:
    raise InvalidInputError("At least one key is required")

  if len(values) > limit:
    raise InvalidInputError(f"At most {limit} keys are supported")

  seen = set()
  cleaned = []

  for value in values:
    marker = str(value)
    if marker in seen:
      continue
    seen.add(marker)
    cleaned.append(value)

  return cleaned


def b_tree(keys: List[float], degree: int, search_for: Optional[float]) -> dict:
  """
  Insert keys into a B-tree and return every node laid out for drawing.

  Splitting happens on the way down, as in the textbook insertion, so a node
  is never left overfull. Each split is recorded so the panel can narrate how
  the tree grew, and the final structure is returned as a flat node list.

  Args:
    keys (List[float]): The keys to insert, in order.
    degree (int): The minimum degree, so each node holds up to 2t-1 keys.
    search_for (Optional[float]): A key whose lookup path is highlighted.

  Returns:
    dict: The nodes, the growth events and the highlighted search path.
  """
  cleaned = _keys(keys)
  degree = int(degree)

  if degree < 2:
    raise InvalidInputError("The minimum degree must be at least two")

  if degree > 8:
    raise InvalidInputError("A minimum degree above eight is too wide to draw")

  maximum = 2 * degree - 1
  nodes: Dict[int, dict] = {0: {"keys": [], "children": [], "leaf": True}}
  root = 0
  counter = 1
  events: List[dict] = []

  def split(parent: int, position: int) -> None:
    full = nodes[parent]["children"][position]
    source = nodes[full]
    nonlocal counter

    middle = source["keys"][degree - 1]
    sibling = counter
    counter += 1

    nodes[sibling] = {
      "keys": source["keys"][degree:],
      "children": source["children"][degree:] if not source["leaf"] else [],
      "leaf": source["leaf"],
    }
    source["keys"] = source["keys"][: degree - 1]
    source["children"] = source["children"][:degree] if not source["leaf"] else []

    nodes[parent]["keys"].insert(position, middle)
    nodes[parent]["children"].insert(position + 1, sibling)

    events.append({"kind": "split", "key": middle, "node": full, "sibling": sibling})

  for key in cleaned:
    if len(nodes[root]["keys"]) == maximum:
      fresh = counter
      counter += 1
      nodes[fresh] = {"keys": [], "children": [root], "leaf": False}
      root = fresh
      split(root, 0)
      events.append({"kind": "grow", "key": key, "node": root, "sibling": None})

    current = root
    while True:
      node = nodes[current]

      if node["leaf"]:
        position = 0
        while position < len(node["keys"]) and key > node["keys"][position]:
          position += 1
        node["keys"].insert(position, key)
        break

      position = 0
      while position < len(node["keys"]) and key > node["keys"][position]:
        position += 1

      if len(nodes[node["children"][position]]["keys"]) == maximum:
        split(current, position)
        if key > node["keys"][position]:
          position += 1

      current = node["children"][position]

  flat: List[dict] = []
  order: List[float] = []

  def walk(node_id: int, depth: int, parent: Optional[int], slot: int) -> None:
    node = nodes[node_id]
    flat.append(
      {
        "node_id": node_id,
        "keys": node["keys"],
        "children": node["children"],
        "leaf": node["leaf"],
        "depth": depth,
        "parent_id": parent,
        "slot": slot,
      }
    )

    for index, key in enumerate(node["keys"]):
      if not node["leaf"]:
        walk(node["children"][index], depth + 1, node_id, index)
      order.append(key)

    if not node["leaf"]:
      walk(node["children"][-1], depth + 1, node_id, len(node["keys"]))

  walk(root, 0, None, 0)

  path: List[int] = []
  found = False

  if search_for is not None:
    current = root
    while True:
      path.append(current)
      node = nodes[current]

      if search_for in node["keys"]:
        found = True
        break

      if node["leaf"]:
        break

      position = 0
      while position < len(node["keys"]) and search_for > node["keys"][position]:
        position += 1
      current = node["children"][position]

  heights = {entry["depth"] for entry in flat if entry["leaf"]}

  return {
    "degree": degree,
    "max_keys": maximum,
    "root_id": root,
    "nodes": sorted(flat, key=lambda entry: (entry["depth"], entry["slot"])),
    "height": max(entry["depth"] for entry in flat) + 1,
    "node_count": len(flat),
    "key_count": len(order),
    "sorted_keys": order,
    "balanced": len(heights) == 1,
    "events": events,
    "search_for": search_for,
    "search_path": path,
    "found": found,
  }


def bloom_filter(
  items: List[str],
  queries: List[str],
  bits: int,
  hashes: int,
) -> dict:
  """
  Fill a Bloom filter and test it, reporting every bit each key touches.

  Positions come from double hashing two seeded digests, which is the standard
  way to get k independent looking hash functions out of two real ones.

  Args:
    items (List[str]): The keys inserted into the filter.
    queries (List[str]): The keys to test afterwards.
    bits (int): Size of the bit array.
    hashes (int): How many hash functions to apply.

  Returns:
    dict: The bit array, per key positions, query verdicts and error rates.
  """
  inserted = [str(item).strip() for item in items if str(item).strip()]

  if not inserted:
    raise InvalidInputError("At least one item is required")

  if len(inserted) > MAX_KEYS:
    raise InvalidInputError(f"At most {MAX_KEYS} items are supported")

  bits = int(bits)
  hashes = int(hashes)

  if not 8 <= bits <= MAX_BITS:
    raise InvalidInputError(f"The bit array must hold between 8 and {MAX_BITS} bits")

  if not 1 <= hashes <= 12:
    raise InvalidInputError("Between one and twelve hash functions are supported")

  def positions_for(value: str) -> List[int]:
    first = _hash(value, 1)
    second = _hash(value, 2) | 1
    return [int((first + index * second) % bits) for index in range(hashes)]

  array = [0] * bits
  entries = []

  for item in inserted:
    spots = positions_for(item)
    collisions = sum(1 for spot in spots if array[spot])
    for spot in spots:
      array[spot] = 1
    entries.append({"item": item, "positions": spots, "already_set": collisions})

  truth = set(inserted)
  results = []

  for query in [str(value).strip() for value in queries if str(value).strip()]:
    spots = positions_for(query)
    present = all(array[spot] for spot in spots)
    results.append(
      {
        "item": query,
        "positions": spots,
        "probably_present": present,
        "truly_present": query in truth,
        "false_positive": present and query not in truth,
      }
    )

  filled = sum(array)
  count = len(inserted)
  load = hashes * count / bits
  predicted = (1 - math.exp(-load)) ** hashes
  optimal = max(1, round((bits / count) * math.log(2)))

  return {
    "bits": bits,
    "hashes": hashes,
    "items": entries,
    "array": array,
    "filled": filled,
    "fill_ratio": filled / bits,
    "item_count": count,
    "queries": results,
    "false_positives": sum(1 for result in results if result["false_positive"]),
    "predicted_error_rate": predicted,
    "optimal_hashes": optimal,
    "bits_per_item": bits / count,
  }


def quadtree(
  points: List[List[float]],
  capacity: int,
  query: Optional[List[float]],
) -> dict:
  """
  Insert points into a quadtree and return every cell it subdivided into.

  A cell splits once it holds more than the capacity, and the points it held
  move down into whichever quadrant contains them, which is why a dense corner
  ends up with far smaller cells than an empty one.

  Args:
    points (List[List[float]]): The points to insert.
    capacity (int): How many points a cell holds before it splits.
    query (Optional[List[float]]): A rectangle as x, y, width, height.

  Returns:
    dict: Every cell, the points, and the result of the range query.
  """
  if not points:
    raise InvalidInputError("At least one point is required")

  if len(points) > MAX_POINTS:
    raise InvalidInputError(f"At most {MAX_POINTS} points are supported")

  cleaned = []
  for point in points:
    if len(point) < 2:
      raise InvalidInputError("Every point needs an x and a y value")
    x, y = float(point[0]), float(point[1])
    if not (math.isfinite(x) and math.isfinite(y)):
      raise InvalidInputError("Every coordinate must be a finite number")
    cleaned.append((x, y))

  capacity = max(1, min(int(capacity), 16))

  xs = [point[0] for point in cleaned]
  ys = [point[1] for point in cleaned]
  pad = max(1e-6, 0.04 * max(max(xs) - min(xs), max(ys) - min(ys), 1.0))

  left, bottom = min(xs) - pad, min(ys) - pad
  side = max(max(xs) - left, max(ys) - bottom) + pad

  cells: List[dict] = [
    {
      "cell_id": 0,
      "x": left,
      "y": bottom,
      "size": side,
      "depth": 0,
      "parent_id": None,
      "quadrant": None,
      "indices": [],
      "leaf": True,
    }
  ]

  def subdivide(cell_id: int) -> None:
    cell = cells[cell_id]
    half = cell["size"] / 2
    cell["leaf"] = False

    for quadrant, (dx, dy) in enumerate(((0, 1), (1, 1), (0, 0), (1, 0))):
      cells.append(
        {
          "cell_id": len(cells),
          "x": cell["x"] + dx * half,
          "y": cell["y"] + dy * half,
          "size": half,
          "depth": cell["depth"] + 1,
          "parent_id": cell_id,
          "quadrant": quadrant,
          "indices": [],
          "leaf": True,
        }
      )

    cell["children"] = [len(cells) - 4 + offset for offset in range(4)]
    moving = cell["indices"]
    cell["indices"] = []

    for index in moving:
      place(cell_id, index)

  def place(cell_id: int, index: int) -> None:
    cell = cells[cell_id]

    if cell["leaf"]:
      cell["indices"].append(index)
      if len(cell["indices"]) > capacity and cell["depth"] < MAX_DEPTH:
        subdivide(cell_id)
      return

    x, y = cleaned[index]
    half = cell["size"] / 2
    right = x >= cell["x"] + half
    top = y >= cell["y"] + half
    quadrant = (1 if right else 0) + (0 if top else 2)
    place(cell["children"][quadrant], index)

  for index in range(len(cleaned)):
    place(0, index)

  for cell in cells:
    cell.setdefault("children", [])

  visited: List[int] = []
  matches: List[int] = []

  if query and len(query) >= 4:
    qx, qy, qw, qh = (float(value) for value in query[:4])

    def search(cell_id: int) -> None:
      cell = cells[cell_id]

      if (
        cell["x"] > qx + qw
        or cell["x"] + cell["size"] < qx
        or cell["y"] > qy + qh
        or cell["y"] + cell["size"] < qy
      ):
        return

      visited.append(cell_id)

      if cell["leaf"]:
        for index in cell["indices"]:
          x, y = cleaned[index]
          if qx <= x <= qx + qw and qy <= y <= qy + qh:
            matches.append(index)
        return

      for child in cell["children"]:
        search(child)

    search(0)

  leaves = [cell for cell in cells if cell["leaf"]]

  return {
    "points": [[x, y] for x, y in cleaned],
    "capacity": capacity,
    "cells": cells,
    "cell_count": len(cells),
    "leaf_count": len(leaves),
    "depth": max(cell["depth"] for cell in cells),
    "stored": sum(len(cell["indices"]) for cell in leaves),
    "query": query if query and len(query) >= 4 else None,
    "visited": visited,
    "matches": matches,
    "bounds": {"x": left, "y": bottom, "size": side},
  }


def skip_list(
  keys: List[float],
  probability: float,
  max_level: int,
  search_for: Optional[float],
  seed: Optional[int],
) -> dict:
  """
  Build a skip list and trace a search down through its express lanes.

  Each key is promoted to the next level with a fixed probability, which is
  what makes the search logarithmic on average without any rebalancing.

  Args:
    keys (List[float]): The keys to insert.
    probability (float): Chance a key is promoted one more level.
    max_level (int): The tallest tower allowed.
    search_for (Optional[float]): A key whose descent is highlighted.
    seed (Optional[int]): Seed for reproducible tower heights.

  Returns:
    dict: Every tower, the level lists and the search trace.
  """
  cleaned = _keys(keys, 120)
  probability = float(probability)

  if not 0.05 <= probability <= 0.9:
    raise InvalidInputError("The promotion probability must sit between 0.05 and 0.9")

  max_level = max(1, min(int(max_level), 8))

  generator = random.Random(seed if seed is not None else 20240517)
  ordered = sorted(cleaned)

  towers = []
  for index, key in enumerate(ordered):
    height = 1
    while height < max_level and generator.random() < probability:
      height += 1
    towers.append({"key": key, "height": height, "rank": index})

  used_levels = max(tower["height"] for tower in towers)
  levels = [
    [tower["rank"] for tower in towers if tower["height"] > level]
    for level in range(used_levels)
  ]

  trace: List[dict] = []
  found = False
  comparisons = 0

  if search_for is not None:
    position = -1
    for level in range(used_levels - 1, -1, -1):
      lane = levels[level]
      while True:
        following = [rank for rank in lane if rank > position]
        if not following:
          break
        candidate = following[0]
        comparisons += 1
        if towers[candidate]["key"] <= search_for:
          position = candidate
          trace.append(
            {"level": level, "rank": candidate, "key": towers[candidate]["key"], "kind": "advance"}
          )
          if towers[candidate]["key"] == search_for:
            found = True
            break
        else:
          trace.append(
            {"level": level, "rank": candidate, "key": towers[candidate]["key"], "kind": "overshoot"}
          )
          break
      if found:
        break

  return {
    "probability": probability,
    "max_level": max_level,
    "levels_used": used_levels,
    "towers": towers,
    "lanes": levels,
    "search_for": search_for,
    "search_trace": trace,
    "comparisons": comparisons,
    "found": found,
    "expected_height": 1 / (1 - probability),
  }


def lru_cache(capacity: int, accesses: List[str]) -> dict:
  """
  Replay a sequence of reads through an LRU cache, step by step.

  Every step records the whole cache in recency order, so the panel can show
  the item that moved to the front and the one that fell off the back.

  Args:
    capacity (int): How many entries the cache holds.
    accesses (List[str]): The keys read, in order.

  Returns:
    dict: Each step, the final cache and the hit statistics.
  """
  capacity = int(capacity)

  if not 1 <= capacity <= 16:
    raise InvalidInputError("The capacity must sit between one and sixteen")

  sequence = [str(value).strip() for value in accesses if str(value).strip()]

  if not sequence:
    raise InvalidInputError("At least one access is required")

  if len(sequence) > 200:
    raise InvalidInputError("At most 200 accesses are supported")

  order: List[str] = []
  steps = []
  hits = 0
  evictions = 0

  for index, key in enumerate(sequence):
    hit = key in order
    evicted = None

    if hit:
      order.remove(key)
      hits += 1
    elif len(order) == capacity:
      evicted = order.pop()
      evictions += 1

    order.insert(0, key)

    steps.append(
      {
        "step": index,
        "key": key,
        "hit": hit,
        "evicted": evicted,
        "cache": list(order),
      }
    )

  return {
    "capacity": capacity,
    "accesses": sequence,
    "steps": steps,
    "cache": list(order),
    "hits": hits,
    "misses": len(sequence) - hits,
    "evictions": evictions,
    "hit_rate": hits / len(sequence),
  }


def open_addressing(
  keys: List[int],
  size: int,
  probe: str,
  lookups: List[int],
) -> dict:
  """
  Fill a hash table with open addressing and count every probe.

  Linear probing walks forward one slot at a time and so builds long runs,
  quadratic probing spreads the retries out, and double hashing uses a second
  digest as the stride. The probe sequence of each key is returned in full.

  Args:
    keys (List[int]): The keys to insert.
    size (int): How many slots the table has.
    probe (str): One of linear, quadratic or double.
    lookups (List[int]): Keys to look up once the table is filled.

  Returns:
    dict: The table, the probe trail of every key and the cluster sizes.
  """
  if probe not in PROBE_KINDS:
    raise InvalidInputError(f"Probe must be one of {', '.join(PROBE_KINDS)}")

  size = int(size)

  if not 4 <= size <= MAX_TABLE:
    raise InvalidInputError(f"The table must have between 4 and {MAX_TABLE} slots")

  cleaned = _keys(keys, size)

  if len(cleaned) > size:
    raise InvalidInputError("There are more keys than slots")

  def sequence_for(key: int) -> List[int]:
    start = int(key) % size
    if probe == "linear":
      return [(start + step) % size for step in range(size)]
    if probe == "quadratic":
      return [(start + step * step) % size for step in range(size)]
    stride = 1 + (int(key) % (size - 1))
    return [(start + step * stride) % size for step in range(size)]

  table: List[Optional[int]] = [None] * size
  placements = []

  for key in cleaned:
    trail = []
    landed = None

    for slot in sequence_for(int(key)):
      trail.append(slot)
      if table[slot] is None:
        table[slot] = int(key)
        landed = slot
        break

    placements.append(
      {
        "key": int(key),
        "home": int(key) % size,
        "slot": landed,
        "trail": trail,
        "probes": len(trail),
      }
    )

  searches = []
  for key in lookups or []:
    trail = []
    outcome = "missing"

    for slot in sequence_for(int(key)):
      trail.append(slot)
      if table[slot] is None:
        break
      if table[slot] == int(key):
        outcome = "found"
        break

    searches.append(
      {"key": int(key), "trail": trail, "probes": len(trail), "outcome": outcome}
    )

  occupied = sum(1 for slot in table if slot is not None)
  clusters: List[int] = []

  if occupied == size:
    clusters.append(size)
  elif occupied:
    start = next(index for index in range(size) if table[index] is None)
    run = 0
    for offset in range(size):
      if table[(start + offset) % size] is not None:
        run += 1
      elif run:
        clusters.append(run)
        run = 0
    if run:
      clusters.append(run)
  probes = [entry["probes"] for entry in placements if entry["slot"] is not None]

  return {
    "size": size,
    "probe": probe,
    "table": table,
    "placements": placements,
    "lookups": searches,
    "load_factor": occupied / size,
    "occupied": occupied,
    "average_probes": sum(probes) / len(probes) if probes else 0.0,
    "worst_probes": max(probes) if probes else 0,
    "longest_cluster": max(clusters) if clusters else 0,
    "clusters": clusters,
  }


ROTATION_NAMES = {
  "LL": "right rotation",
  "RR": "left rotation",
  "LR": "left then right",
  "RL": "right then left",
}


def avl_tree(keys: List[float]) -> dict:
  """
  Insert keys into an AVL tree, recording the shape after every step.

  A node is rebalanced the moment its two subtrees differ in height by more
  than one, so the tree never drifts more than a constant factor away from
  perfectly balanced. Each insertion is returned as its own snapshot, with
  any rotation named, so the panel can replay how the shape was restored.

  Args:
    keys (List[float]): The keys to insert, in order.

  Returns:
    dict: Every snapshot, the final nodes and the rotation log.
  """
  cleaned = _keys(keys, 60)

  left: Dict[int, Optional[int]] = {}
  right: Dict[int, Optional[int]] = {}
  value: Dict[int, float] = {}
  height: Dict[int, int] = {}
  counter = [0]
  rotations: List[dict] = []

  def make(key: float) -> int:
    node = counter[0]
    counter[0] += 1
    value[node] = key
    left[node] = right[node] = None
    height[node] = 1
    return node

  def tall(node: Optional[int]) -> int:
    return height[node] if node is not None else 0

  def refresh(node: int) -> None:
    height[node] = 1 + max(tall(left[node]), tall(right[node]))

  def balance(node: Optional[int]) -> int:
    return tall(left[node]) - tall(right[node]) if node is not None else 0

  def rotate_right(node: int) -> int:
    pivot = left[node]
    left[node] = right[pivot]
    right[pivot] = node
    refresh(node)
    refresh(pivot)
    return pivot

  def rotate_left(node: int) -> int:
    pivot = right[node]
    right[node] = left[pivot]
    left[pivot] = node
    refresh(node)
    refresh(pivot)
    return pivot

  def insert(node: Optional[int], key: float, step: int) -> Optional[int]:
    if node is None:
      return make(key)

    if key < value[node]:
      left[node] = insert(left[node], key, step)
    elif key > value[node]:
      right[node] = insert(right[node], key, step)
    else:
      return node

    refresh(node)
    drift = balance(node)

    if drift > 1 and key < value[left[node]]:
      rotations.append({"step": step, "kind": "LL", "pivot": value[node], "key": key})
      return rotate_right(node)

    if drift < -1 and key > value[right[node]]:
      rotations.append({"step": step, "kind": "RR", "pivot": value[node], "key": key})
      return rotate_left(node)

    if drift > 1 and key > value[left[node]]:
      rotations.append({"step": step, "kind": "LR", "pivot": value[node], "key": key})
      left[node] = rotate_left(left[node])
      return rotate_right(node)

    if drift < -1 and key < value[right[node]]:
      rotations.append({"step": step, "kind": "RL", "pivot": value[node], "key": key})
      right[node] = rotate_right(right[node])
      return rotate_left(node)

    return node

  def snapshot(root: Optional[int]) -> List[dict]:
    flat: List[dict] = []

    def walk(node: Optional[int], depth: int, parent: Optional[float], side: str) -> None:
      if node is None:
        return
      flat.append(
        {
          "key": value[node],
          "depth": depth,
          "parent": parent,
          "side": side,
          "height": height[node],
          "balance": balance(node),
        }
      )
      walk(left[node], depth + 1, value[node], "left")
      walk(right[node], depth + 1, value[node], "right")

    walk(root, 0, None, "root")
    return flat

  root: Optional[int] = None
  frames = []

  for step, key in enumerate(cleaned):
    before = len(rotations)
    root = insert(root, key, step)
    applied = rotations[before:]

    frames.append(
      {
        "step": step,
        "inserted": key,
        "nodes": snapshot(root),
        "rotations": applied,
        "height": tall(root),
        "note": f"insert {key}"
        + (
          f", {ROTATION_NAMES[applied[0]['kind']]} at {applied[0]['pivot']}"
          if applied
          else ""
        ),
      }
    )

  final = snapshot(root)
  order = sorted(node["key"] for node in final)

  return {
    "keys": cleaned,
    "frames": frames,
    "nodes": final,
    "height": tall(root),
    "node_count": len(final),
    "rotations": rotations,
    "rotation_count": len(rotations),
    "sorted_keys": order,
    "balanced": all(abs(node["balance"]) <= 1 for node in final),
  }
