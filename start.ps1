# Local development only. Both apps run on Windows and use the Docker volume.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if ($env:DATABASE_URL -or $env:BACKEND_URL -or $env:VERCEL) {
    throw 'Open a fresh PowerShell terminal without cloud variables for local development.'
}
function Invoke-Checked {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE) { throw "$Program failed. Check the output above." }
}
function Start-ManaApp($Name, $Folder, $Executable, $Arguments, $Port, $Health) {
    $record = ".local\$Name.json"
    $running = $false
    if (Test-Path $record) {
        $info = Get-Content $record -Raw | ConvertFrom-Json
        $process = Get-Process -Id $info.id -ErrorAction SilentlyContinue
        $running = $process -and $process.StartTime.ToFileTimeUtc().ToString() -eq $info.started
    }
    if (!$running) {
        if (Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue) {
            throw "Port $Port is busy. Close the existing server before starting $Name."
        }
        $process = Start-Process -WindowStyle Hidden -PassThru -FilePath $Executable `
            -ArgumentList $Arguments -WorkingDirectory (Join-Path $PSScriptRoot $Folder) `
            -RedirectStandardOutput "$PSScriptRoot\.local\$Name.log" `
            -RedirectStandardError "$PSScriptRoot\.local\$Name-error.log"
        @{id=$process.Id;started=$process.StartTime.ToFileTimeUtc().ToString()} |
            ConvertTo-Json | Set-Content $record
    }
    for ($attempt=0; $attempt -lt 45; $attempt++) {
        if ($process.HasExited) { break }
        try {
            $status = Invoke-RestMethod "http://127.0.0.1:$Port/$Health" -TimeoutSec 4
            if ($status.database -eq 'connected') { Write-Host "$Name ready"; return }
        } catch {}
        Start-Sleep -Seconds 1
    }
    throw "Check .local\$Name-error.log and .local\$Name.log. Run .\stop.ps1 before retrying."
}
New-Item -ItemType Directory -Force .local | Out-Null
if (!(Test-Path database\.env)) {
    (Get-Content database\.env.example) -replace 'replace_with_local_password', ([guid]::NewGuid().ToString('N')) |
        Set-Content database\.env -Encoding ascii
}
docker info --format '{{.ServerVersion}}' | Out-Null
if ($LASTEXITCODE) { Invoke-Checked docker @('desktop','start') }
Invoke-Checked docker @('compose','--env-file','database/.env','-f','database/compose.yaml','up','-d','--wait')
$python = Join-Path $PSScriptRoot 'backend\.venv\Scripts\python.exe'
if (!(Test-Path $python)) { Invoke-Checked py @('-3.12','-m','venv','backend\.venv') }
Push-Location backend
try {
    Invoke-Checked $python @('-m','pip','install','-q','--disable-pip-version-check','-r','requirements.txt')
    Invoke-Checked $python @('-m','alembic','upgrade','head')
} finally { Pop-Location }
$hash = (Get-FileHash frontend\package-lock.json).Hash
if (!(Test-Path frontend\node_modules\.bin\next.cmd) -or !(Test-Path .local\lock) -or (Get-Content .local\lock) -ne $hash) {
    Invoke-Checked npm.cmd @('ci','--prefix','frontend','--no-audit','--no-fund')
    Set-Content .local\lock $hash
}
Start-ManaApp backend backend $python '-m uvicorn main:app --host 127.0.0.1 --port 8001' 8001 'health'
Start-ManaApp frontend frontend (Get-Command node.exe).Source 'node_modules/next/dist/bin/next dev -H 127.0.0.1 -p 3001' 3001 'api/health'
Write-Host 'Open http://127.0.0.1:3001  |  API docs http://127.0.0.1:8001/docs'
