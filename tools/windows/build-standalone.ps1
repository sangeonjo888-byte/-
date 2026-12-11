param([string]$OutputDirectory = (Join-Path $env:USERPROFILE 'Desktop'))
$ErrorActionPreference = 'Stop'
$project = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$backend = Join-Path $project 'backend'
$stage = Join-Path ([IO.Path]::GetTempPath()) ('dishcovery-standalone-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage | Out-Null
$output = Join-Path $OutputDirectory 'Dishcovery-Standalone.exe'
New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$bundleOutput = Join-Path $stage 'dist'
$web = Join-Path $stage 'web'
$catalog = Join-Path $stage 'demo-catalog.json'
$release = Join-Path $stage 'release.json'
@{id = [guid]::NewGuid().ToString('N'); ai = $false} | ConvertTo-Json -Compress | Set-Content -LiteralPath $release -Encoding utf8
$oldPath = $env:PYTHONPATH
$oldFlag = $env:VITE_DISHCOVERY_STANDALONE
try {
    $env:PYTHONPATH = $backend
    Push-Location -LiteralPath $backend
    try {
        python (Join-Path $PSScriptRoot 'snapshot_demo_catalog.py') $catalog
        if ($LASTEXITCODE -ne 0) { throw '시연 카탈로그를 준비하지 못했습니다.' }
    } finally {
        Pop-Location
    }
    Push-Location -LiteralPath (Join-Path $project 'frontend\REACT')
    try {
        $env:VITE_DISHCOVERY_STANDALONE = '1'
        npm.cmd run build -- --outDir $web
        if ($LASTEXITCODE -ne 0) { throw '프론트 빌드에 실패했습니다.' }
    } finally {
        Pop-Location
    }
    $options = @(
        '--noconfirm', '--onefile', '--windowed', '--name', 'Dishcovery-Standalone',
        '--paths', $backend, '--add-data', "$web;web", '--add-data', "$catalog;.", '--add-data', "$release;.",
        '--collect-data', 'tzdata', '--hidden-import', 'sqlalchemy.dialects.sqlite',
        '--hidden-import', 'uvicorn.loops.asyncio', '--hidden-import', 'uvicorn.protocols.http.h11_impl',
        '--hidden-import', 'uvicorn.lifespan.on',
        '--exclude-module', 'torch', '--exclude-module', 'torchvision', '--exclude-module', 'transformers',
        '--exclude-module', 'easyocr', '--exclude-module', 'onnxruntime', '--exclude-module', 'cv2',
        '--exclude-module', 'matplotlib',
        '--workpath', (Join-Path $stage 'work'), '--specpath', $stage, '--distpath', $bundleOutput
    )
    python -m PyInstaller @options (Join-Path $PSScriptRoot 'standalone.py')
    if ($LASTEXITCODE -ne 0) { throw 'Windows 실행 파일 생성에 실패했습니다.' }
    $built = Join-Path $bundleOutput 'Dishcovery-Standalone.exe'
    try {
        Copy-Item -LiteralPath $built -Destination $output -Force
    } catch {
        throw "새 실행 파일은 $built 에 있습니다. 사용 중인 Dishcovery를 종료한 뒤 교체해 주세요."
    }
} finally {
    $env:PYTHONPATH = $oldPath
    $env:VITE_DISHCOVERY_STANDALONE = $oldFlag
}
Write-Output $output
