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

My trips shows the Docker database's trips in local development. The production
build remembers a summary of each trip opened in this browser. Opening a trip
fetches its latest details from the database. Bookmark the trip URL for use on a
different browser. Use only sample data until authentication is available.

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

With both servers running and Chrome installed, run these in a third terminal. The tests create two local sample trips each run.

```powershell
Set-Location "$HOME\Documents\Manatrip Budget\frontend"
npm.cmd run check
npm.cmd test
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
Next.js serves the public site. Its server route forwards only `/api/health` and the trip
operations under `/api/trips` to FastAPI. Vercel supplies `BACKEND_URL` at runtime.
Leave it unset in project settings. FastAPI docs remain local or internal.
The trip endpoints have no login, so use sample data only.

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
