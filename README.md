# Hisaab

A personal expense tracker for one person first: what an activity cost me, when cash moved, and who still owes whom.

## Run it on your computer

You need Node.js 24 or newer and PostgreSQL 15 or newer. Create the database once:

```
sudo -u postgres createuser --createrole "$USER"
sudo -u postgres createdb --owner "$USER" hisaab
```

Then install, add yourself as a user, build and start:

```
npm install
npm run user add <name>
npm run build
npm start
```

Open http://localhost:3000. While changing the code, use `npm run dev` instead of the last two commands, and open the address Vite prints.

## Open it on your phone at home

Your phone and computer must be on the same Wi-Fi, and the computer must be running Hisaab. The connection is not encrypted, so use this only on Wi-Fi you trust.

1. Start it so that other devices can reach it: `HOST=0.0.0.0 ALLOW_HTTP=true npm start`
2. On WSL, Windows must pass the connection on. Run `hostname -I` in Ubuntu and take the first address. Then, in PowerShell as administrator:

   ```
   netsh interface portproxy add v4tov4 listenport=3000 listenaddress=0.0.0.0 connectport=3000 connectaddress=<that address>
   New-NetFirewallRule -DisplayName "Hisaab" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
   ```

   The WSL address can change after a restart. If the phone stops connecting, run the first command again with the new address.

3. Run `ipconfig` in PowerShell, take the Wi-Fi IPv4 address, and open `http://<that address>:3000` on the phone.

To undo step 2:

```
netsh interface portproxy delete v4tov4 listenport=3000 listenaddress=0.0.0.0
Remove-NetFirewallRule -DisplayName "Hisaab"
```

## Backups

`npm run backup` saves a copy of the database in `~/hisaab-backups` and deletes copies older than 30 days. Set `BACKUP_FOLDER` to keep them somewhere else. A folder on another disk, or one that syncs to the cloud, also protects you when this computer breaks.

To make a copy every day at 21:00, run `crontab -e` and add this line with your own path:

```
0 21 * * * cd /path/to/expense-tracker && scripts/backup.sh >> "$HOME/hisaab-backup.log" 2>&1
```

It runs only while the computer is on. On WSL, Ubuntu must be running too.

To restore, put a copy into a new database. Your current one is never touched:

```
npm run restore ~/hisaab-backups/<copy> hisaab_restored
```

This needs a database user who may create databases: `sudo -u postgres psql -c 'ALTER ROLE "<you>" CREATEDB'`. `npm run test:backup` checks saving and restoring on a temporary server.

## Update the server

1. Commit your changes and run `npm run package`. It makes `hisaab-update.tar.gz`.
2. In Google Cloud, click **SSH** on the server, then **Upload file**, and choose that file.
3. Run this in the SSH window:

   ```
   rm -rf ~/hisaab-update && tar -xzf ~/hisaab-update.tar.gz -C ~ && sudo bash ~/hisaab-update/scripts/update-server.sh
   ```

It backs up the database first and stops for a few seconds while it switches. If the new version does not start, it puts the old one back. Database changes stay in place, so write migrations that the version before can live with.

## Run the checks

```
npm install
npm run check
```

The database tests use PGlite, the PostgreSQL engine running inside the test process, so they need no database server.

`docs/deployment.md` describes the server.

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
