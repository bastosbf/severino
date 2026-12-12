"""Regression tests for inventory module bug fixes.

Bug 1: low_stock() used <= threshold instead of < threshold (strictly below).
Bug 2: apply_discount() rounding formula rounded to nearest instead of rounding down.
"""

import unittest
from inventory import Inventory


class TestRegressionBug1LowStock(unittest.TestCase):
    """Regression test for low_stock using strict < threshold."""

    def test_low_stock_strictly_below_threshold(self):
        inv = Inventory()
        inv.add_product("apple", 100, quantity=5)
        inv.add_product("banana", 200, quantity=10)
        inv.add_product("cherry", 300, quantity=3)

        # threshold=5: strictly below means qty < 5
        # apple=5 is NOT strictly below 5, banana=10 is not, cherry=3 IS
        self.assertEqual(inv.low_stock(5), ["cherry"])

        # threshold=6: qty < 6
        # apple=5 IS < 6, cherry=3 IS < 6
        self.assertEqual(inv.low_stock(6), ["apple", "cherry"])

        # threshold=3: qty < 3
        # no items have qty < 3
        self.assertEqual(inv.low_stock(3), [])

    def test_low_stock_empty_inventory(self):
        inv = Inventory()
        self.assertEqual(inv.low_stock(5), [])


class TestRegressionBug2ApplyDiscountRounding(unittest.TestCase):
    """Regression test for apply_discount rounding down (floor division)."""

    def test_discount_rounds_down(self):
        inv = Inventory()
        inv.add_product("item", 150, quantity=1)

        # 33% of 150 = 49.5, rounding down gives 100.5 -> 100
        self.assertEqual(inv.apply_discount("item", 33), 100)

        # 10% of 150 = 15.0, exact
        inv2 = Inventory()
        inv2.add_product("item2", 150, quantity=1)
        self.assertEqual(inv2.apply_discount("item2", 10), 135)

        # 0% discount
        inv3 = Inventory()
        inv3.add_product("item3", 100, quantity=1)
        self.assertEqual(inv3.apply_discount("item3", 0), 100)

        # 100% discount -> 0
        inv4 = Inventory()
        inv4.add_product("item4", 200, quantity=1)
        self.assertEqual(inv4.apply_discount("item4", 100), 0)

    def test_discount_various_percentages(self):
        inv = Inventory()
        inv.add_product("a", 100, quantity=1)
        # 25% of 100 = 25, rounding down = 75
        self.assertEqual(inv.apply_discount("a", 25), 75)

        inv2 = Inventory()
        inv2.add_product("b", 99, quantity=1)
        # 33% of 99 = 32.67, rounding down = 66.33 -> 66
        # formula: (99 * 67) // 100 = 6633 // 100 = 66
        self.assertEqual(inv2.apply_discount("b", 33), 66)


if __name__ == "__main__":
    unittest.main()