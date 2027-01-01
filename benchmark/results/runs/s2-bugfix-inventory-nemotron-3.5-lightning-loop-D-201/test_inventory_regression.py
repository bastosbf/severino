"""Regression tests for inventory module bug fixes.

Bug 1: low_stock() used <= threshold instead of < (strictly below)
Bug 2: apply_discount() used +99 rounding bias instead of floor (rounding down)
"""


import unittest
from inventory import Inventory


class TestRegressionBug1LowStockStrictlyBelow(unittest.TestCase):
    """Bug 1 fix: low_stock should use strictly below (<), not <=."""

    def setUp(self):
        self.inv = Inventory()
        self.inv.add_product("widget", 100, quantity=5)

    def test_low_stock_equal_to_threshold_excluded(self):
        """qty == threshold should NOT be in low_stock (strictly below)."""
        self.assertEqual(self.inv.low_stock(5), [])

    def test_low_stock_below_threshold_included(self):
        """qty < threshold should be in low_stock."""
        self.inv.add_product("gadget", 50, quantity=3)
        self.assertEqual(self.inv.low_stock(5), ["gadget"])

    def test_low_stock_above_threshold_excluded(self):
        """qty > threshold should NOT be in low_stock."""
        self.inv.add_product("doohickey", 25, quantity=10)
        self.assertEqual(self.inv.low_stock(5), [])


class TestRegressionBug2DiscountRoundingDown(unittest.TestCase):
    """Bug 2 fix: apply_discount should round down (floor), not up-biased."""

    def setUp(self):
        self.inv = Inventory()

    def test_discount_101_with_33_percent(self):
        """101 * 67 / 100 = 67.67, floor = 67, not 68."""
        self.inv.add_product("gadget", 101, quantity=1)
        self.assertEqual(self.inv.apply_discount("gadget", 33), 67)

    def test_discount_100_with_33_percent(self):
        """100 * 67 / 100 = 67 exactly."""
        self.inv.add_product("thing", 100, quantity=1)
        self.assertEqual(self.inv.apply_discount("thing", 33), 67)

    def test_discount_0_percent(self):
        """0% discount should preserve the original price."""
        self.inv.add_product("item", 100, quantity=1)
        self.assertEqual(self.inv.apply_discount("item", 0), 100)

    def test_discount_100_percent(self):
        """100% discount should give 0."""
        self.inv.add_product("item", 100, quantity=1)
        self.assertEqual(self.inv.apply_discount("item", 100), 0)

    def test_discount_50_percent_odd_price(self):
        """50% discount on odd price should floor."""
        self.inv.add_product("item", 99, quantity=1)
        self.assertEqual(self.inv.apply_discount("item", 50), 49)  # 99*50//100 = 49


if __name__ == "__main__":
    unittest.main()