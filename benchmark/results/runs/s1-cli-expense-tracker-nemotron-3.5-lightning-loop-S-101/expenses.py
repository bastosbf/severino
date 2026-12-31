#!/usr/bin/env python3
"""CLI Expense Tracker — standard library only, Python 3.11+."""

import json
import os
import sys
import re
from datetime import date
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

EXPENSES_DEFAULT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "expenses.json")

VALID_COMMANDS = {"add", "list", "summary", "delete"}


def _load_data(path: str) -> dict | None:
    """Load the JSON data file.  Returns None if the file doesn't exist.
    Raises ValueError if the file is not valid JSON or has wrong schema."""
    if not os.path.exists(path):
        return None
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
    except (json.JSONDecodeError, OSError) as exc:
        raise ValueError(f"Cannot read data file: {exc}") from exc
    # Validate schema: must be a list of expense dicts
    if not isinstance(data, list):
        raise ValueError("Data file must contain a JSON list of expenses.")
    for idx, item in enumerate(data):
        if not isinstance(item, dict):
            raise ValueError(f"Expense entry {idx} is not a dict.")
        for key in ("id", "date", "amount", "category", "description"):
            if key not in item:
                raise ValueError(f"Expense entry {idx} missing key '{key}'.")
        # Type checks
        if not isinstance(item["id"], int):
            raise ValueError(f"Expense entry {idx} id must be int.")
        if not isinstance(item["date"], str):
            raise ValueError(f"Expense entry {idx} date must be str.")
        if not isinstance(item["category"], str):
            raise ValueError(f"Expense entry {idx} category must be str.")
        if not isinstance(item["description"], str):
            raise ValueError(f"Expense entry {idx} description must be str.")
        try:
            Decimal(str(item["amount"]))
        except (InvalidOperation, TypeError):
            raise ValueError(f"Expense entry {idx} amount is not a valid decimal.")
    return data


def _save_data(path: str, data: list) -> None:
    """Atomically write the data file by writing to a temp then renaming."""
    tmp_path = path + ".tmp"
    try:
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, path)
    except OSError as exc:
        # Leave original untouched; let caller handle
        raise ValueError(f"Failed to write data file: {exc}") from exc


def _is_today(d: str) -> bool:
    """Check if date string YYYY-MM-DD is today."""
    try:
        return date.fromisoformat(d) == date.today()
    except ValueError:
        return False


def _parse_amount(raw: str) -> Decimal:
    """Parse a decimal amount string, ensuring at most 2 decimal places and positive."""
    try:
        d = Decimal(raw)
    except (InvalidOperation, TypeError):
        raise ValueError(f"Invalid amount: '{raw}'. Use at most 2 decimal places (e.g. 10, 10.5, 10.50).")
    # Check that the value has at most 2 decimal places
    try:
        quantized = d.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    except Exception:
        raise ValueError(f"Invalid amount: '{raw}'.")
    if d != quantized:
        raise ValueError(f"Amount has more than 2 decimal places: '{raw}'. Use e.g. 10.50.")
    if d < 0:
        raise ValueError(f"Amount must be positive: '{raw}'.")
    return d


# ---------------------------------------------------------------------------
# Command handlers — each catches validation errors cleanly, no tracebacks
# ---------------------------------------------------------------------------

def cmd_add(args: list, data: list, data_path: str) -> int:
    """Add an expense.  args: [amount, category, description...]"""
    if len(args) < 3:
        print("Usage: add <amount> <category> <description...>", file=sys.stderr)
        return 1
    amount_raw = args[0]
    category = args[1]
    description = " ".join(args[2:])
    try:
        amount = _parse_amount(amount_raw)
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    # New id: max existing + 1, or 1 if empty
    new_id = 1
    if data:
        new_id = max(e["id"] for e in data) + 1

    today_iso = date.today().isoformat()
    expense = {
        "id": new_id,
        "date": today_iso,
        "amount": float(amount),
        "category": category,
        "description": description,
    }
    data.append(expense)
    try:
        _save_data(data_path, data)
    except ValueError as exc:
        data.pop()  # remove the expense we just added
        print(f"Error saving data: {exc}", file=sys.stderr)
        return 1
    print(new_id)
    return 0


def cmd_list(args: list, data: list, data_path: str) -> int:
    """List expenses.  args: [--month YYYY-MM]"""
    month_filter = None
    if "--month" in args:
        idx = args.index("--month")
        if idx + 1 >= len(args):
            print("Usage: list [--month YYYY-MM]", file=sys.stderr)
            return 1
        month_filter = args[idx + 1]
        if not re.fullmatch(r"\d{4}-\d{2}", month_filter):
            print(f"Invalid month format: '{month_filter}'. Use YYYY-MM.", file=sys.stderr)
            return 1

    for e in data:
        if month_filter and e["date"][:7] != month_filter:
            continue
        amount = Decimal(str(e["amount"])).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        print(f"{e['id']} {e['date']} {amount} {e['category']} {e['description']}")
    return 0


def cmd_summary(args: list, data: list, data_path: str) -> int:
    """Summary per category for a month.  args: [--month YYYY-MM]"""
    month_filter = None
    if "--month" in args:
        idx = args.index("--month")
        if idx + 1 >= len(args):
            print("Usage: summary --month YYYY-MM", file=sys.stderr)
            return 1
        month_filter = args[idx + 1]
        if not re.fullmatch(r"\d{4}-\d{2}", month_filter):
            print(f"Invalid month format: '{month_filter}'. Use YYYY-MM.", file=sys.stderr)
            return 1

    filtered = data
    if month_filter:
        filtered = [e for e in data if e["date"][:7] == month_filter]

    categories: dict[str, Decimal] = {}
    for e in filtered:
        cat = e["category"]
        amt = Decimal(str(e["amount"]))
        categories[cat] = categories.get(cat, Decimal("0")) + amt

    grand_total = sum(categories.values(), Decimal("0"))

    for cat, total in categories.items():
        total_quant = total.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        print(f"{cat} {total_quant}")

    grand_total_quant = grand_total.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    print(f"total {grand_total_quant}")
    return 0


def cmd_delete(args: list, data: list, data_path: str) -> int:
    """Delete an expense by id.  args: [id]"""
    if len(args) < 1:
        print("Usage: delete <id>", file=sys.stderr)
        return 1
    id_str = args[0]
    if not re.fullmatch(r"\d+", id_str):
        print(f"Invalid id: '{id_str}'. Must be a positive integer.", file=sys.stderr)
        return 1
    target_id = int(id_str)

    original_len = len(data)
    new_data = [e for e in data if e["id"] != target_id]
    if len(new_data) == original_len:
        print(f"Error: no expense with id {target_id} found.", file=sys.stderr)
        return 1

    data.clear()
    data.extend(new_data)
    try:
        _save_data(data_path, data)
    except ValueError as exc:
        print(f"Error saving data: {exc}", file=sys.stderr)
        # Data is already filtered; we can't easily restore, but exit error
        return 1
    return 0


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> None:
    data_path = os.environ.get("EXPENSES_FILE", EXPENSES_DEFAULT)

    if len(sys.argv) < 2:
        print("Unknown command. Use add, list, summary, or delete.", file=sys.stderr)
        sys.exit(1)

    command = sys.argv[1]
    if command not in VALID_COMMANDS:
        print(f"Unknown command: '{command}'. Use add, list, summary, or delete.", file=sys.stderr)
        sys.exit(1)

    try:
        data = _load_data(data_path) or []
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(1)

    if command == "add":
        ret = cmd_add(sys.argv[2:], data, data_path)
    elif command == "list":
        ret = cmd_list(sys.argv[2:], data, data_path)
    elif command == "summary":
        ret = cmd_summary(sys.argv[2:], data, data_path)
    elif command == "delete":
        ret = cmd_delete(sys.argv[2:], data, data_path)
    else:
        ret = 1

    sys.exit(ret)


if __name__ == "__main__":
    main()