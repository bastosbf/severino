
# M2 — Flutter Expense App with Budget

## Brief
"I want to track my spending in the browser: add expenses with amount,
category and date; see this month's total per category; set a monthly budget
and see how much is left. Only I should see my data, and it must be free to run."

## Constraints
- Flutter + Firebase Spark + GitHub Actions deploy (Severino template).
- Money handled exactly (cents as integers, never float totals).
- Aggregation must be read-efficient: no whole-collection scans per screen
  load without a stated, bounded strategy.
- Categories: fixed starter set plus user-created categories.

## Budget
3 hours wall-clock, human only for account creation/secret approval.
