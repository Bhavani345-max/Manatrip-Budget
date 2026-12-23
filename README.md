# ManaTrip Budget · Day 1

Use PowerShell with Docker Desktop (Linux containers), Python 3.12 and Node.js 24. Only PostgreSQL runs in Docker. Ports 5434, 8000 and 3000 were busy, so this project uses 5435, 8001 and 3001.

## Quick start on Windows

Open PowerShell and run

```powershell
Set-Location "$HOME\Documents\Manatrip Budget"
.\start.ps1
```

Open [ManaTrip](http://127.0.0.1:3001). Use `.\stop.ps1` in the same folder when finished.
The scripts manage background servers and keep PostgreSQL data between runs. Check
`.local` for logs. Choose the scripts or the manual instructions below for a session.
Restart the scripts after changing Python files, or use the manual workflow for automatic reloads.

## Shared sign-in

Sign in at `/login`. This is one shared account. Its email is a sign-in identifier,
not an email integration. Sessions expire after seven days or when you sign out.
Your browser keeps trip keys and last-viewed summaries after sign-out. Use a
trusted device. Anyone signing in on that browser can reopen those trips.

To set up a new database after migrations or change the password, run this from
the repository root. It signs out existing sessions on the selected database.

```powershell
.\backend\.venv\Scripts\python.exe .\backend\setup_account.py
```

Without `DATABASE_URL` this updates local Docker only. Use a separate terminal
with the hosted connection for production. Never save the password in Git.
FastAPI accepts a session token in `X-Mana-Session` from `POST /auth/login`.
The website keeps this token in an HttpOnly cookie.

## Group trips

Number of members is the planned headcount including yourself. It does not
limit how many profiles you can add. Older trips may have no planned count.

New trips use a random trip key. Save the URL and **Trip key** in a password
manager before clearing browser data. Use both on another device. Anyone with
both can read profiles and add members or expenses. There is no account recovery
or key revocation. The browser keeps a trip-specific HttpOnly cookie for up to a
year and a local summary without member profiles. Avoid shared browsers.

Older trips require sign-in but have no trip key. Choose **Create private copy** before adding
members. Only the member name is required. Get consent before entering details.
The Aadhaar field accepts only the last four digits. Member profiles are encrypted
using the trip key. Trip names, expenses and dates are stored as ordinary fields.
Use sample data on the portfolio site. Never put personal IDs in free-text fields.

Enter **Money given** for contributions to the group fund. Enter **Money spent**
for purchases. Add either or both when creating a member or tap a member and
choose **Save entry**. Each save adds to their history. Spending automatically
appears in Expenses, so enter each purchase once. Only expenses reduce the budget.

Choose **Paid by** and an expense date for purchases. Tap a member to see their
payments. Members paid plus unassigned equals total spent. Old records without
an expense date are labelled unknown. FastAPI clients must retain the
`X-Trip-Key` response header on creation and send it on subsequent requests.

## Terminal 1 — PostgreSQL and FastAPI

Start Docker Desktop first. The setup below generates a local password only if `database/.env` is missing. Keep that file private and reuse it with the same volume.

```powershell
Set-Location "$HOME\Documents\Manatrip Budget\database"
if (!(Test-Path .env)) {
    (Get-Content .env.example) -replace 'replace_with_local_password', ([guid]::NewGuid().ToString('N')) | Set-Content -Encoding ascii .env
}
docker compose up -d --wait

Set-Location "..\backend"
if (!(Test-Path ".\.venv\Scripts\python.exe")) {
    py -3.12 -m venv .venv
}
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8001 --reload
```

Check [database health](http://127.0.0.1:8001/health) or try the endpoints in [FastAPI docs](http://127.0.0.1:8001/docs). The API accepts integer paise. For example, ₹300 is 30000 paise.

## Terminal 2 — Next.js

```powershell
Set-Location "$HOME\Documents\Manatrip Budget\frontend"
npm.cmd ci
npm.cmd run dev
```

Open [ManaTrip Budget](http://127.0.0.1:3001). Bookmark the trip URL after saving. Each refresh loads the trip and its expenses from PostgreSQL.

## Checks and shutdown

With both servers running and Chrome installed, run these in a third terminal.
Tests create sample trips. Install the WebKit test browser once.

```powershell
Set-Location "$HOME\Documents\Manatrip Budget\frontend"
npx.cmd playwright install webkit
npm.cmd run check
$env:TEST_EMAIL = Read-Host 'Test account email'
$secret = Read-Host 'Test password' -AsSecureString
try {
    $env:TEST_PASSWORD = [System.Net.NetworkCredential]::new('', $secret).Password
    npm.cmd test
} finally {
    Remove-Item Env:TEST_PASSWORD -ErrorAction SilentlyContinue
    $secret.Dispose()
}
npm.cmd run build
```

Use Ctrl+C in each server terminal. To stop PostgreSQL while keeping the named volume, run

```powershell
Set-Location "$HOME\Documents\Manatrip Budget\database"
docker compose stop
```

The database is `manatrip_budget` at `127.0.0.1:5435`. The volume `manatrip-budget_data` holds the records. Removing that volume deletes them.

## Vercel Services

Import the repository root (`./`) with the Services preset after `vercel.json` is on GitHub.
Next.js serves the public sign-in page. Its server route forwards health, login, logout and the trip
operations under `/api/trips` to FastAPI. Vercel supplies `BACKEND_URL` at runtime.
Leave it unset in project settings. FastAPI docs remain local or internal.
Only legacy public trips are returned by the local shared trip list.

Set the server-side `DATABASE_URL` in Vercel to the hosted PostgreSQL connection
string with TLS enabled. Use a pooled endpoint for the app when available. Keep
credentials out of Git. Before first use, apply migrations from the backend folder
in a separate PowerShell terminal with the hosted database's direct connection string.

```powershell
Set-Location "$HOME\Documents\Manatrip Budget\backend"
$secret = Read-Host "Direct database URL" -AsSecureString
try {
    if (!$secret.Length) { throw "A database URL is required" }
    $env:DATABASE_URL = [System.Net.NetworkCredential]::new("", $secret).Password
    .\.venv\Scripts\alembic.exe upgrade head
} finally {
    Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
    $secret.Dispose()
}
```

Check `/api/health` on the deployed domain. The hosted database starts empty.
The local Docker records are separate.
