#!/usr/bin/env python3
"""CLI expense tracker.

Data persists in a JSON file path overridable via EXPENSES_FILE env var.
Commands: add, list, summary, delete.
"""

import json
import os
import sys
from datetime import date
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

DEFAULT_DATA_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "expenses_data.json")

COMMAND_ADD = "add"
COMMAND_LIST = "list"
COMMAND_SUMMARY = "summary"
COMMAND_DELETE = "delete"


def load_data(path):
    """Load expense data from JSON file. Returns dict or None if file missing/empty."""
    if not os.path.exists(path):
        return None
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
    except (json.JSONDecodeError, ValueError) as e:
        raise SystemExit(f"Error: data file '{path}' is corrupt: {e}") from e
    if not isinstance(data, dict):
        raise SystemExit(f"Error: data file '{path}' has unexpected format")
    return data


def save_data(path, data):
    """Save expense data to JSON file atomically."""
    tmp_path = path + ".tmp"
    try:
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)
        os.replace(tmp_path, path)
    except Exception:
        try:
            os.unlink(tmp_path)
        except Exception:
            pass
        raise


def _int_keys(data):
    """Return a list of integer keys from data, handling string keys from JSON."""
    try:
        return [int(k) for k in data.keys()]
    except (ValueError, TypeError):
        return []


def parse_amount(raw):
    """Parse a string amount into a Decimal. Validates positive and <=2 decimal places."""
    try:
        d = Decimal(raw)
    except InvalidOperation:
        raise SystemExit(f"Error: invalid amount '{raw}'")
    if d <= 0:
        raise SystemExit(f"Error: amount must be positive, got '{raw}'")
    # Check decimal places from the original string
    if "." in raw:
        integer_part, frac_part = raw.split(".", 1)
        frac_stripped = frac_part.rstrip("0")
        if len(frac_stripped) > 2:
            raise SystemExit(
                f"Error: amount has more than two decimal places: '{raw}'"
            )
    return d


def cmd_add(args, data, path):
    """Add an expense: add <amount> <category> <description...>"""
    if len(args) < 3:
        raise SystemExit("Usage: add <amount> <category> <description...>")
    amount_raw = args[0]
    category = args[1]
    description = " ".join(args[2:]) if len(args) > 2 else ""
    amount = parse_amount(amount_raw)
    # Get next ID, handling string keys from JSON
    int_keys = _int_keys(data)
    expense_id = max(int_keys) + 1 if int_keys else 1
    today = date.today().isoformat()
    expense = {
        expense_id: {
            "id": expense_id,
            "date": today,
            "amount": str(amount),
            "category": category,
            "description": description,
        }
    }
    data.update(expense)
    save_data(path, data)
    print(expense_id)


def cmd_list(args, data, path):
    """List expenses: list [--month YYYY-MM]"""
    month_filter = None
    i = 0
    while i < len(args):
        if args[i] == "--month" and i + 1 < len(args):
            month_filter = args[i + 1]
            i += 2
        else:
            i += 1

    today = date.today().isoformat()
    expenses = data or {}

    if month_filter:
        filtered = {}
        for eid, exp in expenses.items():
            if exp.get("date", "").startswith(month_filter):
                filtered[eid] = exp
        expenses = filtered

    # Sort by id numerically
    sorted_expenses = sorted(expenses.items(), key=lambda x: int(x[0]))

    for eid, exp in sorted_expenses:
        amount = exp["amount"]
        date_str = exp["date"]
        category = exp["category"]
        description = exp["description"]
        print(f"{eid} {date_str} {amount} {category} {description}")


def cmd_summary(args, data, path):
    """Summary: summary --month YYYY-MM"""
    month_filter = None
    i = 0
    while i < len(args):
        if args[i] == "--month" and i + 1 < len(args):
            month_filter = args[i + 1]
            i += 2
        else:
            i += 1

    expenses = data or {}

    if month_filter:
        filtered = {}
        for eid, exp in expenses.items():
            if exp.get("date", "").startswith(month_filter):
                filtered[eid] = exp
        expenses = filtered

    # Calculate per-category totals
    category_totals = {}
    grand_total = Decimal("0")

    for eid, exp in expenses.items():
        amount = Decimal(exp["amount"])
        category = exp["category"]
        category_totals[category] = category_totals.get(category, Decimal("0")) + amount
        grand_total += amount

    # Output per-category totals
    for category in sorted(category_totals.keys()):
        total = category_totals[category]
        formatted = total.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        print(f"{category} {formatted}")

    # Grand total line
    grand_formatted = grand_total.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    print(f"total {grand_formatted}")


def cmd_delete(args, data, path):
    """Delete: delete <id>"""
    if len(args) < 1:
        raise SystemExit("Usage: delete <id>")
    try:
        expense_id = int(args[0])
    except ValueError:
        raise SystemExit(f"Error: invalid id '{args[0]}'")

    # Check using string key (since JSON keys are strings)
    if str(expense_id) not in data:
        raise SystemExit(f"Error: expense id {expense_id} not found")

    del data[str(expense_id)]
    save_data(path, data)
    print(expense_id)


def main():
    if not sys.argv[1:]:
        raise SystemExit("Usage: expenses.py <command> [args...]")
    command = sys.argv[1]

    # Determine data file path
    data_file = os.environ.get("EXPENSES_FILE", DEFAULT_DATA_FILE)

    # Load data
    data = load_data(data_file)
    if data is None:
        data = {}

    # Map command to handler
    commands = {
        COMMAND_ADD: lambda: cmd_add(sys.argv[2:], data, data_file),
        COMMAND_LIST: lambda: cmd_list(sys.argv[2:], data, data_file),
        COMMAND_SUMMARY: lambda: cmd_summary(sys.argv[2:], data, data_file),
        COMMAND_DELETE: lambda: cmd_delete(sys.argv[2:], data, data_file),
    }

    if command not in commands:
        raise SystemExit(f"Error: unknown command '{command}'. Use add, list, summary, or delete.")

    try:
        commands[command]()
    except SystemExit:
        raise
    except Exception as e:
        raise SystemExit(f"Error: {e}")


if __name__ == "__main__":
    main()