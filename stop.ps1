$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
foreach ($name in @('frontend','backend')) {
    $record = ".local\$name.json"
    if (!(Test-Path $record)) { continue }
    $info = Get-Content $record -Raw | ConvertFrom-Json
    $process = Get-Process -Id $info.id -ErrorAction SilentlyContinue
    # Check the start time as Windows can reuse process IDs.
    if ($process -and $process.StartTime.ToFileTimeUtc().ToString() -eq $info.started) {
        taskkill.exe /PID $process.Id /T /F
        if ($LASTEXITCODE) { throw "Could not stop $name." }
    }
    Remove-Item -LiteralPath $record
}
docker compose --env-file database/.env -f database/compose.yaml stop db
if ($LASTEXITCODE) { throw "Check Docker Desktop and the database container." }
Write-Host 'ManaTrip stopped. Database volume retained.'
