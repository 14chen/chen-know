# verify.ps1 —— 橙知 一键门禁（PowerShell 5.1 兼容，UTF-8 带 BOM 保存）
# 依次跑：tsc 类型检查 → oxlint → vite build →（可选）Maven 测试
param(
    [switch]$SkipBuild,
    [switch]$SkipTest
)

$ErrorActionPreference = 'Continue'

$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$fe = Join-Path $root 'frontend'
$be = Join-Path $root 'backend'

$script:okCount = 0
$script:warnCount = 0
$script:failCount = 0

function Write-Section($text) {
    Write-Host ''
    Write-Host ('=== ' + $text + ' ===') -ForegroundColor White
}

function Add-Result($level, $name, $detail) {
    if ($level -eq 'OK') {
        $script:okCount++
        Write-Host ('  [OK]   ' + $name) -ForegroundColor Green
    } elseif ($level -eq 'WARN') {
        $script:warnCount++
        Write-Host ('  [WARN] ' + $name) -ForegroundColor Yellow
    } else {
        $script:failCount++
        Write-Host ('  [FAIL] ' + $name) -ForegroundColor Red
    }
    if ($null -ne $detail -and $detail -ne '') {
        foreach ($line in ($detail -split "`r?`n")) {
            if ($line.Trim() -ne '') { Write-Host ('         ' + $line) -ForegroundColor DarkGray }
        }
    }
}

function Invoke-Step($name, $workdir, $exe, $argList) {
    Push-Location $workdir
    try {
        $out = & $exe @argList 2>&1 | Out-String
        $code = $LASTEXITCODE
    } finally {
        Pop-Location
    }
    if ($code -eq 0) {
        Add-Result 'OK' $name ''
    } else {
        $tail = ($out -split "`r?`n" | Where-Object { $_.Trim() -ne '' } | Select-Object -Last 12) -join "`n"
        Add-Result 'FAIL' $name $tail
    }
    return $code
}

Write-Host ''
Write-Host '=== 橙知 门禁（typecheck / lint / build / test） ===' -ForegroundColor White
Write-Host ('仓库根目录：' + $root) -ForegroundColor DarkGray

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($null -eq $nodeCmd) {
    Add-Result 'FAIL' '找不到 node' '请安装 Node.js 20+ 并加入 PATH'
    Write-Host ''
    Write-Host '结论：无法继续（缺 node）。' -ForegroundColor Red
    exit 1
}
Write-Host ('node：' + (& node --version)) -ForegroundColor DarkGray

if (-not (Test-Path (Join-Path $fe 'node_modules'))) {
    Add-Result 'FAIL' 'frontend/node_modules 不存在' '先在 frontend 目录执行 pnpm install（或 npm install）'
    Write-Host ''
    Write-Host '结论：无法继续（缺依赖）。' -ForegroundColor Red
    exit 1
}

$tsc = Join-Path $fe 'node_modules/typescript/bin/tsc'
$oxlint = Join-Path $fe 'node_modules/.bin/oxlint.cmd'
$vite = Join-Path $fe 'node_modules/vite/bin/vite.js'

Write-Section '1/4 TypeScript 类型检查'
if (-not (Test-Path $tsc)) {
    Add-Result 'FAIL' '找不到 typescript' $tsc
} else {
    Invoke-Step 'tsc --noEmit' $fe 'node' @($tsc, '-p', 'tsconfig.app.json', '--noEmit') | Out-Null
}

Write-Section '2/4 oxlint'
if (-not (Test-Path $oxlint)) {
    Add-Result 'WARN' '找不到 oxlint' '跳过；在 frontend 目录执行 pnpm install 后可用'
} else {
    Push-Location $fe
    try {
        $lintOut = & $oxlint -c .oxlintrc.json src 2>&1 | Out-String
        $lintCode = $LASTEXITCODE
    } finally {
        Pop-Location
    }
    $summary = ($lintOut -split "`r?`n" | Where-Object { $_ -match 'Found|warning|error' } | Select-Object -Last 1)
    if ($lintCode -eq 0) {
        Add-Result 'OK' 'oxlint 0 error' $summary
    } else {
        $tail = ($lintOut -split "`r?`n" | Where-Object { $_.Trim() -ne '' } | Select-Object -Last 12) -join "`n"
        Add-Result 'FAIL' 'oxlint 有 error' $tail
    }
}

Write-Section '3/4 vite build'
if ($SkipBuild) {
    Add-Result 'WARN' 'vite build 已跳过（-SkipBuild）' ''
} elseif (-not (Test-Path $vite)) {
    Add-Result 'FAIL' '找不到 vite' $vite
} else {
    Invoke-Step 'vite build' $fe 'node' @($vite, 'build') | Out-Null
}

Write-Section '4/4 后端测试'
$mvnCmd = Get-Command mvn -ErrorAction SilentlyContinue
if ($SkipTest) {
    Add-Result 'WARN' '后端测试已跳过（-SkipTest）' ''
} elseif ($null -eq $mvnCmd) {
    Add-Result 'WARN' '跳过：本机没有 mvn' 'backend/mvnw.cmd 修好后可用；当前无法执行 77 个测试类'
} else {
    Invoke-Step 'mvn -B test' $be 'mvn' @('-B', 'test') | Out-Null
}

Write-Host ''
Write-Host ('汇总：OK ' + $script:okCount + ' / WARN ' + $script:warnCount + ' / FAIL ' + $script:failCount) -ForegroundColor White
if ($script:failCount -gt 0) {
    Write-Host '结论：有失败项，先修再提交。' -ForegroundColor Red
    exit 1
}
Write-Host '结论：通过。' -ForegroundColor Green
exit 0
