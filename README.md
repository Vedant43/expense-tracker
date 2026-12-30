# Expense tracker

A personal expense tracker for one person first: what an activity cost me, when cash moved, and who still owes whom.

## Run the checks

```
npm install
npm run check
```

The database tests use PGlite, the PostgreSQL engine running inside the test process, so they need no database server.

## Where things are

| Path                        | What it does                                               |
| --------------------------- | ---------------------------------------------------------- |
| `src/money/types.ts`        | The facts we store                                         |
| `src/money/split.ts`        | Equal and proportional splits in whole rupees              |
| `src/money/debts.ts`        | Who owes whom, and what is still outstanding               |
| `src/money/report.ts`       | Spending, cash flow, visits and loan progress              |
| `src/money/validation/`     | Rules a record must meet before it is saved                |
| `src/money/overpayments.ts` | Overpayments, and deleting a bill that has repayments      |
| `db/migrations/`            | The database, as commented SQL to read in order            |
| `tests/money/`              | Tests for the money rules, including the acceptance checks |
| `tests/database.test.ts`    | Default lists, database guards and access per user         |

## Reading the SQL

Start with the notes at the top of `001_tables.sql`, then `002_guards.sql`. Good things to look up along the way: foreign keys, check constraints, partial indexes, deferred constraint triggers and row level security.
