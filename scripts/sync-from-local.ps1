[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$srcExtDir = Join-Path $env:USERPROFILE '.antigravity-ide\extensions\local.antigravity-custom-1.0.0'
$srcSettings = Join-Path $env:APPDATA 'Antigravity IDE\User\settings.json'
$srcKeybindings = Join-Path $env:APPDATA 'Antigravity IDE\User\keybindings.json'

$destExtDir = Join-Path $repoRoot 'extension\local.antigravity-custom-1.0.0'
$destSettings = Join-Path $repoRoot 'config\settings.json'
$destKeybindings = Join-Path $repoRoot 'config\keybindings.json'

$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

if (-not (Test-Path $srcExtDir)) {
  throw "找不到本機專屬套件目錄：$srcExtDir"
}
if (-not (Test-Path $srcSettings)) {
  throw "找不到本機 settings.json：$srcSettings"
}

if (Test-Path $destExtDir) {
  Remove-Item $destExtDir -Recurse -Force
}
Copy-Item $srcExtDir $destExtDir -Recurse -Force
Write-Host "[1/3] 已同步專屬套件原始碼至 Repo" -ForegroundColor Green

$profileBackslashRegex = [Regex]::Escape($env:USERPROFILE)
$profileSlashRegex = [Regex]::Escape(($env:USERPROFILE -replace '\\', '/'))
$profileDoubleBackslashRegex = [Regex]::Escape(($env:USERPROFILE -replace '\\', '\\'))

$settingsRaw = Get-Content $srcSettings -Raw -Encoding UTF8
$settingsTemplated = [Regex]::Replace($settingsRaw, $profileSlashRegex, '__USERPROFILE__', 'IgnoreCase')
$settingsTemplated = [Regex]::Replace($settingsTemplated, $profileDoubleBackslashRegex, '__USERPROFILE__', 'IgnoreCase')
$settingsTemplated = [Regex]::Replace($settingsTemplated, $profileBackslashRegex, '__USERPROFILE__', 'IgnoreCase')
[System.IO.File]::WriteAllText($destSettings, $settingsTemplated, $utf8NoBom)
Write-Host "[2/3] 已同步並範本化 config/settings.json" -ForegroundColor Green

if (Test-Path $srcKeybindings) {
  Copy-Item $srcKeybindings $destKeybindings -Force
  Write-Host "[3/3] 已同步 config/keybindings.json" -ForegroundColor Green
}

# 隱私自檢
$usernamePattern = [Regex]::Escape($env:USERNAME)
$scanTargets = @(
  (Get-ChildItem (Join-Path $repoRoot 'extension') -Include '*.js','*.json' -Recurse | ForEach-Object { $_.FullName }),
  (Get-ChildItem (Join-Path $repoRoot 'config') -Include '*.json' -Recurse | ForEach-Object { $_.FullName })
) | ForEach-Object { $_ }

$leaks = Select-String -Path $scanTargets -Pattern $usernamePattern -CaseSensitive:$false
if ($leaks) {
  Write-Warning "偵測到疑似本機使用者名稱殘留，請檢查以下位置："
  $leaks | ForEach-Object { Write-Warning "  $($_.Path):$($_.LineNumber)" }
} else {
  Write-Host "隱私自檢通過：extension/ 與 config/ 未發現本機使用者名稱殘留。" -ForegroundColor Cyan
}
