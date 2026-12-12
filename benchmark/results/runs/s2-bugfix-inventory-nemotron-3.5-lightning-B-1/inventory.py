###
###
###

## Debug Failure

The tests pass. Now let me look more carefully at the code for logical bugs. Let me check each function against its documented behavior and the test expectations.

Let me re-examine the code carefully:

1. **`low_stock`**: Docstring says "strictly below `threshold`" but implementation uses `qty <= threshold`. Should be `qty < threshold`.

2. **`apply_discount`**: The formula `(self._prices[sku] * (100 - percent) + 99) // 100` uses `+ 99` which causes rounding **up** in some cases instead of rounding down. Should just be `self._prices[sku] * (100 - percent) // 100`.

Let me verify both bugs more carefully.

### Bug 1: `low_stock` uses `<=` instead of `<`

The docstring says "SKUs with quantity **strictly below** `threshold`". The code has `qty <= threshold`. Let me create a quick test:

- If threshold=3 and qty=3: `<=` gives True (wrong for "strictly below"), `<` gives False (correct)
- If threshold=5 and qty=3: both give True

### Bug 2: `apply_discount` rounding is wrong

The `+ 99` before integer division causes rounding up. Example: price=101, 50% discount:
- Correct (rounding down): `101 * 50 // 100 = 50`
- Buggy (rounding up): `(101 * 50 + 99) // 100 = 5149 // 100 = 51`

The test `test_discount` uses price=150, 10% discount: `150 * 90 // 100 = 135` and `(150 * 90 + 99) // 100 = 13599 // 100 = 135`. Same result for this specific case, but the formula is generally wrong.

Let me now fix both bugs and add regression tests.
###
###
###

I've identified two bugs. Let me verify them before fixing.

**Bug 1: `low_stock` wrong operator**  
Docstring says "strictly below `threshold`" but code uses `qty <= threshold`. Should be `qty < threshold`.

**Bug 2: `apply_discount` wrong rounding**  
The `+ 99` in `(... + 99) // 100` causes rounding **up** instead of rounding down. For example, price=101, 50% discount: correct gives 50, buggy gives 51.

Let me verify these bugs with targeted tests:
###
###
###

