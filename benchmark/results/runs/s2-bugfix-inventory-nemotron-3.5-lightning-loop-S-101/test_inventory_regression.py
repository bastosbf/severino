"""Regression tests for inventory module bugs.

Bug 1: low_stock used <= instead of < (quantity at threshold should NOT be included).
Bug 2: apply_discount rounded instead of rounding down.
"""


from inventory import Inventory


def test_low_stock_below_threshold():
    """SKUs with quantity strictly below threshold; threshold SKU excluded."""
    inv = Inventory()
    inv.add_product("a", 10, quantity=3)
    inv.add_product("b", 10, quantity=5)  # exactly at threshold
    inv.add_product("c", 10, quantity=7)
    result = inv.low_stock(5)
    assert result == ["a"], f"Expected ['a'], got {result}"


def test_low_stock_at_threshold_excluded():
    """Items at exactly the threshold should NOT appear in low_stock."""
    inv = Inventory()
    inv.add_product("x", 10, quantity=5)
    result = inv.low_stock(5)
    assert result == [], f"Expected [], got {result}"


def test_low_stock_above_threshold_excluded():
    """Items above threshold should NOT appear."""
    inv = Inventory()
    inv.add_product("p", 10, quantity=10)
    result = inv.low_stock(5)
    assert result == [], f"Expected [], got {result}"


def test_discount_rounds_down():
    """Discount should round down, not up."""
    inv = Inventory()
    inv.add_product("w", 101, quantity=1)
    # 3% discount: 101 * 97 / 100 = 97.97, should round down to 97
    result = inv.apply_discount("w", 3)
    assert result == 97, f"Expected 97, got {result}"


def test_discount_10_percent():
    """10% discount on 150 cents should give 135."""
    inv = Inventory()
    inv.add_product("apple", 150, quantity=10)
    result = inv.apply_discount("apple", 10)
    assert result == 135, f"Expected 135, got {result}"


def test_discount_0_percent_no_change():
    """0% discount should leave price unchanged."""
    inv = Inventory()
    inv.add_product("p", 200, quantity=1)
    result = inv.apply_discount("p", 0)
    assert result == 200, f"Expected 200, got {result}"


def test_discount_100_percent_zero_price():
    """100% discount should reduce price to 0."""
    inv = Inventory()
    inv.add_product("p", 500, quantity=1)
    result = inv.apply_discount("p", 100)
    assert result == 0, f"Expected 0, got {result}"


if __name__ == "__main__":
    import sys
    sys.path.insert(0, "")
    from inventory import Inventory

    test_low_stock_below_threshold()
    test_low_stock_at_threshold_excluded()
    test_low_stock_above_threshold_excluded()
    test_discount_rounds_down()
    test_discount_10_percent()
    test_discount_0_percent_no_change()
    test_discount_100_percent_zero_price()
    print("All regression tests passed.")