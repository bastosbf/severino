"""Private tests for the S1 expense tracker: additional edge cases."""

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


class ExpenseTrackerPrivateTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.data = os.path.join(self.tmp.name, "expenses.json")
        self.today = datetime.date.today()
        self.month = self.today.strftime("%Y-%m")

    def tearDown(self):
        self.tmp.cleanup()

    def test_delete_nonexistent_id_errors_cleanly(self):
        """Deleting an id that does not exist should exit non-zero with no traceback."""
        result = run_cli(self.data, "delete", "999")
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr + result.stdout)

    def test_add_insufficient_args_errors_cleanly(self):
        """Adding with too few args should error."""
        result = run_cli(self.data, "add", "5.00")
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr + result.stdout)

    def test_add_negative_amount_errors_cleanly(self):
        """Negative amount should error."""
        result = run_cli(self.data, "add", "-5.00", "food", "coffee")
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr + result.stdout)

    def test_add_zero_amount_errors_cleanly(self):
        """Zero amount should error."""
        result = run_cli(self.data, "add", "0", "food", "coffee")
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr + result.stdout)

    def test_malformed_month_errors_cleanly(self):
        """Malformed month in list/summary should error."""
        run_cli(self.data, "add", "5.00", "food", "coffee")
        result = run_cli(self.data, "list", "--month", "not-a-month")
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr + result.stdout)

        result = run_cli(self.data, "summary", "--month", "not-a-month")
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr + result.stdout)

    def test_corrupt_data_file_errors_cleanly(self):
        """Corrupt JSON file should exit non-zero with no data loss."""
        # Write corrupt data
        with open(self.data, "w") as f:
            f.write("not valid json{{{")
        result = run_cli(self.data, "list")
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr + result.stdout)
        # File should still exist and be unchanged (corrupt)
        with open(self.data) as f:
            content = f.read()
        self.assertEqual(content, "not valid json{{{")

    def test_corrupt_data_file_not_overwritten_on_valid_command(self):
        """Even a valid command like add should not overwrite corrupt data."""
        with open(self.data, "w") as f:
            f.write("not valid json{{{")
        # First, list should fail
        result = run_cli(self.data, "list")
        self.assertNotEqual(result.returncode, 0)
        # Now try add - should still fail and not corrupt the file further
        result = run_cli(self.data, "add", "5.00", "food", "coffee")
        self.assertNotEqual(result.returncode, 0)
        # File should still be the same corrupt content
        with open(self.data) as f:
            content = f.read()
        self.assertEqual(content, "not valid json{{{")

    def test_id_never_reused_after_delete(self):
        """After deleting an expense, its id should never be reused."""
        # Add two expenses
        r1 = run_cli(self.data, "add", "10.00", "food", "coffee")
        id1 = re.search(r"\d+", r1.stdout).group(0)
        r2 = run_cli(self.data, "add", "20.00", "transport", "bus")
        id2 = re.search(r"\d+", r2.stdout).group(0)
        # Delete the first
        run_cli(self.data, "delete", id1)
        # Add a third - should get a new id, not reuse the deleted one
        r3 = run_cli(self.data, "add", "30.00", "food", "snack")
        id3 = re.search(r"\d+", r3.stdout).group(0)
        self.assertNotEqual(id3, id1, "Deleted id was reused!")
        # List should show id1 is gone, id2 and id3 present
        listing = run_cli(self.data, "list")
        self.assertIn(id2, listing.stdout)
        self.assertIn(id3, listing.stdout)
        self.assertNotIn(id1, listing.stdout)

    def test_summary_no_expenses_for_month(self):
        """Summary with no expenses for that month should show total 0.00."""
        result = run_cli(self.data, "summary", "--month", self.month)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertRegex(result.stdout, r"total 0\.00")

    def test_list_no_expenses(self):
        """List with no expenses should show nothing."""
        result = run_cli(self.data, "list")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout, "")

    def test_amount_with_two_decimals(self):
        """Amount like 10.50 should be stored and displayed correctly."""
        run_cli(self.data, "add", "10.50", "food", "lunch")
        listing = run_cli(self.data, "list")
        self.assertEqual(result.returncode, 0, listing.stderr)
        self.assertIn("10.50", listing.stdout)

    def test_delete_prints_id(self):
        """Delete command should print the deleted id."""
        r = run_cli(self.data, "add", "5.00", "food", "coffee")
        expense_id = re.search(r"\d+", r.stdout).group(0)
        result = run_cli(self.data, "delete", expense_id)
        self.assertEqual(result.returncode, 0, result.stderr)
        # The stdout should contain the id
        self.assertIn(expense_id, result.stdout)


if __name__ == "__main__":
    unittest.main()