# ManaTrip Budget · Day 1

Use PowerShell with Docker Desktop (Linux containers), Python 3.12 and Node.js 24. Only PostgreSQL runs in Docker. Ports 5434, 8000 and 3000 were busy, so this project uses 5435, 8001 and 3001.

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
