import ast
import operator
import re
import signal
from contextlib import contextmanager
from typing import Tuple

import sympy as sp
from sympy.parsing.sympy_parser import (
  convert_xor,
  implicit_multiplication_application,
  standard_transformations,
  stringify_expr,
)

from app.core.config import EngineConfig
from app.core.exceptions import ExpressionError

ALLOWED_NAMES = {
  "sin": sp.sin,
  "cos": sp.cos,
  "tan": sp.tan,
  "asin": sp.asin,
  "acos": sp.acos,
  "atan": sp.atan,
  "atan2": sp.atan2,
  "sinh": sp.sinh,
  "cosh": sp.cosh,
  "tanh": sp.tanh,
  "exp": sp.exp,
  "log": sp.log,
  "ln": sp.log,
  "sqrt": sp.sqrt,
  "Abs": sp.Abs,
  "abs": sp.Abs,
  "floor": sp.floor,
  "ceiling": sp.ceiling,
  "sign": sp.sign,
  "factorial": sp.factorial,
  "gamma": sp.gamma,
  "Min": sp.Min,
  "Max": sp.Max,
  "pi": sp.pi,
  "E": sp.E,
  "e": sp.E,
  "I": sp.I,
}

TRANSFORMATIONS = standard_transformations + (
  convert_xor,
  implicit_multiplication_application,
)

NUMBER_TYPES = {
  "Integer": sp.Integer,
  "Float": sp.Float,
  "Rational": sp.Rational,
}

DECIMAL_LITERAL = re.compile(r"(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?")

BINARY_OPERATORS = {
  ast.Add: operator.add,
  ast.Sub: operator.sub,
  ast.Mult: operator.mul,
  ast.Div: operator.truediv,
  ast.FloorDiv: operator.floordiv,
  ast.Mod: operator.mod,
  ast.Pow: operator.pow,
}


def _math_expression(node: ast.expr, names: dict) -> sp.Expr:
  """Build a scalar expression from the supported mathematical syntax."""
  if isinstance(node, ast.Constant) and type(node.value) in (int, float):
    return sp.sympify(node.value)

  if isinstance(node, ast.Name) and isinstance(names.get(node.id), sp.Expr):
    return names[node.id]

  if isinstance(node, ast.BinOp) and type(node.op) in BINARY_OPERATORS:
    left = _math_expression(node.left, names)
    right = _math_expression(node.right, names)
    return BINARY_OPERATORS[type(node.op)](left, right)

  if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
    value = _math_expression(node.operand, names)
    return -value if isinstance(node.op, ast.USub) else value

  if (
    isinstance(node, ast.Call)
    and isinstance(node.func, ast.Name)
    and not node.keywords
  ):
    name = node.func.id
    # SymPy's numeric transformation quotes decimals to preserve their precision.
    if (
      name == "Float"
      and len(node.args) == 1
      and isinstance(node.args[0], ast.Constant)
    ):
      value = node.args[0].value
      if isinstance(value, str) and DECIMAL_LITERAL.fullmatch(value.replace("_", "")):
        return sp.Float(value)

    function = names.get(name, NUMBER_TYPES.get(name))
    if callable(function):
      return function(*(_math_expression(arg, names) for arg in node.args))

  raise ExpressionError(
    "Use numbers, supported functions and the variables for this plot"
  )


@contextmanager
def _time_limit(seconds: float):
  """
  Abort the wrapped block when it runs past the given wall clock budget.

  Args:
    seconds (float): The number of seconds to allow.

  Yields:
    None
  """

  def _handler(signum, frame):
    raise ExpressionError("Expression took too long to parse")

  try:
    previous = signal.signal(signal.SIGALRM, _handler)
    signal.setitimer(signal.ITIMER_REAL, seconds)
  except (ValueError, AttributeError):
    yield
    return

  try:
    yield
  finally:
    signal.setitimer(signal.ITIMER_REAL, 0)
    signal.signal(signal.SIGALRM, previous)


def strip_assignment(raw: str) -> str:
  """
  Drop a leading assignment so an equation can be plotted as a function.

  People and models both write "y = 12x^2 + 3" rather than the bare right hand
  side, so a single leading assignment to a short plain name is removed. An
  expression carrying more than one equals sign is left untouched, because it
  is not a simple assignment.

  Args:
    raw (str): The raw expression text.

  Returns:
    str: The expression with any leading assignment removed.
  """
  if raw.count("=") != 1:
    return raw

  left, right = raw.split("=", 1)
  left = left.strip()
  right = right.strip()

  if not right:
    return raw

  if len(left) <= 6 and left.replace("(", "").replace(")", "").isalnum():
    return right

  return raw


def parse_expression(raw: str, variables: Tuple[str, ...] = ("x",)) -> sp.Expr:
  """
  Parse a user or model supplied expression into a sympy expression.

  Every expression reaching the engines passes through here, including anything
  Gemini produced, since model output is treated as untrusted input.

  Args:
    raw (str): The raw expression text.
    variables (Tuple[str, ...]): Symbol names the expression may reference.

  Returns:
    sp.Expr: The parsed expression.
  """
  if not raw or not raw.strip():
    raise ExpressionError("Expression is empty")

  raw = strip_assignment(raw.strip())

  if len(raw) > EngineConfig.EXPRESSION_MAX_LENGTH:
    raise ExpressionError(
      f"Expression exceeds {EngineConfig.EXPRESSION_MAX_LENGTH} characters"
    )

  local_dict = dict(ALLOWED_NAMES)
  for name in variables:
    local_dict[name] = sp.Symbol(name, real=True)

  try:
    with _time_limit(EngineConfig.EXPRESSION_TIMEOUT_SECONDS):
      source = stringify_expr(raw, local_dict, NUMBER_TYPES, TRANSFORMATIONS)
      tree = ast.parse(source.strip(), mode="eval")
      return _math_expression(tree.body, local_dict)
  except ExpressionError:
    raise
  except Exception as error:
    raise ExpressionError(f"Could not parse expression: {error}") from error
