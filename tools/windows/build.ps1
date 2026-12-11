param(
    [string]$OutputDirectory = (Join-Path $env:USERPROFILE 'Desktop')
)
$ErrorActionPreference = 'Stop'
$project = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$frontend = Join-Path $project 'frontend\REACT'
$stage = Join-Path ([IO.Path]::GetTempPath()) ('dishcovery-windows-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage | Out-Null
$web = Join-Path $stage 'web'
$launcherSource = Join-Path $PSScriptRoot 'launcher.py'
$outputFile = Join-Path $OutputDirectory 'Dishcovery.exe'
if (Test-Path -LiteralPath $outputFile) {
    throw '출력 폴더에 Dishcovery.exe가 이미 있습니다. 새 폴더를 지정해 주세요.'
}

Push-Location -LiteralPath $frontend
try {
    npm.cmd run build -- --outDir $web
    if ($LASTEXITCODE -ne 0) { throw '프론트 빌드에 실패했습니다.' }
} finally {
    Pop-Location
}

python -m PyInstaller --noconfirm --onefile --windowed --name Dishcovery --collect-data tkinter --add-data "$web;web" --workpath (Join-Path $stage 'work') --specpath $stage --distpath $OutputDirectory $launcherSource
if ($LASTEXITCODE -ne 0) { throw 'Windows 실행 파일 생성에 실패했습니다.' }
Write-Output $outputFile
