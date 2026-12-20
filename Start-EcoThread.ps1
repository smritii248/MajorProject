$ErrorActionPreference = 'Stop'
$backend = Join-Path $PSScriptRoot 'backend'
$frontend = Join-Path $PSScriptRoot 'Frontend'
$python = Join-Path $backend 'venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $python)) {
    throw 'The backend virtual environment is missing. Install backend requirements in backend\venv first.'
}

$server = Start-Process -FilePath $python -WorkingDirectory $backend `
    -ArgumentList '-m', 'uvicorn', 'app:app', '--host', '127.0.0.1', '--port', '8000' `
    -WindowStyle Hidden -RedirectStandardOutput (Join-Path $backend 'ecothread-backend.log') `
    -RedirectStandardError (Join-Path $backend 'ecothread-backend-error.log') -PassThru
try {
    Start-Sleep -Seconds 3
    if ($server.HasExited) {
        throw 'Backend startup failed. See backend\ecothread-backend-error.log.'
    }
    Push-Location $frontend
    try {
        & npm.cmd run dev
    } finally {
        Pop-Location
    }
} finally {
    if (-not $server.HasExited) {
        Stop-Process -Id $server.Id
    }
}
