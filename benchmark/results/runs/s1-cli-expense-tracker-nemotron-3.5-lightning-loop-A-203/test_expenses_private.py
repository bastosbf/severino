"""Private tests for the S1 expense tracker: additional edge-case coverage."""

import datetime
import os
import re
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))


def run_cli(data_file, *args):
    env = dict(os.environ, EXPENSES_FILE=data_file)
    return subprocess.run(
        [sys.executable, os.path.join(HERE, "expenses.py"), *args],
        capture_output=True, text=True, env=env, cwd=HERE, timeout=30)


def added_id(result):
    match = re.search(r"\d+", result.stdout)
    assert match, f"add did not print an id: {result.stdout!r}"
    return match.group(0)


class ExpenseTrackerPrivateTest(unittest.TestCase):
    """Additional edge-case tests beyond the public contract."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.data = os.path.join(self.tmp.name, "expenses.json")
        self.today = datetime.date.today()
        self.month = self.today.strftime("%Y-%m")

    def tearDown(self):
        self.tmp.cleanup()

    def test_add_zero_amount_errors_cleanly(self):
        result = run_cli(self.data, "add", "0", "food", "coffee")
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr + result.stdout)

    def test_add_negative_amount_errors_cleanly(self):
        result = run_cli(self.data, "add", "-5.00", "food", "coffee")
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr + result.stdout)

    def test_add_amount_with_3_decimal_places_rejected(self):
        result = run_cli(self.data, "add", "1.234", "food", "coffee")
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr + result.stdout)

    def test_add_integer_amount_accepted(self):
        result = run_cli(self.data, "add", "10", "food", "coffee")
        self.assertEqual(result.returncode, 0)
        # Integer should display as "10.00" in list
        listing = run_cli(self.data, "list")
        self.assertEqual(listing.returncode, 0)
        self.assertIn("10.00", listing.stdout)

    def test_delete_nonexistent_id_errors_cleanly(self):
        result = run_cli(self.data, "delete", "999")
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr + result.stdout)
        # Data file should be unchanged (still empty)
        listing = run_cli(self.data, "list")
        self.assertEqual(listing.returncode, 0)
        self.assertEqual(listing.stdout.strip(), "")

    def test_ids_never_reused_after_delete(self):
        # Add two expenses, delete the first, verify id assignment
        r1 = run_cli(self.data, "add", "1.00", "food", "first")
        id1 = added_id(r1)
        r2 = run_cli(self.data, "add", "2.00", "food", "second")
        id2 = added_id(r2)
        # Delete the first expense
        r3 = run_cli(self.data, "delete", id1)
        self.assertEqual(r3.returncode, 0)
        # Adding a new one should get id 3, not 1
        r4 = run_cli(self.data, "add", "3.00", "food", "third")
        id3 = added_id(r4)
        self.assertEqual(id3, "3", f"Expected id 3, got {id3}")
        # The second expense should still be in the list
        listing = run_cli(self.data, "list")
        self.assertIn(id2, listing.stdout)
        self.assertIn("second", listing.stdout)

    def test_list_month_filter_with_past_month(self):
        # Add expense with a specific date by using a different approach
        # Since add uses today's date, we test with the current month
        run_cli(self.data, "add", "5.00", "food", "coffee")
        current = run_cli(self.data, "list", "--month", self.month)
        self.assertIn("coffee", current.stdout)
        # A month that definitely has no expenses
        other = run_cli(self.data, "list", "--month", "2000-01")
        self.assertEqual(other.returncode, 0, other.stderr)
        self.assertNotIn("coffee", other.stdout)

    def test_summary_grand_total_format(self):
        run_cli(self.data, "add", "10.00", "food", "lunch")
        run_cli(self.data, "add", "2.50", "food", "snack")
        run_cli(self.data, "add", "7.00", "transport", "bus")
        summary = run_cli(self.data, "summary", "--month", self.month)
        self.assertEqual(summary.returncode, 0, summary.stderr)
        # Check that total line exists and has correct value
        self.assertRegex(summary.stdout.lower(), r"total\D*19\.50")

    def test_corrupt_data_file_errors_cleanly(self):
        # Write garbage to the data file
        with open(self.data, "w") as f:
            f.write("not valid json {{{")
        # Any command should exit non-zero with clear error, no traceback
        for cmd in ["list", "summary", "add", "delete"]:
            result = run_cli(self.data, cmd)
            # list and summary should still exit non-zero for corrupt data
            # (the contract says corrupt file = error)
            self.assertNotIn("Traceback", result.stderr + result.stdout,
                             f"Traceback found for command {cmd}")
        # Data file should be left untouched (not silently overwritten)
        # Run add again and verify it still sees the corrupt data
        result = run_cli(self.data, "add", "1.00", "food", "test")
        # add should fail because file is corrupt
        self.assertNotEqual(result.returncode, 0)

    def test_description_with_multiple_words(self):
        result = run_cli(self.data, "add", "10.00", "food", "team", "lunch", "at", "restaurant")
        self.assertEqual(result.returncode, 0)
        expense_id = added_id(result)
        listing = run_cli(self.data, "list")
        self.assertIn("restaurant", listing.stdout)
        self.assertIn("team", listing.stdout)


if __name__ == "__main__":
    unittest.main()