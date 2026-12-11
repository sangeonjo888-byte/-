param(
    [ValidateSet('start', 'stop', 'backend', 'frontend')]
    [string]$Service = 'start',
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$project = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
# 작업 폴더 안에 앱 폴더가 한 단계 더 들어간 배포본도 지원합니다.
if (-not (Test-Path -LiteralPath (Join-Path $project 'backend') -PathType Container)) {
    $nestedProject = Join-Path $project 'Dishcovery'
    if (Test-Path -LiteralPath (Join-Path $nestedProject 'backend') -PathType Container) {
        $project = (Resolve-Path -LiteralPath $nestedProject).Path
    }
}
$backend = Join-Path $project 'backend'
$frontend = Join-Path $project 'frontend\REACT'
$pidFile = Join-Path $project '.tools\server-pids.json'
if ($Service -eq 'stop') {
    if (Test-Path -LiteralPath $pidFile) {
        $serverIds = Get-Content -LiteralPath $pidFile -Raw | ConvertFrom-Json
        foreach ($serverId in $serverIds) {
            $server = Get-CimInstance Win32_Process -Filter "ProcessId = $serverId"
            # PID가 재사용되었을 때 다른 프로그램을 종료하지 않도록 실행 경로를 확인합니다.
            if ($server -and $server.CommandLine -like "*$PSCommandPath* -Service *") {
                & taskkill.exe /PID $serverId /T /F
            }
        }
        Remove-Item -LiteralPath $pidFile
    }
    Write-Host 'Dishcovery 개발 서버를 종료했습니다.'
    exit 0
}
$pythonCandidates = @(
    (Join-Path $project '.venv312\Scripts\python.exe'),
    (Join-Path $backend '.venv312\Scripts\python.exe')
)
$python = $null
if ($Service -ne 'frontend') {
    $pythonCommand = Get-Command python -ErrorAction SilentlyContinue
    if ($pythonCommand) { $pythonCandidates += $pythonCommand.Source }
    # 복사된 가상환경은 이전 PC의 경로를 참조할 수 있으므로 실제 실행도 확인합니다.
    foreach ($candidate in $pythonCandidates) {
        if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) { continue }
        try {
            $null = & $candidate -c 'import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)' 2>&1
            if ($LASTEXITCODE -eq 0) { $python = $candidate; break }
        } catch { }
    }
    if (-not $python) { throw '실행 가능한 Python 3.12 이상이 없습니다. 이 PC의 Python으로 프로젝트 루트의 .venv312를 다시 만들어 주세요.' }
}

if ($Service -ne 'backend') {
    # 프로젝트에 준비한 Node.js는 새 PowerShell 창에서도 같은 경로로 사용합니다.
    $localNode = Join-Path $project '.tools\node-v22.16.0-win-x64'
    if (Test-Path -LiteralPath (Join-Path $localNode 'node.exe')) {
        $env:PATH = $localNode + [IO.Path]::PathSeparator + $env:PATH
    }
}

if ($Service -eq 'backend') {
    Set-Location -LiteralPath $backend
    if (-not (Test-Path -LiteralPath '.env')) {
        Copy-Item -LiteralPath '.env.example' -Destination '.env'
        Write-Host '로컬 개발용 backend\.env를 만들었습니다. 팀 DB를 쓸 경우 DATABASE_URL을 설정하세요.' -ForegroundColor Yellow
    }
    & $python -c 'import uvicorn; from app.main import app'
    if ($LASTEXITCODE -ne 0) {
        throw "백엔드 앱을 불러오지 못했습니다. 위 오류에서 패키지 누락이 확인되면 다음 명령을 실행하세요: `"$python`" -m pip install -r requirements.txt"
    }
    & $python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
    exit $LASTEXITCODE
}

if ($Service -eq 'frontend') {
    Set-Location -LiteralPath $frontend
    $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if (-not $npm) { throw 'Node.js와 npm이 필요합니다. Node.js를 설치한 뒤 다시 실행하세요.' }
    if (-not (Test-Path -LiteralPath 'node_modules')) {
        & $npm.Source ci
        if ($LASTEXITCODE -ne 0) { throw '프론트엔드 패키지를 설치하지 못했습니다.' }
    }
    & $npm.Source run dev -- --host 0.0.0.0 --port 5175
    exit $LASTEXITCODE
}

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { throw 'Node.js가 필요합니다. Node.js를 설치한 뒤 다시 실행하세요.' }
$existingPorts = @()
$managedIds = @()
if (Test-Path -LiteralPath $pidFile) {
    try { $managedIds = [int[]](Get-Content -LiteralPath $pidFile -Raw | ConvertFrom-Json) } catch { $managedIds = @() }
}
foreach ($port in @(8000, 5175)) {
    $listeners = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
    if (-not $listeners.Count) { continue }
    $allManaged = $true
    foreach ($listener in $listeners) {
        $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($listener.OwningProcess)"
        $expectedCommand = if ($port -eq 8000) {
            $process -and $process.CommandLine -match 'uvicorn app\.main:app'
        } else {
            $process -and $process.CommandLine -match 'vite\\bin\\vite\.js'
        }
        $currentId = [int]$listener.OwningProcess
        $tracked = $false
        for ($depth = 0; $depth -lt 12 -and $currentId -gt 0; $depth++) {
            if ($managedIds -contains $currentId) { $tracked = $true; break }
            $ancestor = Get-CimInstance Win32_Process -Filter "ProcessId = $currentId"
            if (-not $ancestor -or $ancestor.ParentProcessId -eq $currentId) { break }
            $currentId = [int]$ancestor.ParentProcessId
        }
        if (-not $expectedCommand -or -not $tracked) { $allManaged = $false; break }
    }
    if (-not $allManaged) {
        throw "포트 ${port}를 다른 프로세스가 사용 중입니다. 점유 프로그램을 확인한 뒤 다시 시작하세요."
    }
    $existingPorts += $port
}
if ($existingPorts.Count -eq 2) {
    try {
        $null = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8000/health/live' -TimeoutSec 3
        $null = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5175/' -TimeoutSec 3
    } catch { throw 'Dishcovery 서버 프로세스는 실행 중이지만 응답이 정상적이지 않습니다. Dishcovery-팀종료.bat 실행 후 다시 시작하세요.' }
    if (-not $NoBrowser) { Start-Process 'http://127.0.0.1:5175' }
    Write-Host 'Dishcovery 서버가 이미 실행 중입니다: http://127.0.0.1:5175' -ForegroundColor Green
    exit 0
}
if ($existingPorts.Count -gt 0) {
    throw 'Dishcovery 서버 일부만 실행 중입니다. Dishcovery-팀종료.bat으로 종료한 뒤 다시 시작하세요.'
}
if (-not (Test-Path -LiteralPath (Join-Path $frontend 'node_modules'))) {
    Write-Host '프론트엔드 패키지를 처음 준비합니다.' -ForegroundColor Cyan
    Push-Location -LiteralPath $frontend
    try {
        $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
        if (-not $npm) { throw 'npm을 찾지 못했습니다. Node.js 설치를 확인하세요.' }
        & $npm.Source ci
        if ($LASTEXITCODE -ne 0) { throw '프론트엔드 패키지를 설치하지 못했습니다.' }
    } finally { Pop-Location }
}

$logDirectory = Join-Path $project '.tools\logs'
$null = New-Item -ItemType Directory -Path $logDirectory -Force
$quotedScript = '"' + $PSCommandPath + '"'
$arguments = "-NoProfile -ExecutionPolicy Bypass -File $quotedScript -Service backend"
$backendProcess = Start-Process -FilePath 'powershell.exe' -ArgumentList $arguments -WorkingDirectory $project -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logDirectory 'backend.log') -RedirectStandardError (Join-Path $logDirectory 'backend-error.log')
$arguments = "-NoProfile -ExecutionPolicy Bypass -File $quotedScript -Service frontend"
$frontendProcess = Start-Process -FilePath 'powershell.exe' -ArgumentList $arguments -WorkingDirectory $project -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logDirectory 'frontend.log') -RedirectStandardError (Join-Path $logDirectory 'frontend-error.log')
ConvertTo-Json -InputObject @($backendProcess.Id, $frontendProcess.Id) | Set-Content -LiteralPath $pidFile -Encoding UTF8

$pending = [ordered]@{
    '백엔드' = 'http://127.0.0.1:8000/health/live'
    '프론트엔드' = 'http://127.0.0.1:5175/'
}
$timer = [Diagnostics.Stopwatch]::StartNew()
while ($pending.Count -gt 0 -and $timer.Elapsed.TotalSeconds -lt 60) {
    if ($backendProcess.HasExited -or $frontendProcess.HasExited) {
        throw "서버 프로세스가 종료되었습니다. 오류 로그를 확인하세요: $logDirectory"
    }
    foreach ($serviceName in @($pending.Keys)) {
        try {
            $null = Invoke-WebRequest -UseBasicParsing -Uri $pending[$serviceName] -TimeoutSec 2
            $pending.Remove($serviceName)
        } catch { }
    }
    if ($pending.Count -gt 0) { Start-Sleep -Seconds 1 }
}
if ($pending.Count -gt 0) {
    $unavailable = $pending.Keys -join ', '
    throw "다음 서버의 응답을 확인하지 못했습니다: $unavailable. 오류 로그: $logDirectory"
}
if (-not $NoBrowser) { Start-Process 'http://127.0.0.1:5175' }
Write-Host "Dishcovery 개발 서버를 실행했습니다. 종료: Dishcovery-팀종료.bat. 로그: $logDirectory" -ForegroundColor Green

