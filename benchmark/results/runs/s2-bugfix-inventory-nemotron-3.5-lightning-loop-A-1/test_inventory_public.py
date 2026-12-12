
import unittest
from inventory import Inventory


class TestInventoryPublic(unittest.TestCase):
    def setUp(self):
        self.inv = Inventory()
        self.inv.add_product("apple", 150, quantity=10)
        self.inv.add_product("pear", 200, quantity=3)

    def test_sell_reduces_stock_and_returns_total(self):
        self.assertEqual(self.inv.sell("apple", 4), 600)
        self.assertEqual(self.inv.quantity("apple"), 6)

    def test_sell_more_than_stock_fails(self):
        with self.assertRaises(ValueError):
            self.inv.sell("pear", 4)

    def test_total_value(self):
        self.assertEqual(self.inv.total_value_cents(), 10 * 150 + 3 * 200)

    def test_low_stock(self):
        self.assertEqual(self.inv.low_stock(5), ["pear"])

    def test_discount(self):
        self.assertEqual(self.inv.apply_discount("apple", 10), 135)


if __name__ == "__main__":
    unittest.main()
