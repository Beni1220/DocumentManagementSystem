$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

# Full story: external XML arrives, batch imports it, PostgreSQL contains the events,
# and the input file is archived. Unique IDs make the test safe to repeat.
$root = Split-Path $PSScriptRoot -Parent
$envPath = Join-Path $root '.env'
if (-not (Test-Path -LiteralPath $envPath)) { throw 'Create .env from .env.example first.' }
Get-Content -LiteralPath $envPath | Where-Object { $_ -match '^[A-Za-z_][A-Za-z_0-9]*=' } | ForEach-Object {
    $key, $value = $_ -split '=', 2
    [Environment]::SetEnvironmentVariable($key, $value, 'Process')
}
$id = [guid]::NewGuid().ToString('N')
$name = "access-integration-$id.xml"
$inputPath = Join-Path $root "batch/input/$name"
$archivePath = Join-Path $root "batch/archive/$name"
$xml = @"
<?xml version="1.0" encoding="utf-8"?>
<accessLogs source="sprint6-integration">
  <event id="$id" occurredAt="2026-12-06T09:15:00Z" actor="integration-user" action="VIEW" resource="document/42" outcome="SUCCESS" />
</accessLogs>
"@
try {
    Set-Content -LiteralPath $inputPath -Value $xml -Encoding utf8
    docker compose up -d --wait db
    if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL did not start.' }
    docker compose run --rm batch --once
    if ($LASTEXITCODE -ne 0) { throw 'Batch process failed.' }
    if (Test-Path -LiteralPath $inputPath) { throw 'Input file was not removed.' }
    if (-not (Test-Path -LiteralPath $archivePath)) { throw 'Archive file is missing.' }
    $result = docker compose exec -T db psql -U $env:POSTGRES_USER -d $env:POSTGRES_DB -Atc "SELECT actor || '|' || action || '|' || resource || '|' || outcome FROM access_log_imports WHERE source='sprint6-integration' AND event_id='$id'"
    if ($LASTEXITCODE -ne 0 -or $result.Trim() -ne 'integration-user|VIEW|document/42|SUCCESS') { throw "Database assertion failed: $result" }
    Write-Host 'PASS: XML imported into PostgreSQL and archived.'
}
finally {
    if (Test-Path -LiteralPath $inputPath) { Remove-Item -LiteralPath $inputPath }
    if (Test-Path -LiteralPath $archivePath) { Remove-Item -LiteralPath $archivePath }
}
