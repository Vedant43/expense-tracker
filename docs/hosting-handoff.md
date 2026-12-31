# Handoff: hosting Hisaab

For whoever sets up hosting next, person or coding agent. The app is built. **Nothing about hosting has been done or tried.** Start with `README.md`, then this file.

## What the app is

A personal expense tracker, used mostly on a phone. It has one user now, and accounts are kept separate so that more can be added.

- One Node process (`src/server/main.ts`) serves both the API under `/api` and the built screens from `dist/`.
- The server is TypeScript that Node runs directly. It has no build step. Only the screens are built, with `npm run build`.
- PostgreSQL holds everything. There are no uploaded files, queues, scheduled jobs or outside services.
- Database changes in `db/migrations/` are applied each time the server starts.

## What the owner has decided

- PostgreSQL on one small server that is always on, reached over HTTPS. The owner chose PostgreSQL over SQLite in order to learn it.
- A daily database backup, kept for 30 days, whose restore has been tested.
- No offline use. CSV export, restore inside the app and undo are for later.

Not decided: the provider, the domain name, and where copies of the backup go outside the server. A free Google Cloud e2-micro and a cheap Indian VPS were mentioned as options, but neither was chosen. Check current prices and free limits before recommending one.

## Settings

| Variable        | Default                        | On a server                                            |
| --------------- | ------------------------------ | ------------------------------------------------------ |
| `HOST`          | `127.0.0.1`                    | Keep it. Only the HTTPS proxy should reach the app.    |
| `PORT`          | `3000`                         | Any free port                                          |
| `DATABASE_URL`  | `hisaab` over the local socket | Not needed when PostgreSQL is on the same server       |
| `ALLOW_HTTP`    | not set                        | **Never set it.** It lets the session cookie use HTTP. |
| `BACKUP_FOLDER` | `~/hisaab-backups`             | Your choice                                            |

`npm start` also reads a `.env` file when there is one. The backup scripts do not.

## Fix this before going online

**The sign-in limit does not work properly behind a proxy.** `main.ts` takes the visitor's address from the connection. Behind a proxy on the same server, that is always `127.0.0.1`. The limit is 10 attempts in 15 minutes for each address and name together, so a stranger who guesses the owner's name could keep the owner from signing in.

Read the address that the proxy reports, but only when the connection comes from that proxy. Anyone can send a false `X-Forwarded-For` header. `createApp` already accepts `getClientAddress`, so the change belongs in `main.ts`. Add a test.

## Steps

1. Agree on the provider, the domain and where outside copies of the backup go.
2. Fix the sign-in limit, as above.
3. Prepare the server: its own user without administrator rights, Node 24 or newer, PostgreSQL 15 or newer, automatic security updates, and a firewall that opens only SSH, 80 and 443. PostgreSQL must not be reachable from the internet.
4. Create the database as in the README. The role needs `CREATEROLE`, because migration 002 creates the role `hisaab_app`.
5. Install and build. `vite build` needs the development packages (`npm ci`), while running needs only `npm ci --omit=dev`. On a server with little memory, build elsewhere and copy `dist/`.
6. Run it as a systemd service that restarts after a failure and starts with the server. It stops cleanly on `SIGTERM`.
7. Put an HTTPS proxy in front, such as Caddy, which also renews certificates. **It must pass on the original `Host` header.** The app decides from it whether the cookie is HTTPS only, and treats `localhost` and `127.0.0.1` as this computer.
8. Add the user with `npm run user add <name>`. The owner types the password.
9. Schedule `scripts/backup.sh` daily, and copy the backups to another place. A copy on the same disk does not survive losing the server.
10. Restore one of the server's own copies with `scripts/restore.sh`, and look at it.
11. If the owner already has entries at home, move them with a backup and a restore instead of step 8. The passwords come along.

## Check when it is online

- The address opens over HTTPS, and `http://` redirects to it.
- After signing in, the `session` cookie is `Secure`, `HttpOnly` and `SameSite=Strict`.
- Ports 3000 and 5432 do not answer from outside.
- Many wrong passwords from one address do not lock out another address.
- Adding an expense works on a real phone, also after the server restarts.
- A backup appears the next day.

## Working in this repository

- Readability and maintainability come first: well-known libraries, small files, comments that explain why.
- Make small commits with one purpose each. Do not add a `Co-Authored-By` line for an AI. The owner pushes.
- Run `npm run check` before each commit, `npm run test:postgres` after database changes, and `npm run test:backup` after changes to the backup scripts.
- Totals are never stored. Everything is calculated from facts by `src/money`.
- Row level security in PostgreSQL keeps users apart. Run queries for a signed-in user through `runAsUser`.
- Do not print or commit passwords, `.env` files or backups.

## Known limits

- Refunds and settlements cannot be edited, only deleted and recorded again.
- A category used by saved entries can be archived. To delete it, move its entries first, one subcategory at a time. Entries under its "Other" cannot be moved, so such a category can only be archived.
- The phone instructions in the README have not been tried on a real phone.
