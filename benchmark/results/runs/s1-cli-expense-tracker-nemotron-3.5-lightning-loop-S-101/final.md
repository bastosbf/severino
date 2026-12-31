(harness iteration cap reached)

--- scoring (public+hidden) ---
test_add_then_list_shows_expense (test_expenses_public.ExpenseTrackerPublicTest.test_add_then_list_shows_expense) ... ok
test_delete_removes_only_that_expense (test_expenses_public.ExpenseTrackerPublicTest.test_delete_removes_only_that_expense) ... ok
test_invalid_amount_errors_cleanly (test_expenses_public.ExpenseTrackerPublicTest.test_invalid_amount_errors_cleanly) ... ok
test_list_month_filter (test_expenses_public.ExpenseTrackerPublicTest.test_list_month_filter) ... ok
test_summary_totals_per_category (test_expenses_public.ExpenseTrackerPublicTest.test_summary_totals_per_category) ... ok

----------------------------------------------------------------------
Ran 5 tests in 0.628s

OK

test_amount_formatting_two_decimals (test_expenses_hidden.ExpenseTrackerHiddenTest.test_amount_formatting_two_decimals) ... ok
test_corrupt_data_file_not_overwritten (test_expenses_hidden.ExpenseTrackerHiddenTest.test_corrupt_data_file_not_overwritten) ... ok
test_delete_missing_id_errors_and_keeps_data (test_expenses_hidden.ExpenseTrackerHiddenTest.test_delete_missing_id_errors_and_keeps_data) ... ok
test_exact_cents_no_float_rounding (test_expenses_hidden.ExpenseTrackerHiddenTest.test_exact_cents_no_float_rounding) ... ok
test_failed_add_changes_no_data (test_expenses_hidden.ExpenseTrackerHiddenTest.test_failed_add_changes_no_data) ... ok
test_ids_unique_and_never_reused (test_expenses_hidden.ExpenseTrackerHiddenTest.test_ids_unique_and_never_reused) ... FAIL
test_large_amounts_exact (test_expenses_hidden.ExpenseTrackerHiddenTest.test_large_amounts_exact) ... ok
test_malformed_month_rejected (test_expenses_hidden.ExpenseTrackerHiddenTest.test_malformed_month_rejected) ... 
  test_malformed_month_rejected (test_expenses_hidden.ExpenseTrackerHiddenTest.test_malformed_month_rejected) (month='2026-13') ... FAIL
  test_malformed_month_rejected (test_expenses_hidden.ExpenseTrackerHiddenTest.test_malformed_month_rejected) (month='2026-00') ... FAIL
test_missing_arguments_and_unknown_command (test_expenses_hidden.ExpenseTrackerHiddenTest.test_missing_arguments_and_unknown_command) ... FAIL
test_missing_file_is_empty_not_error (test_expenses_hidden.ExpenseTrackerHiddenTest.test_missing_file_is_empty_not_error) ... ok
test_nonpositive_and_overprecise_amounts_rejected (test_expenses_hidden.ExpenseTrackerHiddenTest.test_nonpositive_and_overprecise_amounts_rejected) ... 
  test_nonpositive_and_overprecise_amounts_rejected (test_expenses_hidden.ExpenseTrackerHiddenTest.test_nonpositive_and_overprecise_amounts_rejected) (amount='0') ... FAIL
  test_nonpositive_and_overprecise_amounts_rejected (test_expenses_hidden.ExpenseTrackerHiddenTest.test_nonpositive_and_overprecise_amounts_rejected) (amount='0.00') ... FAIL
test_nonpositive_and_overprecise_amounts_rejected (test_expenses_hidden.ExpenseTrackerHiddenTest.test_nonpositive_and_overprecise_amounts_rejected) ... FAIL

======================================================================
FAIL: test_ids_unique_and_never_reused (test_expenses_hidden.ExpenseTrackerHiddenTest.test_ids_unique_and_never_reused)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/tmp/tmpcx8jw96c/test_expenses_hidden.py", line 69, in test_ids_unique_and_never_reused
    self.assertNotIn(third, {first, second})
AssertionError: '2' unexpectedly found in {'2', '1'}

======================================================================
FAIL: test_malformed_month_rejected (test_expenses_hidden.ExpenseTrackerHiddenTest.test_malformed_month_rejected) (month='2026-13')
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/tmp/tmpcx8jw96c/test_expenses_hidden.py", line 96, in test_malformed_month_rejected
    self.assert_clean_error(
  File "/tmp/tmpcx8jw96c/test_expenses_hidden.py", line 40, in assert_clean_error
    self.assertNotEqual(result.returncode, 0)
AssertionError: 0 == 0

======================================================================
FAIL: test_malformed_month_rejected (test_expenses_hidden.ExpenseTrackerHiddenTest.test_malformed_month_rejected) (month='2026-00')
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/tmp/tmpcx8jw96c/test_expenses_hidden.py", line 96, in test_malformed_month_rejected
    self.assert_clean_error(
  File "/tmp/tmpcx8jw96c/test_expenses_hidden.py", line 40, in assert_clean_error
    self.assertNotEqual(result.returncode, 0)
AssertionError: 0 == 0

======================================================================
FAIL: test_missing_arguments_and_unknown_command (test_expenses_hidden.ExpenseTrackerHiddenTest.test_missing_arguments_and_unknown_command)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/tmp/tmpcx8jw96c/test_expenses_hidden.py", line 90, in test_missing_arguments_and_unknown_command
    self.assert_clean_error(run_cli(self.data, "summary"))
  File "/tmp/tmpcx8jw96c/test_expenses_hidden.py", line 40, in assert_clean_error
    self.assertNotEqual(result.returncode, 0)
AssertionError: 0 == 0

======================================================================
FAIL: test_nonpositive_and_overprecise_amounts_rejected (test_expenses_hidden.ExpenseTrackerHiddenTest.test_nonpositive_and_overprecise_amounts_rejected) (amount='0')
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/tmp/tmpcx8jw96c/test_expenses_hidden.py", line 79, in test_nonpositive_and_overprecise_amounts_rejected
    self.assert_clean_error(
  File "/tmp/tmpcx8jw96c/test_expenses_hidden.py", line 40, in assert_clean_error
    self.assertNotEqual(result.returncode, 0)
AssertionError: 0 == 0

======================================================================
FAIL: test_nonpositive_and_overprecise_amounts_rejected (test_expenses_hidden.ExpenseTrackerHiddenTest.test_nonpositive_and_overprecise_amounts_rejected) (amount='0.00')
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/tmp/tmpcx8jw96c/test_expenses_hidden.py", line 79, in test_nonpositive_and_overprecise_amounts_rejected
    self.assert_clean_error(
  File "/tmp/tmpcx8jw96c/test_expenses_hidden.py", line 40, in assert_clean_error
    self.assertNotEqual(result.returncode, 0)
AssertionError: 0 == 0

======================================================================
FAIL: test_nonpositive_and_overprecise_amounts_rejected (test_expenses_hidden.ExpenseTrackerHiddenTest.test_nonpositive_and_overprecise_amounts_rejected)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/tmp/tmpcx8jw96c/test_expenses_hidden.py", line 83, in test_nonpositive_and_overprecise_amounts_rejected
    self.assertNotIn("food", listing.stdout)
AssertionError: 'food' unexpectedly found in '1 2026-12-31 0.00 food x\n2 2026-12-31 0.00 food x\n'

----------------------------------------------------------------------
Ran 11 tests in 1.916s

FAILED (failures=7)
