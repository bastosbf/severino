(harness iteration cap reached)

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
test_discount_rounds_down (test_inventory_hidden.TestInventoryHidden.test_discount_rounds_down) ... FAIL
test_low_stock_boundary_is_strict (test_inventory_hidden.TestInventoryHidden.test_low_stock_boundary_is_strict) ... FAIL
test_negative_initial_quantity_rejected (test_inventory_hidden.TestInventoryHidden.test_negative_initial_quantity_rejected) ... FAIL
test_restock_unknown_sku (test_inventory_hidden.TestInventoryHidden.test_restock_unknown_sku) ... ok
test_sell_all_stock (test_inventory_hidden.TestInventoryHidden.test_sell_all_stock) ... ok

======================================================================
FAIL: test_discount_rounds_down (test_inventory_hidden.TestInventoryHidden.test_discount_rounds_down)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/tmp/tmpzmfphzi1/test_inventory_hidden.py", line 15, in test_discount_rounds_down
    self.assertEqual(self.inv.apply_discount("apple", 10), 139)
AssertionError: 140 != 139

======================================================================
FAIL: test_low_stock_boundary_is_strict (test_inventory_hidden.TestInventoryHidden.test_low_stock_boundary_is_strict)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/tmp/tmpzmfphzi1/test_inventory_hidden.py", line 11, in test_low_stock_boundary_is_strict
    self.assertEqual(self.inv.low_stock(3), [])
AssertionError: Lists differ: ['pear'] != []

First list contains 1 additional elements.
First extra element 0:
'pear'

- ['pear']
+ []

======================================================================
FAIL: test_negative_initial_quantity_rejected (test_inventory_hidden.TestInventoryHidden.test_negative_initial_quantity_rejected)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/tmp/tmpzmfphzi1/test_inventory_hidden.py", line 18, in test_negative_initial_quantity_rejected
    with self.assertRaises(ValueError):
AssertionError: ValueError not raised

----------------------------------------------------------------------
Ran 6 tests in 0.001s

FAILED (failures=3)
