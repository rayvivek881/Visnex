import unittest

import sympy as sp

from app.core.exceptions import ExpressionError
from app.core.expression import parse_expression


class ExpressionTests(unittest.TestCase):
  def test_plot_notation(self):
    x, y = sp.symbols("x y", real=True)
    examples = {
      "y = 2x^2 - sin x": 2 * x**2 - sp.sin(x),
      "xy + .25": x * y + sp.Float(".25"),
      "atan2(y, x)": sp.atan2(y, x),
      "1/2 + 3!": sp.Rational(13, 2),
      "sqrt(4) + 1e-3": 2 + sp.Float("1e-3"),
    }
    for raw, expected in examples.items():
      with self.subTest(raw=raw):
        self.assertEqual(parse_expression(raw, ("x", "y")), expected)

  def test_rejects_non_math_syntax_and_unknown_variables(self):
    for raw in ("x.real", "[x, 2]", "'text'", "z + 1", "sin"):
      with self.subTest(raw=raw), self.assertRaises(ExpressionError):
        parse_expression(raw)
