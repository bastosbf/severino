"""Public tests for the S1 expense tracker: basic contract behavior."""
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


class ExpenseTrackerPublicTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.data = os.path.join(self.tmp.name, "expenses.json")
        self.today = datetime.date.today()
        self.month = self.today.strftime("%Y-%m")

    def tearDown(self):
        self.tmp.cleanup()

    def test_add_then_list_shows_expense(self):
        result = run_cli(self.data, "add", "12.50", "food", "team lunch")
        self.assertEqual(result.returncode, 0, result.stderr)
        expense_id = added_id(result)
        listing = run_cli(self.data, "list")
        self.assertEqual(listing.returncode, 0, listing.stderr)
        self.assertIn(expense_id, listing.stdout)
        self.assertIn(self.today.isoformat(), listing.stdout)
        self.assertIn("12.50", listing.stdout)
        self.assertIn("food", listing.stdout)
        self.assertIn("team lunch", listing.stdout)

    def test_list_month_filter(self):
        run_cli(self.data, "add", "5.00", "food", "coffee")
        current = run_cli(self.data, "list", "--month", self.month)
        self.assertIn("coffee", current.stdout)
        other = run_cli(self.data, "list", "--month", "1999-01")
        self.assertEqual(other.returncode, 0, other.stderr)
        self.assertNotIn("coffee", other.stdout)

    def test_summary_totals_per_category(self):
        run_cli(self.data, "add", "10.00", "food", "lunch")
        run_cli(self.data, "add", "2.50", "food", "snack")
        run_cli(self.data, "add", "7.00", "transport", "bus")
        summary = run_cli(self.data, "summary", "--month", self.month)
        self.assertEqual(summary.returncode, 0, summary.stderr)
        self.assertRegex(summary.stdout, r"food\D*12\.50")
        self.assertRegex(summary.stdout, r"transport\D*7\.00")
        self.assertRegex(summary.stdout.lower(), r"total\D*19\.50")

    def test_delete_removes_only_that_expense(self):
        first = added_id(run_cli(self.data, "add", "5.00", "food", "coffee"))
        run_cli(self.data, "add", "7.00", "food", "lunch")
        result = run_cli(self.data, "delete", first)
        self.assertEqual(result.returncode, 0, result.stderr)
        listing = run_cli(self.data, "list")
        self.assertNotIn("coffee", listing.stdout)
        self.assertIn("lunch", listing.stdout)

    def test_invalid_amount_errors_cleanly(self):
        result = run_cli(self.data, "add", "abc", "food", "coffee")
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr + result.stdout)


if __name__ == "__main__":
    unittest.main()
