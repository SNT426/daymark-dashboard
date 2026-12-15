# Daymark

A single-user dashboard for a birthday countdown, net worth in INR, savings goals, monthly expenses, habits and a daily journal. The dashboard and its update pages require a browser session. Next.js exports every route to ordinary files in `out/`. Authentication, editing, charting, and the optional Three.js scene run in the browser. [Next.js static export guide](https://nextjs.org/docs/app/guides/static-exports)

## Run locally

Use Node.js 24 and npm.

```bash
npm ci
cp .env.example .env.local
# Fill in .env.local using one of the modes below.
npm run dev
```

Open `http://localhost:3000/`. Leave `NEXT_PUBLIC_BASE_PATH` empty for this URL. Restart the dev server after changing environment variables. For a production check, run `npm test` and `npm run build`. Serve `out/` with any static host, for example `python3 -m http.server 8080 --directory out` for a root build.

## Homepage and spending

Open `/` to sign in. Each dashboard route renders an empty body until the browser verifies a session. Signed-out visits redirect to `/login/`. The homepage shows the birthday countdown first, followed by goals, today's journal summary, the habit checklist and this month's spending.

| Update page | What you can change |
| --- | --- |
| `/countdown/` | Target birthday, age, sleep and wake times. Local mode also provides JSON export and import here. |
| `/net-worth/` | Gold holdings and price, cash balances, other assets and liabilities. |
| `/goals/` | Savings targets, vehicle money already set aside and acquisition status. |
| `/journal/` | Write a reflection, rate the day, track one-off tasks and review completed habits. |
| `/habits/` | Daily checkmarks, task names, time estimates and order. |
| `/expenses/` | Add, edit or delete dated expenses and browse monthly totals. |

The main goal tracks net worth, including liquid savings and the value of 22K gold. Its card shows the gold weight, dated rate and value, alongside liquid savings and the liquid-only gap to the same target. Each vehicle card tracks money set aside and whether the vehicle has been acquired. The remaining amounts stop at zero.

Rate today from the homepage or open the journal to choose a past date. Select a rating again to clear it. The seven-day chart averages only rated days. Select a bar to review or edit that date. Tasks stay on the day you add them and have no effect on habit streaks. Journal entries are included in plaintext JSON backups.

Checking a habit records one completion for that task on the device's local date. The tracker shows today's percentage, completions per habit and an all-time total. Unticking reverses today's check. A new day starts with empty checkboxes. Earlier dates retain their original task counts, including completed tasks later removed from the list.

Expenses are grouped by the entered date. New expenses reduce liquid savings and net worth immediately, across all months. Editing or deleting an expense adjusts the deduction. Older expenses have deductions off to avoid double counting. Enable **Deduct from liquid savings** when editing any older expense you want included. Enter asset balances before these deductions.

## Private starting data

The supplied workspace includes **private/seed.json** with your requested settings, starting balances, goals and tasks. Keep a copy outside the checkout. Git ignores the entire private folder, environment files and Daymark JSON backups. A fresh public clone needs your separate seed file. Only the owner should have it. Never move it to `public/`, build variables, Actions logs, or a commit.

The dashboard checks the latest dated Indian 22K benchmark when opened or refocused on a new day. The browser requests only the public price feed. Holdings and balances stay in the dashboard. **Net worth** shows the quote date, keeps the last available rate on holidays or offline, and offers a manual rate under **Edit assets**. The starting quote comes from the [IBJA daily report](https://ibjarates.com/UploadedFiles/30DaysPdf/Pdf_9465_20261204125003442_Daily%20Opening%20and%20Closing%20Market%20Rate.pdf). Subsequent quotes use the [India gold dataset](https://snapdata.dev/docs/datasets/gold/).

Dates and daily boundaries use the device's local time zone. The countdown ends at midnight at the start of the birthday. Its two live clocks show hours, minutes and seconds of awake time.

## Supabase setup (default)

1. Create a free Supabase project. Under **Authentication → Sign In / Providers**, enable email/password and turn off **Allow new users to sign up**. Leave anonymous sign-ins and other providers disabled.
2. Under **Authentication → Users → Add user → Create new user**, enter your email and a strong password. Confirm the email during creation. Copy the user's UUID.
3. In the SQL Editor run `supabase/schema.sql`. It creates a singleton owner record table and a versioned dashboard table with RLS. In a separate SQL Editor query bind the dashboard to the manually created account. Replace the placeholder with its UUID.

   ```sql
   insert into public.dashboard_owner (user_id)
   values ('YOUR-USER-UUID'::uuid);
   ```

4. For automatic initialization at first login, open the **dashboard_owner** row in Supabase Table Editor and paste the contents of your private seed file into its **seed** JSONB column. Alternatively leave it null and select the seed file on the first authenticated visit. Once initialization succeeds you may clear that optional seed column. The separate dashboard record contains your current data.
5. Under **Project Settings → API Keys** copy the legacy **anon / public** key. Obtain the project URL from **Connect**. Set `NEXT_PUBLIC_STORAGE_MODE=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in your environment. Enable the project's Data API with the public schema exposed.
6. Open the app and sign in. On another device use the same account. Opening or refocusing the dashboard loads the latest state. Concurrent stale writes are rejected. Reload before retrying the edit.

The static HTML, JavaScript, URL and anon key are public. The client redirect controls navigation. Supabase Auth issues the access token and **RLS enforces ownership in the database**. The state row also references the single provisioned owner. Browser roles cannot change that owner. Never put a service-role key, secret API key, database password or personal login password into a NEXT_PUBLIC variable. [Supabase RLS documentation](https://supabase.com/docs/guides/database/postgres/row-level-security)

The browser uses Supabase's password grant and Data API over HTTPS. A session lasts until the tab closes, you log out, or the access token expires. Sign in again at expiry. Failed login attempts apply an increasing browser-side cooldown of up to 64 seconds.

## Local mode

1. Set `NEXT_PUBLIC_STORAGE_MODE=local`. Leave the Supabase variables empty.
2. Generate the SHA-256 passcode hash in Bash. The prompt hides the passcode and keeps it out of command history.

   ```bash
   read -rsp 'Dashboard passcode: ' dashboard_passcode
   echo
   printf '%s' "$dashboard_passcode" | node scripts/hash.mjs
   unset dashboard_passcode
   ```

3. Set `NEXT_PUBLIC_PASSCODE_HASH` to the printed hex digest. In this workspace, the first correct login opens the prepared dashboard automatically. A setup built without a sealed seed accepts a private JSON file or a previous backup.
4. Under **Edit countdown → Local backup**, use **Export JSON** for a plaintext backup. **Import JSON** validates the file and asks for confirmation before replacing the current records. Keep backups private. Clearing browser storage removes the local copy.

Local mode is a **convenience lock only**. Anyone with access to that browser can read localStorage, bypass the screen or guess against the public hash. HTTPS or localhost is required for Web Crypto and Web Locks. Local data stays on that browser. Switching modes selects a separate store.

### Local ID and password

This workspace uses an ID and password in local mode. The ignored `.env.local` holds their combined SHA-256 hash. To set a new pair, run the following in Bash and put the digest in `NEXT_PUBLIC_LOGIN_HASH`. This form takes precedence over passcode-only mode.

```bash
read -rp 'Login ID: ' dashboard_id
read -rsp 'Password: ' dashboard_password
echo
printf '%s\n%s' "$dashboard_id" "$dashboard_password" | node scripts/hash.mjs
unset dashboard_id dashboard_password
```

For Supabase mode, configure the project and manually provision an email/password user as above. Local login credentials and records are browser-local.

### Automatic first login

The supplied local setup has a password-encrypted copy of the starting data in `private/seed.sealed`. Next.js includes that ciphertext in a local-mode build. The browser decrypts it with the entered login and saves the initial record under a write lock. Later logins load the existing record. The public verifier cannot decrypt the seed. Anyone with the static bundle can attempt offline password guesses.

After changing the starting data or credentials, regenerate the sealed seed and restart the dev server or rebuild. For an ID and password, run these commands from the project directory with the matching hash already in `.env.local`.

```bash
read -rp 'Login ID: ' dashboard_id
read -rsp 'Password: ' dashboard_password
echo
printf '%s\n%s' "$dashboard_id" "$dashboard_password" | node --env-file=.env.local scripts/prepare-seed.mjs
unset dashboard_id dashboard_password
```

For passcode-only login, supply just the passcode on stdin. Keep the raw seed and login private. To enable automatic first login in the Pages workflow, configure the repository Actions secret `DAYMARK_SEALED_SEED` with the contents of the sealed file.

## GitHub Pages deployment

1. Create an empty **public** GitHub repository. GitHub Free supports Pages on public repositories. [GitHub Pages documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
2. In the repository open **Settings → Pages → Build and deployment**. Set **Source** to **GitHub Actions**.
3. Open **Settings → Secrets and variables → Actions → Variables → New repository variable**. Add the public configuration for your chosen mode.

   | Repository variable | Value |
   | --- | --- |
   | NEXT_PUBLIC_STORAGE_MODE | supabase (default) or local |
   | NEXT_PUBLIC_SUPABASE_URL | Project HTTPS URL for Supabase mode |
   | NEXT_PUBLIC_SUPABASE_ANON_KEY | Supabase anon/public key for Supabase mode |
   | NEXT_PUBLIC_LOGIN_HASH | Combined digest for ID and password in local mode |
   | NEXT_PUBLIC_PASSCODE_HASH | SHA-256 hex digest for local mode |
   | NEXT_PUBLIC_BASE_PATH | Optional override, such as /my-dashboard with no trailing slash. The workflow otherwise uses the base path reported by Pages. |

4. From this folder push the project. Replace OWNER and REPO with your GitHub names. Review the staged list before committing. The private folder, credentials and backups must stay out of Git.

   ```bash
   git init -b main
   git add .
   git diff --cached --name-only
   git commit -m "Add static personal dashboard"
   git remote add origin https://github.com/OWNER/REPO.git
   git push -u origin main
   ```

5. Each push to main runs tests, builds the static export, uploads only `out/` and deploys it. The **deploy** job shows the final URL, normally **https://OWNER.github.io/REPO/**. For a repository named OWNER.github.io the URL is **https://OWNER.github.io/**. After changing variables rerun the workflow using **Actions → Deploy dashboard to Pages → Run workflow** to embed the new values.

## Project layout

| Path | Contents |
| --- | --- |
| app/ | Dashboard, login, shared layout and Tailwind styles |
| components/ | Overview, wealth, goals, journal, expenses, routine, editor forms and lazy-loaded coin |
| lib/auth.ts | Browser session, password grant, Web Crypto and asset path helper |
| lib/storage.ts | Shared getDashboard / saveDashboard interface and backup validation |
| lib/model.ts | Data schema, sleep calculations, net worth and streaks |
| public/images/ | Original engraved compass face used for the signed-in countdown and its reduced-motion fallback |
| private/ | Ignored personal starting file, supplied separately from public source |
| scripts/ | Passcode hash utility and self-checks |
| supabase/schema.sql | Owner provisioning tables, grants and RLS |
| .github/workflows/deploy.yml | GitHub Pages build and deployment |

Net worth snapshots keep the latest total for each local date on which the dashboard is opened or finances change. Asset entries affect current balances immediately. Their dates describe the entries. Earlier daily snapshots keep their recorded values. Liabilities reduce overall net worth.

Routine logs retain their checked task IDs and the task count for that date, so editing today's list preserves prior completion percentages. The current streak includes yesterday's consecutive full days while today is in progress. Reduced-motion preferences and unavailable WebGL use the static dial.
