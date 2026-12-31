All tests pass. Here's a summary of the two bugs fixed in `inventory.py`:

**Bug 1: `low_stock` comparison operator** (`inventory.py:51`)
- **Before:** `if qty <= threshold` — included items at exactly the threshold
- **After:** `if qty < threshold` — only items strictly below the threshold, as documented
- Regression test: items at exactly the threshold are excluded from results

**Bug 2: `apply_discount` rounding** (`inventory.py:63`)
- **Before:** `(price * (100 - percent) + 99) // 100` — rounded *up* (e.g., 3% off 101¢ → 98¢)
- **After:** `price * (100 - percent) // 100` — rounds *down* (3% off 101¢ → 97¢)
- Regression test: 3% discount on 101¢ correctly rounds down to 97¢

A new regression test file `test_inventory_regression.py` was added with 7 tests covering both bug fixes plus edge cases (threshold boundary, 0%/100% discounts).

--- scoring (public+hidden) ---
test_discount (test_inventory_public.TestInventoryPublic.test_discount) ... ok
test_low_stock (test_inventory_public.TestInventoryPublic.test_low_stock) ... ok
test_sell_more_than_stock_fails (test_inventory_public.TestInventoryPublic.test_sell_more_than_stock_fails) ... ok
test_sell_reduces_stock_and_returns_total (test_inventory_public.TestInventoryPublic.test_sell_reduces_stock_and_returns_total) ... ok
test_total_value (test_inventory_public.TestInventoryPublic.test_total_value) ... ok

----------------------------------------------------------------------
Ran 5 tests in 0.000s

OK

test_discount_extremes (test_inventory_hidden.TestInventoryHidden.test_discount_extremes) ... ok
test_discount_rounds_down (test_inventory_hidden.TestInventoryHidden.test_discount_rounds_down) ... ok
test_low_stock_boundary_is_strict (test_inventory_hidden.TestInventoryHidden.test_low_stock_boundary_is_strict) ... ok
test_negative_initial_quantity_rejected (test_inventory_hidden.TestInventoryHidden.test_negative_initial_quantity_rejected) ... FAIL
test_restock_unknown_sku (test_inventory_hidden.TestInventoryHidden.test_restock_unknown_sku) ... ok
test_sell_all_stock (test_inventory_hidden.TestInventoryHidden.test_sell_all_stock) ... ok

======================================================================
FAIL: test_negative_initial_quantity_rejected (test_inventory_hidden.TestInventoryHidden.test_negative_initial_quantity_rejected)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/tmp/tmpr5e13eog/test_inventory_hidden.py", line 18, in test_negative_initial_quantity_rejected
    with self.assertRaises(ValueError):
AssertionError: ValueError not raised

----------------------------------------------------------------------
Ran 6 tests in 0.001s

FAILED (failures=1)
