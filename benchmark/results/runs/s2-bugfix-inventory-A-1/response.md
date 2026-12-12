```python

"""Inventory tracking for a small shop.

Bugs have been reported by users. Fix them without changing the public API.
"""


class Inventory:
    def __init__(self):
        self._stock = {}      # sku -> quantity on hand
        self._prices = {}     # sku -> unit price in cents

    def add_product(self, sku, price_cents, quantity=0):
        if price_cents < 0:
            raise ValueError("price cannot be negative")
        if quantity < 0:
            raise ValueError("quantity cannot be negative")
        if sku in self._prices:
            raise ValueError("product already exists")
        self._prices[sku] = price_cents
        self._stock[sku] = quantity

    def restock(self, sku, quantity):
        if sku not in self._prices:
            raise KeyError(sku)
        if quantity <= 0:
            raise ValueError("quantity must be positive")
        self._stock[sku] += quantity

    def sell(self, sku, quantity):
        """Sell `quantity` units; return total price in cents."""
        if sku not in self._prices:
            raise KeyError(sku)
        if quantity <= 0:
            raise ValueError("quantity must be positive")
        if quantity > self._stock[sku]:
            raise ValueError("insufficient stock")
        self._stock[sku] -= quantity
        return quantity * self._prices[sku]

    def quantity(self, sku):
        return self._stock.get(sku, 0)

    def total_value_cents(self):
        return sum(self._stock[sku] * self._prices[sku] for sku in self._stock)

    def low_stock(self, threshold):
        """SKUs with quantity strictly below `threshold`, sorted by sku."""
        return sorted(sku for sku, qty in self._stock.items() if qty < threshold)

    def apply_discount(self, sku, percent):
        """Reduce a product's price by `percent` (0-100), rounding down."""
        if sku not in self._prices:
            raise KeyError(sku)
        if not 0 <= percent <= 100:
            raise ValueError("percent must be between 0 and 100")
        self._prices[sku] = (self._prices[sku] * (100 - percent)) // 100
        return self._prices[sku]

```