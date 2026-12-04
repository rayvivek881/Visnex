from typing import List, Optional

from app.core.exceptions import InvalidInputError

MAX_WORDS = 200
MAX_WORD_LENGTH = 64


def build_trie(words: List[str], prefix: Optional[str]) -> dict:
  """
  Build a flat node list describing a trie over the supplied words.

  The nodes are returned flat rather than nested so the frontend can lay them
  out and animate them without walking a recursive structure.

  Args:
    words (List[str]): The words to insert.
    prefix (Optional[str]): A prefix to highlight across the tree.

  Returns:
    dict: The nodes, the accepted words, and any words matching the prefix.
  """
  cleaned = [word.strip().lower() for word in words if word and word.strip()]
  if not cleaned:
    raise InvalidInputError("At least one word is required")

  if len(cleaned) > MAX_WORDS:
    raise InvalidInputError(f"At most {MAX_WORDS} words are supported")

  for word in cleaned:
    if len(word) > MAX_WORD_LENGTH:
      raise InvalidInputError(f"Words must be {MAX_WORD_LENGTH} characters or fewer")

  nodes = [
    {
      "node_id": 0,
      "char": "",
      "depth": 0,
      "parent_id": None,
      "is_word_end": False,
      "in_prefix": False,
    }
  ]
  children = {0: {}}

  for word in cleaned:
    current = 0
    for depth, character in enumerate(word, start=1):
      if character not in children[current]:
        node_id = len(nodes)
        nodes.append(
          {
            "node_id": node_id,
            "char": character,
            "depth": depth,
            "parent_id": current,
            "is_word_end": False,
            "in_prefix": False,
          }
        )
        children[current][character] = node_id
        children[node_id] = {}
      current = children[current][character]
    nodes[current]["is_word_end"] = True

  normalised_prefix = prefix.strip().lower() if prefix else None
  matches: List[str] = []

  if normalised_prefix:
    current = 0
    found = True
    for character in normalised_prefix:
      if character not in children[current]:
        found = False
        break
      current = children[current][character]
      nodes[current]["in_prefix"] = True

    if found:
      matches = sorted(
        word for word in set(cleaned) if word.startswith(normalised_prefix)
      )

  return {
    "nodes": nodes,
    "words": sorted(set(cleaned)),
    "prefix": normalised_prefix,
    "matches": matches,
  }
