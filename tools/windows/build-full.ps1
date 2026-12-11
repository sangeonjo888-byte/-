param(
    [string]$OAuthClientJson,
    [string]$InnoCompiler,
    [string]$OutputDirectory = (Join-Path $env:USERPROFILE 'Desktop'),
    [switch]$StageOnly
)
$ErrorActionPreference = 'Stop'
$buildTools = Join-Path $env:LOCALAPPDATA 'DishcoveryBuildTools'
if (-not $OAuthClientJson) {
    $localOAuth = Join-Path $buildTools 'desktop-oauth.json'
    if (Test-Path -LiteralPath $localOAuth -PathType Leaf) { $OAuthClientJson = $localOAuth }
}
if (-not $StageOnly) {
    if (-not $InnoCompiler) {
        $portableCompiler = Join-Path $buildTools 'Inno7\ISCC.exe'
        if (Test-Path -LiteralPath $portableCompiler -PathType Leaf) { $InnoCompiler = $portableCompiler }
    }
    if (-not $InnoCompiler) {
        throw '최종 설치 파일을 생성하려면 Inno Setup 컴파일러가 필요합니다.'
    }
    $InnoCompiler = (Resolve-Path -LiteralPath $InnoCompiler).Path
}
if ($OAuthClientJson) { $OAuthClientJson = (Resolve-Path -LiteralPath $OAuthClientJson).Path }
$project = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$backend = Join-Path $project 'backend'
$stage = Join-Path ([IO.Path]::GetTempPath()) ('dishcovery-full-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage | Out-Null
Write-Output "BUILD_DIRECTORY $stage"
$web = Join-Path $stage 'web'
$catalog = Join-Path $stage 'demo-catalog.json'
$release = Join-Path $stage 'release.json'
$photos = Join-Path $stage 'demo-photos'
$dist = Join-Path $stage 'dist'
$oldPath = $env:PYTHONPATH
$oldStandalone = $env:VITE_DISHCOVERY_STANDALONE
$oldGoogle = $env:VITE_DISHCOVERY_DESKTOP_GOOGLE
try {
    $env:PYTHONPATH = $backend
    Push-Location -LiteralPath $backend
    try {
        $prep = @((Join-Path $PSScriptRoot 'prepare-full-content.py'), $stage)
        if ($OAuthClientJson) { $prep += @('--oauth', $OAuthClientJson) }
        python @prep
        if ($LASTEXITCODE -ne 0) { throw 'AI 모델과 시연 카탈로그 준비에 실패했습니다.' }
    } finally {
        Pop-Location
    }
    Push-Location -LiteralPath (Join-Path $project 'frontend\REACT')
    try {
        $env:VITE_DISHCOVERY_STANDALONE = if ($OAuthClientJson) {'0'} else {'1'}
        $env:VITE_DISHCOVERY_DESKTOP_GOOGLE = if ($OAuthClientJson) {'1'} else {'0'}
        npm.cmd run build -- --outDir $web
        if ($LASTEXITCODE -ne 0) { throw '프론트 빌드에 실패했습니다.' }
    } finally {
        Pop-Location
    }
    $opt = @(
        '--noconfirm', '--onedir', '--windowed', '--name', 'Dishcovery',
        '--paths', $backend, '--add-data', "$web;web", '--add-data', "$catalog;.",
        '--add-data', "$release;.", '--add-data', "$photos;demo-photos",
        '--collect-data', 'tzdata', '--collect-data', 'easyocr', '--collect-data', 'imageio',
        '--collect-data', 'transformers', '--collect-submodules', 'easyocr',
        '--collect-binaries', 'torchvision', '--hidden-import', 'torch',
        '--hidden-import', 'torchvision', '--hidden-import', 'onnxruntime',
        '--hidden-import', 'sentencepiece', '--hidden-import', 'sacremoses',
        '--collect-submodules', 'transformers.models.clip', '--collect-submodules', 'transformers.models.siglip',
        '--collect-submodules', 'transformers.models.marian',
        '--hidden-import', 'sqlalchemy.dialects.sqlite', '--hidden-import', 'uvicorn.loops.asyncio',
        '--hidden-import', 'uvicorn.protocols.http.h11_impl', '--hidden-import', 'uvicorn.lifespan.on',
        '--workpath', (Join-Path $stage 'work'), '--specpath', $stage, '--distpath', $dist
    )
    $torchvisionDir = (& python -c "import pathlib, torchvision; print(pathlib.Path(torchvision.__file__).parent)").Trim()
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath (Join-Path $torchvisionDir '_C_stable.pyd'))) {
        throw 'PyTorch와 호환되는 torchvision 네이티브 모듈을 찾을 수 없습니다.'
    }
    $opt += @('--add-binary', "$(Join-Path $torchvisionDir '_C_stable.pyd');torchvision")
    $imageExtension = Join-Path $torchvisionDir 'image_stable.pyd'
    if (Test-Path -LiteralPath $imageExtension) { $opt += @('--add-binary', "$imageExtension;torchvision") }
    if ($OAuthClientJson) { $opt += @('--add-data', "$(Join-Path $stage 'desktop-oauth.json');.") }
    python -m PyInstaller @opt (Join-Path $PSScriptRoot 'standalone.py')
    if ($LASTEXITCODE -ne 0) { throw 'Windows 실행 환경 생성에 실패했습니다.' }
    $payload = Join-Path $dist 'Dishcovery'
    Move-Item -LiteralPath (Join-Path $stage 'model-payload') -Destination (Join-Path $payload 'models')
    if ($StageOnly) { Write-Output "VALIDATION_PAYLOAD $payload"; return }
    New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
    & $InnoCompiler "/DPayload=$payload" "/DOutput=$OutputDirectory" (Join-Path $PSScriptRoot 'dishcovery.iss')
    if ($LASTEXITCODE -ne 0) { throw 'Windows 설치 파일 생성에 실패했습니다.' }
    Write-Output (Join-Path $OutputDirectory 'Dishcovery-Setup.exe')
} finally {
    $env:PYTHONPATH = $oldPath
    $env:VITE_DISHCOVERY_STANDALONE = $oldStandalone
    $env:VITE_DISHCOVERY_DESKTOP_GOOGLE = $oldGoogle
}
