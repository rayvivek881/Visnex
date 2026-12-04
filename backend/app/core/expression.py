import signal
from contextlib import contextmanager
from typing import Tuple

import sympy as sp
from sympy.parsing.sympy_parser import (
  convert_xor,
  implicit_multiplication_application,
  parse_expr,
  standard_transformations,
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

FORBIDDEN_SEQUENCES = ("__", "import", "lambda", "exec", "eval", "open")

TRANSFORMATIONS = standard_transformations + (
  convert_xor,
  implicit_multiplication_application,
)

GLOBAL_DICT = {
  "__builtins__": {},
  "Symbol": sp.Symbol,
  "Integer": sp.Integer,
  "Float": sp.Float,
  "Rational": sp.Rational,
}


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

  lowered = raw.lower()
  for sequence in FORBIDDEN_SEQUENCES:
    if sequence in lowered:
      raise ExpressionError("Expression contains a disallowed sequence")

  local_dict = dict(ALLOWED_NAMES)
  for name in variables:
    local_dict[name] = sp.Symbol(name, real=True)

  try:
    with _time_limit(EngineConfig.EXPRESSION_TIMEOUT_SECONDS):
      expression = parse_expr(
        raw,
        local_dict=local_dict,
        global_dict=dict(GLOBAL_DICT),
        transformations=TRANSFORMATIONS,
        evaluate=True,
      )
  except ExpressionError:
    raise
  except Exception as error:
    raise ExpressionError(f"Could not parse expression: {error}")

  allowed_symbols = {sp.Symbol(name, real=True) for name in variables}
  unexpected = expression.free_symbols - allowed_symbols
  if unexpected:
    names = ", ".join(sorted(str(symbol) for symbol in unexpected))
    raise ExpressionError(f"Unknown symbol or symbols: {names}")

  return expression
