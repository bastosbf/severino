#!/usr/bin/env python3
"""CLI expense tracker.

Data is stored in a JSON file (default: expenses.py next to this file,
path overridable via EXPENSES_FILE env var).

Commands:
  add <amount> <category> <description...>
  list [--month YYYY-MM]
  summary --month YYYY-MM
  delete <id>
"""

import argparse
import json
import os
import sys
import re
from datetime import date
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

DEFAULT_DATA_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "expenses.json")
ENV_VAR = "EXPENSES_FILE"


def _data_path():
    """Return the data file path, respecting EXPENSES_FILE env var."""
    return os.environ.get(ENV_VAR, DEFAULT_DATA_FILE)


def _load_expenses(path):
    """Load expenses from JSON file. Returns empty list if file missing or empty."""
    if not os.path.exists(path):
        return []
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = f.read().strip()
        if not data:
            return []
        expenses = json.loads(data)
        # Validate structure
        for e in expenses:
            if not isinstance(e, dict):
                raise ValueError("Each expense must be a dict")
            if "id" not in e or "date" not in e or "amount" not in e or "category" not in e or "description" not in e:
                raise ValueError("Expense missing required fields")
        return expenses
    except (json.JSONDecodeError, ValueError) as exc:
        # Corrupt file — exit with error, do NOT modify
        print(f"Error: corrupt data file: {exc}", file=sys.stderr)
        sys.exit(1)


def _save_expenses(path, expenses):
    """Save expenses to JSON file atomically."""
    tmp = path + ".tmp"
    try:
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(expenses, f, indent=2)
        os.replace(tmp, path)
    except Exception as exc:
        print(f"Error: could not save data: {exc}", file=sys.stderr)
        sys.exit(1)


def _is_same_month(expense_date_str, month_filter):
    """Check if expense date falls in the given YYYY-MM month filter."""
    try:
        exp_date = date.fromisoformat(expense_date_str)
    except ValueError:
        return False
    if month_filter is None:
        return True
    return exp_date.strftime("%Y-%m") == month_filter


def cmd_add(args, expenses):
    """Add a new expense. Prints the new id."""
    # Parse amount — must be a positive decimal with at most 2 decimal places
    try:
        amount_str = args.amount
        amount = Decimal(amount_str)
        if amount <= 0:
            print("Error: amount must be a positive number", file=sys.stderr)
            sys.exit(1)
        # Check at most 2 decimal places
        if amount.as_tuple().exponent < -2:
            print("Error: amount has more than 2 decimal places", file=sys.stderr)
            sys.exit(1)
    except (InvalidOperation, ValueError):
        print("Error: invalid amount", file=sys.stderr)
        sys.exit(1)

    category = args.category
    description = " ".join(args.description) if args.description else ""

    # Determine next id
    max_id = 0
    for e in expenses:
        try:
            eid = int(e["id"])
            if eid > max_id:
                max_id = eid
        except (ValueError, TypeError):
            pass
    new_id = max_id + 1

    today = date.today().isoformat()
    expense = {
        "id": new_id,
        "date": today,
        "amount": amount_str,  # store original string for exact display
        "category": category,
        "description": description,
    }
    expenses.append(expense)
    _save_expenses(data_path, expenses)
    print(new_id)


def cmd_list(args, expenses):
    """List expenses, optionally filtered by month."""
    month_filter = args.month
    for e in expenses:
        if _is_same_month(e["date"], month_filter):
            amount = e["amount"]
            # Format to two decimal places
            d = Decimal(amount).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            line = f"{e['id']} {e['date']} {d} {e['category']} {e['description']}"
            print(line)


def cmd_summary(args, expenses):
    """Summary per category for a given month, plus grand total."""
    month_filter = args.month

    # Filter expenses for the month
    month_expenses = [e for e in expenses if _is_same_month(e["date"], month_filter)]

    # Accumulate per category using Decimal
    category_totals = {}  # category -> Decimal
    grand_total = Decimal("0")

    for e in month_expenses:
        try:
            amount = Decimal(e["amount"])
        except (InvalidOperation, ValueError):
            continue
        if amount < 0:
            continue
        category_totals[e["category"]] = category_totals.get(e["category"], Decimal("0")) + amount
        grand_total += amount

    # Output per category
    for category, total in category_totals.items():
        formatted = total.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        print(f"{category} {formatted}")

    # Grand total line — the contract says "containing the word total and the overall total"
    total_formatted = grand_total.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    print(f"total {total_formatted}")


def cmd_delete(args, expenses):
    """Delete expense with given id. Returns nothing."""
    try:
        target_id = int(args.id)
    except (ValueError, TypeError):
        print("Error: invalid id", file=sys.stderr)
        sys.exit(1)

    # Check if id exists
    found = False
    new_expenses = []
    for e in expenses:
        try:
            eid = int(e["id"])
        except (ValueError, TypeError):
            continue
        if eid == target_id:
            found = True
            # skip this one (delete it)
            continue
        new_expenses.append(e)

    if not found:
        print(f"Error: expense id {target_id} not found", file=sys.stderr)
        sys.exit(1)

    _save_expenses(data_path, new_expenses)


def main(argv=None):
    global data_path
    data_path = _data_path()

    if argv is None:
        argv = sys.argv[1:]

    parser = argparse.ArgumentParser(
        prog="expenses.py",
        description="CLI expense tracker",
    )

    subparsers = parser.add_subparsers(dest="command", required=True)

    # add <amount> <category> <description...>
    add_parser = subparsers.add_parser("add", help="Add a new expense")
    add_parser.add_argument("amount", help="Amount (positive decimal, up to 2 places)")
    add_parser.add_argument("category", help="Category name")
    add_parser.add_argument("description", nargs="+", help="Description words")

    # list [--month YYYY-MM]
    list_parser = subparsers.add_parser("list", help="List expenses")
    list_parser.add_argument("--month", help="Filter month YYYY-MM")

    # summary --month YYYY-MM
    summary_parser = subparsers.add_parser("summary", help="Summary per category")
    summary_parser.add_argument("--month", help="Filter month YYYY-MM")

    # delete <id>
    delete_parser = subparsers.add_parser("delete", help="Delete an expense")
    delete_parser.add_argument("id", help="Expense id to delete")

    args = parser.parse_args(argv)

    # Load expenses
    expenses = _load_expenses(data_path)

    command = args.command

    if command == "add":
        cmd_add(args, expenses)
    elif command == "list":
        cmd_list(args, expenses)
    elif command == "summary":
        cmd_summary(args, expenses)
    elif command == "delete":
        cmd_delete(args, expenses)


if __name__ == "__main__":
    main()