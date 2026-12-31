"""Regression tests for inventory module bugs.

Bug 1: low_stock() used <= instead of < (not "strictly below threshold")
Bug 2: apply_discount() rounded up instead of down
"""


import unittest
from inventory import Inventory


class TestRegressionLowStock(unittest.TestCase):
    """Bug 1: low_stock should use strict <, not <=."""

    def test_low_stock_strictly_below_threshold(self):
        """Items with quantity exactly at threshold should NOT be included."""
        inv = Inventory()
        inv.add_product("a", 10, quantity=5)
        inv.add_product("b", 10, quantity=3)
        inv.add_product("c", 10, quantity=7)

        # threshold=5: only "b" (qty=3) is strictly below 5; "a" at qty=5 should be excluded
        self.assertEqual(inv.low_stock(5), ["b"])

    def test_low_stock_boundary_at_zero(self):
        """threshold=0 should include only items with qty < 0 (i.e., none)."""
        inv = Inventory()
        inv.add_product("a", 10, quantity=0)
        inv.add_product("b", 10, quantity=1)
        self.assertEqual(inv.low_stock(0), [])  # no qty is strictly below 0

    def test_low_stock_all_below(self):
        """All items below threshold should be returned sorted."""
        inv = Inventory()
        inv.add_product("z", 10, quantity=1)
        inv.add_product("a", 10, quantity=2)
        inv.add_product("m", 10, quantity=3)
        self.assertEqual(inv.low_stock(5), ["a", "m", "z"])


class TestRegressionDiscountRounding(unittest.TestCase):
    """Bug 2: apply_discount should round down, not up."""

    def test_discount_rounds_down(self):
        """99 cents with 50% discount should become 49, not 50."""
        inv = Inventory()
        inv.add_product("item", 99, quantity=1)
        self.assertEqual(inv.apply_discount("item", 50), 49)

    def test_discount_exact_price(self):
        """100 cents with 25% discount should become 75 exactly."""
        inv = Inventory()
        inv.add_product("item", 100, quantity=1)
        self.assertEqual(inv.apply_discount("item", 25), 75)

    def test_discount_fractional_result(self):
        """7 cents with 30% discount should become 4 (7*0.7=4.9, down=4), not 5."""
        inv = Inventory()
        inv.add_product("item", 7, quantity=1)
        self.assertEqual(inv.apply_discount("item", 30), 4)

    def test_discount_0_percent(self):
        """0% discount should keep price unchanged."""
        inv = Inventory()
        inv.add_product("item", 150, quantity=1)
        self.assertEqual(inv.apply_discount("item", 0), 150)

    def test_discount_100_percent(self):
        """100% discount should reduce price to 0."""
        inv = Inventory()
        inv.add_product("item", 200, quantity=1)
        self.assertEqual(inv.apply_discount("item", 100), 0)


if __name__ == "__main__":
    unittest.main()