"""Regression tests for inventory module bug fixes.

Bug 1: low_stock used <= instead of < (included items at threshold instead of
       "strictly below" as documented).
Bug 2: apply_discount rounding formula rounded up instead of down (floor).
"""
import unittest
from inventory import Inventory


class TestInventoryRegression(unittest.TestCase):
    def test_low_stock_strictly_below_threshold(self):
        """low_stock should include only SKUs with qty < threshold (strictly below)."""
        inv = Inventory()
        inv.add_product("apple", 100, quantity=5)
        inv.add_product("pear", 100, quantity=4)
        # threshold=5: apple qty=5 should NOT be included, pear qty=4 should
        self.assertEqual(inv.low_stock(5), ["pear"])

    def test_low_stock_items_above_threshold(self):
        """low_stock should include SKUs with qty < threshold."""
        inv = Inventory()
        inv.add_product("a", 100, quantity=3)
        inv.add_product("b", 100, quantity=10)
        self.assertEqual(inv.low_stock(5), ["a"])

    def test_low_stock_empty_inventory(self):
        """low_stock on empty inventory should return empty list."""
        inv = Inventory()
        self.assertEqual(inv.low_stock(5), [])

    def test_apply_discount_rounds_down(self):
        """apply_discount should round down (floor), not up."""
        inv = Inventory()
        inv.add_product("item", 151, quantity=1)  # 151 * 0.9 = 135.9, floor = 135
        self.assertEqual(inv.apply_discount("item", 10), 135)

    def test_apply_discount_exact_percentage(self):
        """apply_discount with exact percentage should give exact result."""
        inv = Inventory()
        inv.add_product("item", 100, quantity=1)
        self.assertEqual(inv.apply_discount("item", 25), 75)

    def test_apply_discount_zero_percent(self):
        """apply_discount with 0% should keep original price."""
        inv = Inventory()
        inv.add_product("item", 100, quantity=1)
        self.assertEqual(inv.apply_discount("item", 0), 100)

    def test_apply_discount_full_percent(self):
        """apply_discount with 100% should give 0."""
        inv = Inventory()
        inv.add_product("item", 100, quantity=1)
        self.assertEqual(inv.apply_discount("item", 100), 0)


if __name__ == "__main__":
    unittest.main()