# Hisaab deployment on Google Cloud

**31 December 2026 · Project `hisaab-519416` · VM `hisaab-1` · Iowa, `us-central1-a`**

The owner opened [Hisaab on a phone](https://hisaab.taile28ff0.ts.net/) after installing Tailscale. The VM runs the app and PostgreSQL. Tailscale Serve terminates HTTPS and forwards requests to the app on loopback. The [original hosting handoff](hosting-handoff.md) records the starting plan.

| Item            | Result                                                                                        |
| --------------- | --------------------------------------------------------------------------------------------- |
| Source          | GitHub revision `e5e7770` with the local proxy fix from `e1aca6b` applied during installation |
| App             | Node.js 24.24.0, built frontend in `/opt/hisaab/dist`, server on `127.0.0.1:3000`             |
| Database        | PostgreSQL database `hisaab`, Unix socket under `/var/run/postgresql`                         |
| Phone access    | Confirmed by the owner through Tailscale                                                      |
| Backup          | First dump restored and checked by the installer. Daily timer at 21:00 India time             |
| Custom address  | `hisaab.vedantsuthar.in` at Hostinger, mapping pending                                        |
| Off-server copy | Destination still to be chosen                                                                |

[Jump to the full SSH paste](#exact-ssh-paste) for the original file list, commands, service definitions and installer. The commands below distinguish the console choices, proposed alternatives and confirmed results. The VM was operated through the owner's browser. No remote shell history or billing export was available.

## 1. Local checkout and sign-in fix

The workspace was `/home/vedant/Projects`. The first clone attempt failed to resolve GitHub. The retry with network access succeeded. The checkout was clean on `main` tracking `origin/main` at `e5e7770`.

```bash
git clone https://github.com/Vedant43/expense-tracker.git expense-tracker
cd expense-tracker
git status -sb
git remote get-url origin
git log -1 --oneline
cat README.md docs/hosting-handoff.md
```

The handoff identified a shared sign-in limit behind a reverse proxy. The existing limiter allows 10 attempts in 15 minutes per normalized username and client address. A local proxy makes the socket peer look like `127.0.0.1` for every visitor.

The fix in [clientAddress.ts](../src/server/clientAddress.ts) reads the socket peer via Hono. It only considers the final comma-separated `X-Forwarded-For` value when the peer matches `TRUSTED_PROXY`. Node's `isIP` checks the value. Absent or invalid values fall back to the peer. [main.ts](../src/server/main.ts) supplies the setting. The [auth test](../tests/server/auth.test.ts) checks forged prefixes, the eleventh attempt returning 429, a separate IPv6 visitor and a direct connection trying to spoof another address. The service trusts only the local proxy.

The laptop had Node 18.19.1 and npm 9.2.0. The project requires Node 24 or newer. We installed a temporary toolchain, used the lockfile and ran the repository checks. All 220 tests across 44 files passed, including type checking, linting and formatting. Vite built 336 modules.

```bash
npm install --prefix /tmp/hisaab-tools node@24 npm@11 --no-audit --no-fund --fetch-retries=1
export PATH=/tmp/hisaab-tools/node_modules/.bin:/usr/local/bin:/usr/bin:/bin
npm ci --no-audit --no-fund --fetch-retries=1
npm exec -- prettier --write src/server/clientAddress.ts tests/server/auth.test.ts docs/hosting-handoff.md
npm run check
npm run build
git add -- docs/hosting-handoff.md src/server/main.ts src/server/clientAddress.ts tests/server/auth.test.ts
git diff --cached --check
git -c user.name=Codex -c user.email=codex@localhost commit -m 'fix: rate-limit sign-ins by visitor behind a trusted proxy'
```

The Git identity was supplied per commit because the checkout had no configured author. The owner handles pushes. The deployment used the public base plus the two changed server files embedded in the SSH paste. It did not depend on a push.

## 2. Google Cloud and the cost target

The owner selected Compute Engine for a single always-on server. In [Google Cloud Console](https://console.cloud.google.com/) the project was **Hisaab**, ID `hisaab-519416`. The project needed a billing account and the Compute Engine API. The [VM creation form](https://console.cloud.google.com/compute/instancesAdd?project=hisaab-519416) showed the following choices.

| Setting           | Value                                                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Name and location | `hisaab-1`, Iowa `us-central1`, zone `us-central1-a`                                                                   |
| Machine           | General purpose E2, `e2-micro`, 2 shared vCPUs and 1 GB RAM                                                            |
| Provisioning      | Standard, live migration for host maintenance                                                                          |
| OS                | Debian GNU/Linux 13 (trixie), x86-64                                                                                   |
| Boot disk         | 20 GB standard persistent disk (`pd-standard`), read/write, auto-delete with VM                                        |
| Data protection   | No backups in the VM form, no replication. PostgreSQL backups run separately                                           |
| Network           | `hisaab-net`, subnet `hisaab-iowa`, dual-stack with external IPv6                                                      |
| IPv4              | Automatic internal address, external address **None**                                                                  |
| IPv6              | External ephemeral automatic address, Premium network tier                                                             |
| Firewall          | HTTP and HTTPS checkboxes clear. Browser SSH through IAP                                                               |
| Observability     | The form initially selected Install Ops Agent. We advised clearing it before creation. Final checkbox state unverified |

The original estimate was US$8.11. A screenshot showed US$7.11 with US$6.11 for compute and US$1.00 for a 10 GB balanced disk. Switching to 20 GB standard disk showed US$0.00 for storage and US$6.11 for compute. The form still displayed the daily `default-schedule-1` snapshot option until **No backups** was selected. The last screenshot showed no snapshot schedule.

[Google's Free Tier](https://cloud.google.com/free/docs/free-cloud-features) covers one eligible VM's monthly hours, 30 GB-months of standard disk and 1 GB of eligible outbound transfer from North America per month. Usage is shared across the billing account. [External IPv6 is free](https://cloud.google.com/vpc/network-pricing). Avoiding public IPv4 saves about US$3.60–3.72 per month at US$0.005 per hour. [Tailscale Personal](https://tailscale.com/pricing) is free for personal use. The target was US$0 within these limits. No actual invoice was inspected.

To verify the bill, open [Billing](https://console.cloud.google.com/billing), select the account, then **Reports → SKUs — this month**. Filter to Compute Engine and retain all projects. Under Savings, include Free Tier and exclude trial credits to see the effect of the allowance alone. Compare Usage cost, Other savings and Subtotal. Download the CSV for usage amounts and units. [Billing report guide](https://cloud.google.com/billing/docs/how-to/reports)

## 3. Network and SSH access

The owner preferred the browser. In [VPC networks](https://console.cloud.google.com/networking/networks/list?project=hisaab-519416), choose **Create VPC network**, name it `hisaab-net` and use Custom subnet creation. Under New subnet enter `hisaab-iowa`, `us-central1`, IPv4 and IPv6 (dual-stack), IPv4 range `10.10.0.0/24` and External IPv6. Click Done, leave predefined firewall rules clear and create the network. [VPC instructions](https://cloud.google.com/vpc/docs/create-modify-vpc-networks)

The VM form first showed only `default`. The VPC details screenshot confirmed the subnet, gateway `10.10.0.1`, external IPv6 /64 and the correct project. Refreshing or reopening the VM form made the new network available. Under Networking, expand the interface, choose the network first, then the subnet. Select dual-stack, automatic internal IPv4, **None** for external IPv4 and **Ephemeral (Automatic)** for external IPv6. Click Done. The /64 belongs to the subnet. The VM's own address comes from its network interface. [IPv6 instructions](https://cloud.google.com/compute/docs/instances/create-ipv6-instance)

In [Firewall rules](https://console.cloud.google.com/networking/firewalls/list?project=hisaab-519416), the rule specified for [Identity-Aware Proxy](https://cloud.google.com/iap/docs/using-tcp-forwarding) was `hisaab-ssh`, network `hisaab-net`, ingress, allow, all instances in that network, source IPv4 range `35.235.240.0/20`, TCP port 22 only. Browser SSH worked. The rule list itself was not inspected.

These were the Cloud Shell equivalents provided before the switch to browser instructions. They are included for reference. Creating the same resources again would cause conflicts.

```bash
gcloud compute networks create hisaab-net \
  --project=hisaab-519416 --subnet-mode=custom
gcloud compute networks subnets create hisaab-iowa \
  --project=hisaab-519416 --network=hisaab-net \
  --region=us-central1 --range=10.10.0.0/24 \
  --stack-type=IPV4_IPV6 --ipv6-access-type=EXTERNAL
gcloud compute firewall-rules create hisaab-ssh \
  --project=hisaab-519416 --network=hisaab-net \
  --allow=tcp:22 --source-ranges=35.235.240.0/20
gcloud compute ssh hisaab-1 --project=hisaab-519416 \
  --zone=us-central1-a --tunnel-through-iap
```

### VM form's generated command

The owner shared this **Equivalent code** preview for review. It includes the default Compute Engine service account, OS Config metadata, vTPM, integrity monitoring and an Ops Agent policy. The preview is evidence of form settings. It does not establish that the policy commands ran. The recommended final action was to clear **Observability → Install Ops Agent** before clicking Create.

```bash
gcloud compute instances create hisaab-1 \
    --project=hisaab-519416 \
    --zone=us-central1-a \
    --machine-type=e2-micro \
    --network-interface=ipv6-network-tier=PREMIUM,stack-type=IPV4_IPV6,subnet=hisaab-iowa,no-address \
    --metadata=enable-osconfig=TRUE \
    --maintenance-policy=MIGRATE \
    --provisioning-model=STANDARD \
    --service-account=388475191698-compute@developer.gserviceaccount.com \
    --scopes=https://www.googleapis.com/auth/devstorage.read_only,https://www.googleapis.com/auth/logging.write,https://www.googleapis.com/auth/monitoring.write,https://www.googleapis.com/auth/service.management.readonly,https://www.googleapis.com/auth/servicecontrol,https://www.googleapis.com/auth/trace.append \
    --create-disk=auto-delete=yes,boot=yes,device-name=hisaab-1,image=projects/debian-cloud/global/images/debian-13-trixie-v20261230,mode=rw,size=20,type=pd-standard \
    --no-shielded-secure-boot \
    --shielded-vtpm \
    --shielded-integrity-monitoring \
    --labels=goog-ops-agent-policy=v2-template-1-7-0,goog-ec-src=vm_add-gcloud \
    --reservation-affinity=any \
&& \
printf 'agentsRule:\n  packageState: installed\n  version: latest\ninstanceFilter:\n  inclusionLabels:\n  - labels:\n      goog-ops-agent-policy: v2-template-1-7-0\n' > config.yaml \
&& \
gcloud compute instances ops-agents policies create goog-ops-agent-v2-template-1-7-0-us-central1-a \
    --project=hisaab-519416 \
    --zone=us-central1-a \
    --file=config.yaml
```

## 4. Getting the app onto the VM

On the [VM instances page](https://console.cloud.google.com/compute/instances?project=hisaab-519416), wait for the green check next to `hisaab-1`. Click SSH, choose Open in browser window if using the dropdown and authorize the connection. The shell opens in the SSH user's home directory. [Browser SSH](https://cloud.google.com/compute/docs/connect/ssh-in-browser)

We prepared two local archives in `/home/vedant/Projects` before switching to a paste.

1. `hisaab-deploy-e1aca6b.tar.gz` (281 KiB) contained tracked server files, SQL, scripts, the Vite build and systemd units. The local staging directory was `/tmp/hisaab-deploy-b6oNRh`. We verified the production dependencies and service files.
2. `hisaab-install.tar.gz` (45 MiB) included Node 24.24.0, its license, the 17 production packages and an interactive installer. Its SHA-256 was `dee901120c56db366cfb4bc21f63ea7f27287c0812b8c476185322a3d4da46a6`. The [browser upload](https://cloud.google.com/compute/docs/instances/transfer-files) was slow. The proposed extraction command below was superseded by the paste.

```bash
git archive --format=tar --output=/tmp/hisaab-deploy-b6oNRh/source.tar HEAD package.json package-lock.json src/server src/shared src/money db/migrations scripts/backup.sh scripts/restore.sh
tar -xf /tmp/hisaab-deploy-b6oNRh/source.tar -C /tmp/hisaab-deploy-b6oNRh
cp -R dist /tmp/hisaab-deploy-b6oNRh/dist
npm ci --offline --omit=dev --no-audit --no-fund
systemd-analyze verify --man=no --recursive-errors=no deploy/*
systemd-analyze calendar '*-*-* 21:00:00 Asia/Kolkata'
```

The offline install and unit checks ran in the extracted staging copy. For the bundled runtime check we substituted its local path for `/opt/hisaab` in temporary unit copies. The proposed upload command on the VM was `tar -xzf ~/hisaab-install.tar.gz && bash ~/hisaab-install/install.sh`.

The working route was to copy the contents of `/home/vedant/Projects/hisaab-ssh.txt` into browser SSH and press Enter. The paste saved `~/hisaab-setup.sh`, checked its syntax and ran it. The script fetched individual files because the raw GitHub host resolved over IPv6 and the GitHub clone and archive hosts did not. The VM downloaded its own Node runtime and packages.

Before sharing the paste, we tested the download and build locally in `/tmp/hisaab-verify.vJwUpPtL`, stopping before the Debian installation. The source files and built assets matched the checkout byte for byte. The production imports passed after pruning the development packages.

```bash
bash -n install.sh
diff -rq /home/vedant/Projects/expense-tracker/src src
diff -rq /home/vedant/Projects/expense-tracker/dist dist
runtime/bin/node --input-type=module -e "await import('./src/server/app.ts'); await import('./src/server/clientAddress.ts'); await import('./src/server/database/migrate.ts'); console.log('Production imports OK')"
```

## 5. What the installer did

1. Checked Debian 13 and x86-64. Created a private temporary directory under the SSH user's home. Downloaded 234 files from the pinned GitHub revision with eight concurrent transfers and retries. Checked a SHA-256 digest of the ordered per-file checksums against the local checkout, then applied the two server files from the local commit.
2. Wrote three systemd units and the interactive installer. Downloaded [Node.js 24.24.0](https://nodejs.org/en/blog/release/v24.24.0), verified the published SHA-256, extracted it under `runtime/`, ran `npm ci`, built the frontend and removed development dependencies with `npm prune --omit=dev`.
3. Required an interactive SSH terminal and sudo. Installed PostgreSQL, unattended-upgrades, CA certificates and curl. Started PostgreSQL and checked its socket. The script installs the security update package. Its update schedule was not independently checked.
4. Created an unprivileged Linux account `hisaab` with a non-login shell. Copied the release into root-owned `/opt/hisaab` and set a marker `.hisaab-e1aca6b`. The original installer stops for an unrecognized existing directory and skips copying for a recognized one. Replaying it is a bootstrap procedure, not an upgrade.
5. Created the database role `hisaab` with CREATEROLE and a database of the same name owned by that role. Ran [migrations](../src/server/database/migrate.ts) over the local socket. Migration 002 creates `hisaab_app` and grants the owner access to it for row-level security. The process applies outstanding migrations on startup too.
6. If the users table was empty, asked for the first username and a password of at least 10 characters twice. The [user CLI](../src/server/cli/users.ts) hides typed passwords. The account identifier, password, Tailscale authorization link and database contents are excluded from this record.
7. Installed units under `/etc/systemd/system`, reloaded systemd and enabled the app and timer. The app starts automatically, restarts after failures with a five-second delay and listens only on localhost. The unit runs Node directly with `HOST=127.0.0.1`, `PORT=3000` and `TRUSTED_PROXY=127.0.0.1`. It does not set `ALLOW_HTTP` or `DATABASE_URL`. A curl request tested the home page before backup setup.
8. Started the backup service immediately and restored the newest dump into a separate database. Only after that check did the installer configure Tailscale.

## 6. Backup and recovery

`hisaab-backup.timer` runs every day at 21:00 Asia/Kolkata. `Persistent=true` allows a missed run to start when the timer becomes active again. `hisaab-backup.service` runs [scripts/backup.sh](../scripts/backup.sh) as `hisaab`, setting `BACKUP_FOLDER=/var/lib/hisaab/backups`. The service uses a private state directory. The script uses umask 077, writes a PostgreSQL custom-format dump under a temporary name, checks it with `pg_restore --list` and renames it to `hisaab-YYYY-MM-DD-HHMMSS.dump`. It prunes matching files using `find -mtime +30` only after a successful save.

The installer created `hisaab_verify_<timestamp>` from `template0`, restored the dump with `pg_restore --exit-on-error --no-owner` and checked that the restored users table contained at least one row. The cleanup trap targets only the temporary database. The reported Tailscale success appears after this test in the fail-fast script. There was no separate restore log supplied.

The repository also has [scripts/restore.sh](../scripts/restore.sh) for restoring a copy into a new database. It requires permission to create databases. The installer used the explicit restore commands in the appendix. The app role was granted CREATEROLE, while the installer used the PostgreSQL administrator for temporary database creation and removal.

**Still pending** is a separate copy outside the VM. The local dump lives on the VM disk, which is set to auto-delete with the instance. The owner has yet to select a laptop or private cloud storage destination.

## 7. Tailscale and phone access

The installer added the [Tailscale Debian 13 repository](https://pkgs.tailscale.com/stable/#debian-trixie), enabled `tailscaled` and ran `sudo tailscale up --hostname=hisaab`. The owner approved the sign-in link privately and enabled HTTPS. `sudo tailscale serve --bg http://127.0.0.1:3000` configured a persistent private HTTPS proxy. The owner reported this result from the terminal.

```text
Success.
Available within your tailnet:

https://hisaab.taile28ff0.ts.net/
|-- proxy http://127.0.0.1:3000

Serve started and running in the background.
To disable the proxy, run: tailscale serve --https=443 off
https://hisaab.taile28ff0.ts.net (tailnet only)
|-- / proxy http://127.0.0.1:3000
```

The displayed disable command was informational. The app remained available. The first phone browser attempt returned “site can't be reached”. Tailscale had not been installed on the phone. After downloading the app and connecting, the owner confirmed the page opened.

1. Install Tailscale on [Android](https://tailscale.com/docs/install/android) or [iPhone](https://tailscale.com/docs/install/ios). Tap Get Started and allow the VPN configuration.
2. Sign in with the account used to authorize the VM. Turn on the connection and look for `hisaab` in the device list.
3. Open the private URL in a browser and use the Hisaab credentials. The SSH window can be closed.
4. If it fails, long-press the device and select the timer icon on Android or Ping on iOS. Check [MagicDNS](https://tailscale.com/docs/features/magicdns) and the account if the hostname fails. The laptop also lacked a Tailscale package and interface when checked.

Tailscale lets IPv4-only phones reach this VM over its private network. [Serve](https://tailscale.com/docs/features/tailscale-serve) uses the tailnet's `ts.net` names. There is no public application port or paid IPv4 address in the documented setup.

## 8. Domain mapping still pending

The corrected domain is **`vedantsuthar.in`**. The initial spelling `vedantthar.in` returned NXDOMAIN. The corrected zone returned `atlas.dns-parking.com` and `hyperion.dns-parking.com`. The `hisaab` subdomain returned NXDOMAIN for A, AAAA and CNAME. A direct query to the authoritative server confirmed the missing AAAA record.

```bash
dig +time=4 +tries=1 +noall +answer +comments vedantsuthar.in NS hisaab.vedantsuthar.in A hisaab.vedantsuthar.in AAAA hisaab.vedantsuthar.in CNAME
dig +time=4 +tries=1 +noall +answer +comments @atlas.dns-parking.com hisaab.vedantsuthar.in AAAA
```

The owner wants `https://hisaab.vedantsuthar.in`. No DNS edit, certificate for that host or public firewall change was confirmed. Choose the access model before changing DNS.

- **Private access** requires a private DNS mapping and an HTTPS certificate for the custom name. A CNAME pointing to the current Tailscale URL alone would leave a certificate name mismatch. The current private URL works.
- **Direct public IPv6** would require a stable external IPv6 address on the VM, a [Hostinger AAAA record](https://www.hostinger.com/support/8899705-how-to-manage-aaaa-records-at-hostinger/) with name `hisaab`, the VM's individual address and TTL 300, then an HTTPS proxy such as [Caddy](https://caddyserver.com/docs/automatic-https) with the necessary IPv6 firewall rules. This would expose the sign-in page and require IPv6 on the client. The current address is ephemeral.
- **Public access from IPv4 and IPv6** was discussed using [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/). This needs a compatible DNS setup, IPv6 connectivity for the connector and a decision about access controls. No tunnel was created.

## 9. Operating checks

The following are commands for later inspection from browser SSH. They were not part of the observed deployment output.

```bash
sudo systemctl status hisaab postgresql tailscaled --no-pager
sudo systemctl list-timers hisaab-backup.timer --all
sudo journalctl -u hisaab -u hisaab-backup.service -n 50 --no-pager
sudo ls -lh /var/lib/hisaab/backups
sudo tailscale status
sudo tailscale serve status
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
sudo ss -lntp
```

The phone access check and first restore succeeded. A real expense after reboot, the next scheduled dump, the live cookie flags, the external port checks and actual billing were not separately verified.

## Exact SSH paste

This is the complete text of the local `hisaab-ssh.txt` used for the successful path. It includes the original file manifest, the embedded server source, all three unit files, the installer and the launch command. It assumes a fresh Debian 13 VM, interactive SSH and sudo. Keep credentials and authorization URLs out of the paste.

```bash
cat > ~/hisaab-setup.sh <<'END_HISAAB_SCRIPT'
#!/bin/bash
set -euo pipefail
umask 022
source /etc/os-release
if [[ $ID != debian || $VERSION_ID != 13 || $(uname -m) != x86_64 ]]; then
  echo "This setup expects a Debian 13 x86-64 VM." >&2
  exit 1
fi
stage=$(mktemp -d ~/hisaab-setup.XXXXXXXX)
cd "$stage"
echo "Downloading Hisaab source from GitHub"
cat > files.txt <<'HISAAB_FILES'
db/migrations/001_tables.sql
db/migrations/002_guards.sql
db/migrations/003_default_lists.sql
package-lock.json
package.json
scripts/backup.sh
scripts/restore.sh
src/money/debts.ts
src/money/index.ts
src/money/overpayments.ts
src/money/report.ts
src/money/split.ts
src/money/types.ts
src/money/validation/bills.ts
src/money/validation/index.ts
src/money/validation/movements.ts
src/money/validation/problems.ts
src/money/validation/refunds.ts
src/money/validation/settlements.ts
src/server/app.ts
src/server/auth/passwords.ts
src/server/auth/rateLimiter.ts
src/server/auth/routes.ts
src/server/auth/sessions.ts
src/server/auth/users.ts
src/server/cli/migrate.ts
src/server/cli/readHiddenLines.ts
src/server/cli/users.ts
src/server/database/connection.ts
src/server/database/migrate.ts
src/server/entries/checkCategories.ts
src/server/entries/checkChoices.ts
src/server/entries/checkItems.ts
src/server/entries/checkSplit.ts
src/server/entries/expenseDetails.ts
src/server/entries/expenses.ts
src/server/entries/moneyIn.ts
src/server/entries/overpaid.ts
src/server/entries/protectPayments.ts
src/server/entries/queries.ts
src/server/entries/routes.ts
src/server/entries/savings.ts
src/server/entries/schema.ts
src/server/entries/service.ts
src/server/entries/similar.ts
src/server/entries/tags.ts
src/server/entries/transfers.ts
src/server/entries/treats.ts
src/server/errors.ts
src/server/lists/moveEntries.ts
src/server/lists/routes.ts
src/server/lists/service.ts
src/server/loans/queries.ts
src/server/loans/routes.ts
src/server/loans/service.ts
src/server/localTime.ts
src/server/main.ts
src/server/overview/history.ts
src/server/overview/home.ts
src/server/overview/insights.ts
src/server/overview/ledger.ts
src/server/overview/lists.ts
src/server/overview/routes.ts
src/server/overview/usuals.ts
src/server/people/balances.ts
src/server/people/routes.ts
src/server/people/service.ts
src/server/refunds/queries.ts
src/server/refunds/routes.ts
src/server/refunds/service.ts
src/server/requestValues.ts
src/server/settlements/queries.ts
src/server/settlements/routes.ts
src/server/settlements/schema.ts
src/server/settlements/service.ts
src/shared/api.ts
src/shared/categories.ts
src/shared/dates.ts
src/shared/items.ts
src/shared/months.ts
src/shared/split.ts
src/web/App.tsx
src/web/api/client.ts
src/web/auth/SignInPage.tsx
src/web/auth/useSession.ts
src/web/components/ChoiceChips.tsx
src/web/components/FormSection.tsx
src/web/components/Icon.tsx
src/web/components/MonthSwitcher.tsx
src/web/components/MoreDetails.tsx
src/web/components/NameButton.tsx
src/web/components/NameChips.tsx
src/web/components/PageHeader.tsx
src/web/components/QueryStatus.tsx
src/web/components/RupeeCell.tsx
src/web/components/SentenceSelect.tsx
src/web/components/SentenceText.tsx
src/web/components/Sheet.tsx
src/web/components/useMonthInAddress.ts
src/web/entries/AccountPicker.tsx
src/web/entries/AmountField.tsx
src/web/entries/CategoryTiles.tsx
src/web/entries/DateTimeField.tsx
src/web/entries/DeleteEntry.tsx
src/web/entries/EditEntryPage.tsx
src/web/entries/EntryForm.tsx
src/web/entries/EntryFormLayout.tsx
src/web/entries/EntryPageLayout.tsx
src/web/entries/EntryRow.tsx
src/web/entries/ExpenseDetails.tsx
src/web/entries/ExpenseForm.tsx
src/web/entries/ItemList.tsx
src/web/entries/MoneyInForm.tsx
src/web/entries/NewEntryPage.tsx
src/web/entries/NotesField.tsx
src/web/entries/OtherCategories.tsx
src/web/entries/PayModeChips.tsx
src/web/entries/PlacePicker.tsx
src/web/entries/RepeatEntryPage.tsx
src/web/entries/SavedEntryPage.tsx
src/web/entries/SavingsForm.tsx
src/web/entries/SavingsSummary.tsx
src/web/entries/SimilarEntrySheet.tsx
src/web/entries/SplitSummary.tsx
src/web/entries/SplitTable.tsx
src/web/entries/SubcategoryPicker.tsx
src/web/entries/SubcategorySelect.tsx
src/web/entries/TransferForm.tsx
src/web/entries/TreatForm.tsx
src/web/entries/UsualExpenses.tsx
src/web/entries/describeEntry.ts
src/web/entries/draft.ts
src/web/entries/entryIcon.ts
src/web/entries/newDrafts.ts
src/web/entries/splitDraft.ts
src/web/entries/switchDraft.ts
src/web/entries/useEntry.ts
src/web/entries/useEntryForm.ts
src/web/format.ts
src/web/history/AccountBook.tsx
src/web/history/HistoryPage.tsx
src/web/history/LedgerRow.tsx
src/web/history/NameFilter.tsx
src/web/history/describeItem.ts
src/web/history/useHistory.ts
src/web/home/DayPage.tsx
src/web/home/HomePage.tsx
src/web/home/MonthCalendar.tsx
src/web/home/MonthTotals.tsx
src/web/home/SpendingTrend.tsx
src/web/home/calendar.ts
src/web/home/useHome.ts
src/web/index.html
src/web/insights/DateBlank.tsx
src/web/insights/GroupTable.tsx
src/web/insights/Habits.tsx
src/web/insights/InsightEntriesPage.tsx
src/web/insights/InsightsPage.tsx
src/web/insights/OtherMoney.tsx
src/web/insights/PeriodPicker.tsx
src/web/insights/PeriodTotal.tsx
src/web/insights/SpendingChart.tsx
src/web/insights/WhenTable.tsx
src/web/insights/entriesAddress.ts
src/web/insights/formatPeriod.ts
src/web/insights/groups.ts
src/web/insights/periods.ts
src/web/insights/useInsights.ts
src/web/insights/usePeriodInAddress.ts
src/web/layout/AddSheet.tsx
src/web/layout/AppLayout.tsx
src/web/layout/NavigationBar.tsx
src/web/layout/useGoBack.ts
src/web/lists/useLists.ts
src/web/loans/LoanPicker.tsx
src/web/loans/LoanSheet.tsx
src/web/loans/LoansPage.tsx
src/web/loans/NumberField.tsx
src/web/loans/newLoan.ts
src/web/localTime.ts
src/web/main.tsx
src/web/newId.ts
src/web/people/AllocationTable.tsx
src/web/people/CloseDebts.tsx
src/web/people/ForgiveSheet.tsx
src/web/people/NamePerson.tsx
src/web/people/OpenItems.tsx
src/web/people/OverpaidSheet.tsx
src/web/people/OwedCell.tsx
src/web/people/PaymentForm.tsx
src/web/people/PaymentPage.tsx
src/web/people/PeoplePage.tsx
src/web/people/PeoplePicker.tsx
src/web/people/PersonActions.tsx
src/web/people/PersonPage.tsx
src/web/people/SetOffSheet.tsx
src/web/people/Settled.tsx
src/web/people/UseCreditSheet.tsx
src/web/people/allocate.ts
src/web/people/itemTitle.ts
src/web/people/personName.ts
src/web/people/usePeople.ts
src/web/people/useSettle.ts
src/web/refunds/RefundForm.tsx
src/web/refunds/RefundList.tsx
src/web/refunds/RefundPage.tsx
src/web/refunds/ShareReductions.tsx
src/web/refunds/remainingShares.ts
src/web/refunds/useRefunds.ts
src/web/settings/AccountsPage.tsx
src/web/settings/CategoriesPage.tsx
src/web/settings/CategoryPage.tsx
src/web/settings/IconPicker.tsx
src/web/settings/ListItemSheet.tsx
src/web/settings/ListTable.tsx
src/web/settings/MoveEntries.tsx
src/web/settings/SettingsPage.tsx
src/web/settings/WithLists.tsx
src/web/settings/categoryKinds.ts
src/web/settings/useChangeList.ts
src/web/styles/base.css
src/web/styles/entryForm.css
src/web/styles/forms.css
src/web/styles/history.css
src/web/styles/insights.css
src/web/styles/layout.css
src/web/styles/overview.css
src/web/styles/people.css
src/web/styles/settings.css
src/web/styles/split.css
src/web/styles/theme.css
src/web/theme/useTheme.ts
tsconfig.json
vite.config.ts
HISAAB_FILES
base=https://raw.githubusercontent.com/Vedant43/expense-tracker/e5e77700977db43ab92ba67ffac9a2f9cded0c3d
while read -r path; do
  printf 'url = "%s/%s"\noutput = "%s"\n' "$base" "$path" "$path"
done < files.txt > downloads.conf
curl --fail --silent --show-error --retry 3 --parallel --parallel-max 8 --create-dirs --config downloads.conf
actual=$(xargs -d '\n' sha256sum < files.txt | sha256sum | cut -d' ' -f1)
if [[ $actual != 4eab4511b2c1b075c01e0dfaacdd845c91bfbe297593e6c42409e5cfac7c2086 ]]; then
  echo "The downloaded files differ from the checked-out repository." >&2
  exit 1
fi
chmod +x scripts/backup.sh scripts/restore.sh
echo "Applying the sign-in fix"
cat > src/server/main.ts <<'HISAAB_FILE'
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app.ts';
import { getClientAddress } from './clientAddress.ts';
import { connectToDatabase } from './database/connection.ts';
import { migrate } from './database/migrate.ts';

const port = Number(process.env.PORT ?? 3000);
const hostname = process.env.HOST ?? '127.0.0.1';

/** Created by `npm run build`. */
const WEB_FOLDER = fileURLToPath(new URL('../../dist/', import.meta.url));

const database = connectToDatabase();
await migrate(database);

const app = createApp({
  database,
  getClientAddress: (c) => getClientAddress(c, process.env.TRUSTED_PROXY),
});

// Any address that is not a file opens the app, which decides what to show.
app.use(serveStatic({ root: WEB_FOLDER }));
app.get('*', async (c) => c.html(await readFile(`${WEB_FOLDER}index.html`, 'utf8')));

const server = serve({ fetch: app.fetch, port, hostname }, () => {
  console.log(`Hisaab is running at http://${hostname}:${port}`);
});

function shutDown() {
  server.close(() => {
    void database.close().then(() => process.exit(0));
  });
}
process.once('SIGINT', shutDown);
process.once('SIGTERM', shutDown);
HISAAB_FILE
cat > src/server/clientAddress.ts <<'HISAAB_FILE'
import { isIP } from 'node:net';
import { getConnInfo } from '@hono/node-server/conninfo';
import type { Context } from 'hono';

export function getClientAddress(c: Context, trustedProxy?: string): string {
  const peer = getConnInfo(c).remote.address ?? '';
  if (!trustedProxy || peer !== trustedProxy) return peer;

  // A single proxy appends the address it saw after any values supplied by the visitor.
  const forwarded = c.req.header('X-Forwarded-For')?.split(',').at(-1)?.trim();
  return forwarded && isIP(forwarded) ? forwarded : peer;
}
HISAAB_FILE
mkdir -p deploy
cat > deploy/hisaab.service <<'HISAAB_FILE'
[Unit]
Description=Hisaab expense tracker
After=postgresql.service
Requires=postgresql.service

[Service]
User=hisaab
WorkingDirectory=/opt/hisaab
Environment=HOST=127.0.0.1 PORT=3000 TRUSTED_PROXY=127.0.0.1
ExecStart=/opt/hisaab/runtime/bin/node src/server/main.ts
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true

[Install]
WantedBy=multi-user.target
HISAAB_FILE
cat > deploy/hisaab-backup.service <<'HISAAB_FILE'
[Unit]
Description=Back up the Hisaab database
After=postgresql.service
Requires=postgresql.service

[Service]
Type=oneshot
User=hisaab
WorkingDirectory=/opt/hisaab
StateDirectory=hisaab
StateDirectoryMode=0700
Environment=BACKUP_FOLDER=/var/lib/hisaab/backups
ExecStart=/bin/bash scripts/backup.sh
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
HISAAB_FILE
cat > deploy/hisaab-backup.timer <<'HISAAB_FILE'
[Unit]
Description=Daily Hisaab database backup

[Timer]
OnCalendar=*-*-* 21:00:00 Asia/Kolkata
Persistent=true

[Install]
WantedBy=timers.target
HISAAB_FILE
cat > install.sh <<'HISAAB_FILE'
#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
source /etc/os-release
if [[ $ID != debian || $VERSION_ID != 13 || $(uname -m) != x86_64 ]]; then
  echo "This installer requires Debian 13 on x86-64." >&2
  exit 1
fi
if [[ ! -t 0 ]]; then
  echo "Open an interactive SSH session before running the installer." >&2
  exit 1
fi
sudo -v
app=/opt/hisaab
if [[ -e $app && ! -f $app/.hisaab-e1aca6b ]]; then
  echo "An existing installation was found at $app. Stopping to protect it." >&2
  exit 1
fi

echo "Installing PostgreSQL and security updates"
sudo apt-get update
sudo apt-get install -y postgresql unattended-upgrades ca-certificates curl
sudo systemctl enable --now postgresql
sudo pg_isready -q -h /var/run/postgresql
if ! getent passwd hisaab >/dev/null; then
  sudo useradd --system --user-group --home-dir /var/lib/hisaab --shell /usr/sbin/nologin hisaab
fi
if [[ ! -d $app ]]; then
  sudo install -d -m 0755 "$app"
  sudo cp -R db deploy dist node_modules package.json package-lock.json runtime scripts src "$app/"
  sudo chown -R root:root "$app"
  sudo chmod -R a+rX,go-w "$app"
  sudo touch "$app/.hisaab-e1aca6b"
fi
cd "$app"
if [[ $(sudo -u postgres psql -Atqc "SELECT count(*) FROM pg_roles WHERE rolname='hisaab'") == 0 ]]; then
  sudo -u postgres createuser --createrole hisaab
fi
if [[ $(sudo -u postgres psql -Atqc "SELECT count(*) FROM pg_database WHERE datname='hisaab'") == 0 ]]; then
  sudo -u postgres createdb --owner=hisaab hisaab
fi
sudo -u hisaab runtime/bin/node src/server/cli/migrate.ts
if [[ $(sudo -u hisaab psql -d hisaab -Atqc 'SELECT count(*) FROM users') == 0 ]]; then
  read -r -p "Choose your Hisaab username: " username
  sudo -u hisaab runtime/bin/node src/server/cli/users.ts add "$username"
fi
sudo install -m 0644 deploy/hisaab.service deploy/hisaab-backup.service deploy/hisaab-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now hisaab.service hisaab-backup.timer
curl --fail --silent --show-error --retry 10 --retry-connrefused --retry-delay 1 http://127.0.0.1:3000/ >/dev/null

echo "Testing the first backup in a separate database"
sudo systemctl start hisaab-backup.service
backup=$(sudo find /var/lib/hisaab/backups -name 'hisaab-*.dump' -type f | sort | tail -n 1)
test -n "$backup"
testdb="hisaab_verify_$(date +%s)"
sudo -u postgres createdb --template=template0 --owner=hisaab "$testdb"
trap 'sudo -u postgres dropdb "$testdb"' EXIT
sudo -u hisaab pg_restore --exit-on-error --no-owner --dbname="$testdb" "$backup"
sudo -u hisaab psql -d "$testdb" -Atqc "SELECT count(*) FROM users" | grep -Eq '^[1-9][0-9]*$'
echo "Backup restored successfully. Daily backups are scheduled for 21:00 IST."
sudo -u postgres dropdb "$testdb"
trap - EXIT

if ! command -v tailscale >/dev/null; then
  echo "Installing Tailscale from its Debian 13 repository"
  curl -fsSL https://pkgs.tailscale.com/stable/debian/trixie.noarmor.gpg | sudo tee /usr/share/keyrings/tailscale-archive-keyring.gpg >/dev/null
  curl -fsSL https://pkgs.tailscale.com/stable/debian/trixie.tailscale-keyring.list | sudo tee /etc/apt/sources.list.d/tailscale.list >/dev/null
  sudo apt-get update
  sudo apt-get install -y tailscale
fi
sudo systemctl enable --now tailscaled
echo "Open the Tailscale sign-in link if prompted. Use the same account on your phone."
sudo tailscale up --hostname=hisaab
echo "Approve HTTPS if prompted, then open the private URL on your phone."
sudo tailscale serve --bg http://127.0.0.1:3000
sudo tailscale serve status
HISAAB_FILE

echo "Downloading Node.js 24.24.0"
node_archive=node-v24.24.0-linux-x64.tar.xz
curl --fail --silent --show-error --retry 3 "https://nodejs.org/dist/v24.24.0/$node_archive" -o "$node_archive"
echo "e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17  $node_archive" | sha256sum -c -
mkdir runtime
tar -xJf "$node_archive" -C runtime --strip-components=1
export PATH="$stage/runtime/bin:$PATH"
echo "Installing packages and building Hisaab"
npm ci --no-audit --no-fund
npm run build
npm prune --omit=dev --no-audit --no-fund
bash install.sh
END_HISAAB_SCRIPT
bash -n ~/hisaab-setup.sh && bash ~/hisaab-setup.sh
```
