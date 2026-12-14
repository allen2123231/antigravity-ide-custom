[CmdletBinding()]
param(
  [switch]$SkipCustomUiInstall,
  [switch]$EnableDevToolsPort,
  [switch]$NoBackup
)

$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$srcExtDir = Join-Path $repoRoot 'extension\local.antigravity-custom-1.0.0'
$srcSettings = Join-Path $repoRoot 'config\settings.json'
$srcKeybindings = Join-Path $repoRoot 'config\keybindings.json'

if (-not (Test-Path $srcExtDir)) {
  throw "找不到來源擴充套件目錄：$srcExtDir"
}
if (-not (Test-Path $srcSettings)) {
  throw "找不到來源設定檔範本：$srcSettings"
}

$userProfileSlash = ($env:USERPROFILE -replace '\\', '/')
$ideRoot = Join-Path $env:USERPROFILE '.antigravity-ide'
$extRoot = Join-Path $ideRoot 'extensions'
$destExtDir = Join-Path $extRoot 'local.antigravity-custom-1.0.0'
$extJsonPath = Join-Path $extRoot 'extensions.json'
$argvPath = Join-Path $ideRoot 'argv.json'

$userConfigDir = Join-Path $env:APPDATA 'Antigravity IDE\User'
$destSettings = Join-Path $userConfigDir 'settings.json'
$destKeybindings = Join-Path $userConfigDir 'keybindings.json'

$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

# 1. 自動備份既有設定
if (-not $NoBackup) {
  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $backupDir = Join-Path $ideRoot "backups\$stamp"
  $hasAny = $false
  foreach ($f in @($destSettings, $destKeybindings, $extJsonPath)) {
    if (Test-Path $f) {
      if (-not $hasAny) {
        New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
        $hasAny = $true
      }
      Copy-Item $f (Join-Path $backupDir (Split-Path -Leaf $f)) -Force
    }
  }
  if ($hasAny) {
    Write-Host "[1/6] 已備份既有設定至：$backupDir" -ForegroundColor Cyan
  } else {
    Write-Host "[1/6] 未偵測到既有設定，略過備份" -ForegroundColor DarkGray
  }
} else {
  Write-Host "[1/6] 已指定 -NoBackup，略過備份" -ForegroundColor DarkGray
}

# 2. 檢查並安裝擴充套件清單
$ideCli = Join-Path $env:LOCALAPPDATA 'Programs\Antigravity IDE\bin\antigravity-ide.cmd'
$package = Get-Content -LiteralPath (Join-Path $srcExtDir 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$requiredExtensions = $package.extensionPack | Where-Object {
  -not $SkipCustomUiInstall -or $_ -ne 'subframe7536.custom-ui-style'
}
if (Test-Path $ideCli) {
  $installed = & $ideCli --list-extensions 2>$null
  foreach ($extensionId in $requiredExtensions) {
    if ($installed -contains $extensionId) {
      Write-Host "[2/6] 已安裝 $extensionId" -ForegroundColor Green
    } else {
      Write-Host "[2/6] 正在安裝 $extensionId..." -ForegroundColor Cyan
      & $ideCli --install-extension $extensionId
      if ($LASTEXITCODE -ne 0) {
        Write-Warning "[2/6] 安裝 $extensionId 失敗，請在擴充套件面板安裝"
      }
    }
  }
} else {
  Write-Warning "[2/6] 找不到 Antigravity IDE CLI（$ideCli），請在擴充套件面板確認已安裝 $($requiredExtensions -join '、')"
}

# 3. 部署專屬整合套件
New-Item -ItemType Directory -Force -Path $extRoot | Out-Null
if (Test-Path $destExtDir) {
  Remove-Item $destExtDir -Recurse -Force
}
Copy-Item $srcExtDir $destExtDir -Recurse -Force
Write-Host "[3/6] 已部署專屬整合套件至：$destExtDir" -ForegroundColor Green

# 4. 安全更新 extensions.json（使用 ArrayList 避免 PS 5.1 單元素解包問題）
$extList = New-Object System.Collections.ArrayList
if (Test-Path $extJsonPath) {
  $rawExt = Get-Content $extJsonPath -Raw -Encoding UTF8
  if ($rawExt.Trim()) {
    $parsed = ConvertFrom-Json $rawExt
    foreach ($item in $parsed) {
      if ($item -and $item.identifier -and $item.identifier.id -ne 'local.antigravity-custom') {
        [void]$extList.Add($item)
      }
    }
  }
}

$nowMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$customEntry = [PSCustomObject]@{
  identifier = [PSCustomObject]@{ id = 'local.antigravity-custom' }
  version = '1.0.0'
  location = [PSCustomObject]@{
    '$mid' = 1
    path = "/$userProfileSlash/.antigravity-ide/extensions/local.antigravity-custom-1.0.0"
    scheme = 'file'
  }
  relativeLocation = 'local.antigravity-custom-1.0.0'
  metadata = [PSCustomObject]@{
    isApplicationScoped = $false
    isMachineScoped = $false
    isBuiltin = $false
    installedTimestamp = $nowMs
    pinned = $true
    source = 'vsix'
  }
}
[void]$extList.Add($customEntry)

$jsonItems = @()
foreach ($entry in $extList) {
  $jsonItems += (ConvertTo-Json -InputObject $entry -Depth 10 -Compress)
}
$extJsonOut = '[' + ($jsonItems -join ',') + ']'
[System.IO.File]::WriteAllText($extJsonPath, $extJsonOut, $utf8NoBom)
Write-Host "[4/6] 已更新擴充套件註冊表：$extJsonPath" -ForegroundColor Green

# 5. 部署 settings.json 與 keybindings.json
New-Item -ItemType Directory -Force -Path $userConfigDir | Out-Null
$settingsContent = (Get-Content $srcSettings -Raw -Encoding UTF8) -replace '__USERPROFILE__', $userProfileSlash
[System.IO.File]::WriteAllText($destSettings, $settingsContent, $utf8NoBom)
if (Test-Path $srcKeybindings) {
  Copy-Item $srcKeybindings $destKeybindings -Force
}
Write-Host "[5/6] 已套用全域設定與快捷鍵至：$userConfigDir" -ForegroundColor Green

# 6. 可選：設定 DevTools 遠端除錯埠
if ($EnableDevToolsPort) {
  New-Item -ItemType Directory -Force -Path $ideRoot | Out-Null
  if (Test-Path $argvPath) {
    $argvRaw = Get-Content $argvPath -Raw -Encoding UTF8
    if ($argvRaw -match '"remote-debugging-port"') {
      Write-Host "[6/6] argv.json 已包含 remote-debugging-port" -ForegroundColor Green
    } else {
      $updated = $argvRaw -replace '\}(\s*)$', ",`r`n`t`"remote-debugging-port`": `"9223`"`r`n}`$1"
      [System.IO.File]::WriteAllText($argvPath, $updated, $utf8NoBom)
      Write-Host "[6/6] 已於 argv.json 加入 remote-debugging-port: 9223（需重啟 IDE 生效）" -ForegroundColor Green
    }
  } else {
    $argvDefault = "{`r`n`t`"remote-debugging-port`": `"9223`"`r`n}`r`n"
    [System.IO.File]::WriteAllText($argvPath, $argvDefault, $utf8NoBom)
    Write-Host "[6/6] 已建立 argv.json 並啟用 remote-debugging-port: 9223" -ForegroundColor Green
  }
} else {
  Write-Host "[6/6] 未指定 -EnableDevToolsPort，維持既有 argv.json" -ForegroundColor DarkGray
}

Write-Host ""
Write-Host "安裝完成！請在 Antigravity IDE 依序執行以下動作：" -ForegroundColor Yellow
Write-Host "  1. 按 Ctrl+Shift+P 執行 Custom UI Style: Reload" -ForegroundColor White
Write-Host "  2. 若需要立即刷新擴充套件列表，再執行 Developer: Reload Window" -ForegroundColor White
