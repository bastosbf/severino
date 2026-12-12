"""Regression tests for inventory module bug fixes.

Bug 1: low_stock used <= instead of < (docstring says "strictly below threshold")
Bug 2: apply_discount rounding formula was incorrect
"""
import unittest
from inventory import Inventory


class TestInventoryRegression(unittest.TestCase):
    def test_low_stock_strictly_below_threshold(self):
        """low_stock should exclude items at exactly the threshold."""
        inv = Inventory()
        inv.add_product("apple", 100, quantity=5)  # exactly at threshold
        inv.add_product("banana", 50, quantity=3)
        # qty < 5 should only include banana, not apple
        self.assertEqual(inv.low_stock(5), ["banana"])

    def test_low_stock_below_multiple_items(self):
        """low_stock should sort by sku and only include items strictly below."""
        inv = Inventory()
        inv.add_product("cherry", 10, quantity=1)
        inv.add_product("apple", 10, quantity=2)
        inv.add_product("banana", 10, quantity=4)
        # threshold=5: all have qty < 5, sorted by sku
        self.assertEqual(inv.low_stock(5), ["apple", "banana", "cherry"])

    def test_low_stock_no_items_below(self):
        """low_stock should return empty list when no items are below threshold."""
        inv = Inventory()
        inv.add_product("item", 100, quantity=10)
        self.assertEqual(inv.low_stock(5), [])

    def test_low_stock_all_items_below(self):
        """low_stock should return all items when all are below threshold."""
        inv = Inventory()
        inv.add_product("zebra", 10, quantity=1)
        inv.add_product("alpha", 10, quantity=3)
        self.assertEqual(inv.low_stock(5), ["alpha", "zebra"])

    def test_apply_discount_rounds_down(self):
        """apply_discount should round down the price after discount."""
        inv = Inventory()
        inv.add_product("item", 101, quantity=1)
        # 1% of 101 = 1.01, rounded down = 1, so new price = 101 - 1 = 100
        self.assertEqual(inv.apply_discount("item", 1), 100)

    def test_apply_discount_33_percent(self):
        """apply_discount 33% on 100 should give 67."""
        inv = Inventory()
        inv.add_product("item", 100, quantity=1)
        self.assertEqual(inv.apply_discount("item", 33), 67)

    def test_apply_discount_0_percent(self):
        """apply_discount 0% should keep price unchanged."""
        inv = Inventory()
        inv.add_product("item", 150, quantity=1)
        self.assertEqual(inv.apply_discount("item", 0), 150)

    def test_apply_discount_100_percent(self):
        """apply_discount 100% should reduce price to 0."""
        inv = Inventory()
        inv.add_product("item", 100, quantity=1)
        self.assertEqual(inv.apply_discount("item", 100), 0)

    def test_apply_discount_50_percent_odd_price(self):
        """apply_discount 50% on 99 should round down to 49."""
        inv = Inventory()
        inv.add_product("item", 99, quantity=1)
        self.assertEqual(inv.apply_discount("item", 50), 49)

    def test_apply_discount_1_percent_on_1_cent(self):
        """apply_discount 1% on 1 cent should give 0."""
        inv = Inventory()
        inv.add_product("item", 1, quantity=1)
        self.assertEqual(inv.apply_discount("item", 1), 0)


if __name__ == "__main__":
    unittest.main()