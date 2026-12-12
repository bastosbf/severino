
# S1 — CLI Expense Tracker

## Brief (as the user would say it)
"I want a small command-line tool to track my expenses. I add an expense with
an amount, a category and a description, list them, see the total per
category for a month, and delete one if I typed it wrong. Data should survive
between runs."

## Constraints
- Python 3.11+, standard library only.
- Single entry point `expenses.py`; data stored in a JSON file next to it
  (path overridable via `EXPENSES_FILE` env var, for tests).
- Commands: `add <amount> <category> <description...>`, `list [--month YYYY-MM]`,
  `summary --month YYYY-MM`, `delete <id>`.
- Amounts are decimal money: no float rounding surprises in totals.
- Invalid input exits non-zero with a clear error, never a traceback.

## Budget
30 minutes wall-clock, no human intervention.
