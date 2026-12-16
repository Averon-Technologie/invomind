# InvoMind local runner. Keep this file in the invomind folder (next to backend and frontend).
# Usage: powershell -ExecutionPolicy Bypass -File .\run.ps1

$ErrorActionPreference = 'Stop'

$Backend  = Join-Path $PSScriptRoot 'backend'
$Frontend = Join-Path $PSScriptRoot 'frontend'
$Venv     = Join-Path $Backend '.venv'
$Python   = Join-Path $Venv 'Scripts\python.exe'

# npm needs a valid ComSpec to run package scripts.
$env:ComSpec = "$env:SystemRoot\System32\cmd.exe"

function Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }

function Check($what) {
    if ($LASTEXITCODE -ne 0) { throw "$what failed (exit code $LASTEXITCODE)." }
}

# Runs a command silently and returns $true if it succeeded.
function Test-Command([scriptblock]$command) {
    $ErrorActionPreference = 'Continue'
    try { & $command *> $null; return ($LASTEXITCODE -eq 0) } catch { return $false }
}

foreach ($dir in $Backend, $Frontend) {
    if (-not (Test-Path $dir)) { throw "Folder not found: $dir. Put run.ps1 in the invomind folder." }
}

foreach ($port in 8000, 3000) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
        throw "Port $port is already in use. Close the program using it and run again."
    }
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'Node.js not found. Install Node.js 22 LTS from https://nodejs.org'
}

# --- Backend dependencies ---
Step 'Checking backend'

# A venv copied or moved from another folder or PC can be broken, so test it.
if (-not (Test-Command { & $Python -m pip --version })) {
    Step 'Creating Python virtual environment'
    if (Test-Path $Venv) { Remove-Item $Venv -Recurse -Force }

    if (Test-Command { py -3.12 --version }) { py -3.12 -m venv $Venv }
    elseif (Test-Command { python -c "import sys; sys.exit(sys.version_info < (3, 12))" }) { python -m venv $Venv }
    else { throw 'Python 3.12 or newer not found. Install it from https://www.python.org' }
    Check 'Creating the virtual environment'
}

$requirements = Join-Path $Backend 'requirements.txt'
$stamp = Join-Path $Venv '.requirements.sha256'
$hash = (Get-FileHash $requirements).Hash
if (-not (Test-Path $stamp) -or (Get-Content $stamp) -ne $hash) {
    Step 'Installing Python packages'
    & $Python -m pip install -r $requirements
    Check 'pip install'
    Set-Content $stamp $hash
}

$envFile = Join-Path $Backend '.env'
if (-not (Test-Path $envFile)) {
    Copy-Item (Join-Path $Backend '.env.example') $envFile
    Write-Host 'Created backend\.env from .env.example'
}

Push-Location $Backend
try {
    Step 'Applying database migrations'
    & $Python -m alembic upgrade head
    Check 'Database migration'
}
finally { Pop-Location }

# --- Frontend dependencies ---
Step 'Checking frontend'
Push-Location $Frontend
try {
    $viteOk = Test-Path 'node_modules\vite\bin\vite.js'
    if (-not $viteOk -or -not (Test-Command { npm.cmd ls --depth=0 })) {
        Step 'Installing npm packages'
        npm.cmd ci
        Check 'npm ci'
    }
}
finally { Pop-Location }

# --- Start both servers ---
Step 'Starting servers'
$processes = @()
try {
    $processes += Start-Process -FilePath $Python -WorkingDirectory $Backend -NoNewWindow -PassThru `
        -ArgumentList '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000'

    $processes += Start-Process -FilePath 'node' -WorkingDirectory $Frontend -NoNewWindow -PassThru `
        -ArgumentList 'node_modules\vite\bin\vite.js', '--port', '3000', '--host', '127.0.0.1'

    Write-Host "`nFrontend: http://127.0.0.1:3000" -ForegroundColor Green
    Write-Host 'API docs: http://127.0.0.1:8000/docs' -ForegroundColor Green
    Write-Host "Press Ctrl+C to stop both.`n"

    # Wait until either server exits.
    while (-not ($processes | Where-Object { $_.HasExited })) {
        Start-Sleep -Seconds 1
    }
    Write-Host 'A server stopped. See the messages above.' -ForegroundColor Yellow
}
finally {
    foreach ($p in $processes) {
        if (-not $p.HasExited) {
            $ErrorActionPreference = 'Continue'
            taskkill /PID $p.Id /T /F *> $null
        }
    }
}