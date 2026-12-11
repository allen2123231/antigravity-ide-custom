param(
  [ValidateSet('open', 'close', 'selftest')]
  [string]$Action = 'selftest',
  [string]$ChromeExe = '',
  [string]$ProfileDir = '',
  [long]$MiniHwnd = 0,
  [long]$IdeHwnd = 0
)

$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class AgyWin32 {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT {
    public int Left;
    public int Top;
    public int Right;
    public int Bottom;
  }

  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

  [DllImport("user32.dll")]
  public static extern IntPtr GetForegroundWindow();

  [DllImport("user32.dll")]
  public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

  [DllImport("user32.dll")]
  public static extern bool IsWindow(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern bool IsWindowVisible(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern bool IsIconic(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

  [DllImport("user32.dll")]
  public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

  [DllImport("user32.dll")]
  public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

  [DllImport("user32.dll")]
  public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

  [DllImport("user32.dll")]
  public static extern bool PostMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

  [DllImport("user32.dll")]
  public static extern bool SetForegroundWindow(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern bool BringWindowToTop(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);

  [DllImport("kernel32.dll")]
  public static extern uint GetCurrentThreadId();

  public static List<long> ListVisibleTopWindows() {
    var list = new List<long>();
    EnumWindows((hWnd, lParam) => {
      if (IsWindowVisible(hWnd)) {
        list.Add(hWnd.ToInt64());
      }
      return true;
    }, IntPtr.Zero);
    return list;
  }
}
"@

function Get-WindowProcessName {
  param([long]$Hwnd)
  if ($Hwnd -le 0) { return '' }
  [uint32]$procId = 0
  [void][AgyWin32]::GetWindowThreadProcessId([IntPtr]$Hwnd, [ref]$procId)
  if ($procId -eq 0) { return '' }
  try {
    return (Get-Process -Id $procId -ErrorAction Stop).ProcessName
  } catch {
    return ''
  }
}

function Find-IdeWindow {
  $fg = [AgyWin32]::GetForegroundWindow().ToInt64()
  if ($fg -gt 0 -and (Get-WindowProcessName -Hwnd $fg) -eq 'Antigravity IDE') {
    return $fg
  }
  $all = [AgyWin32]::ListVisibleTopWindows()
  foreach ($h in $all) {
    if ((Get-WindowProcessName -Hwnd $h) -eq 'Antigravity IDE') {
      $rect = New-Object AgyWin32+RECT
      if ([AgyWin32]::GetWindowRect([IntPtr]$h, [ref]$rect)) {
        $w = $rect.Right - $rect.Left
        if ($w -ge 400) {
          return $h
        }
      }
    }
  }
  return 0
}

function Get-RightHalfBounds {
  param([long]$TargetIdeHwnd)
  $wa = $null
  if ($TargetIdeHwnd -gt 0 -and [AgyWin32]::IsWindow([IntPtr]$TargetIdeHwnd)) {
    $rect = New-Object AgyWin32+RECT
    [void][AgyWin32]::GetWindowRect([IntPtr]$TargetIdeHwnd, [ref]$rect)
    $wa = [System.Windows.Forms.Screen]::FromHandle([IntPtr]$TargetIdeHwnd).WorkingArea

    $left = [Math]::Max($rect.Left, $wa.Left)
    $top = [Math]::Max($rect.Top, $wa.Top)
    $right = [Math]::Min($rect.Right, $wa.Right)
    $bottom = [Math]::Min($rect.Bottom, $wa.Bottom)
    $ideW = $right - $left
    $ideH = $bottom - $top

    if ($ideW -ge 800 -and $ideH -ge 400) {
      $keepLeft = [Math]::Max(420, [int][Math]::Round($ideW * 0.45))
      $x = $left + $keepLeft
      $w = [Math]::Max(460, ($right - $x) - 10)
      if ($x + $w -gt $wa.Right - 6) {
        $x = [Math]::Max($wa.Left + 420, $wa.Right - $w - 10)
      }
      $y = $top + 42
      $h = [Math]::Max(360, $ideH - 72)
      return @{ x = $x; y = $y; w = $w; h = $h }
    }
  }

  if (-not $wa) {
    $wa = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
  }
  $w = [Math]::Max(460, [int][Math]::Round($wa.Width * 0.48))
  $x = $wa.Right - $w - 16
  $y = $wa.Top + 42
  $h = [Math]::Max(400, $wa.Height - 76)
  return @{ x = $x; y = $y; w = $w; h = $h }
}

function Focus-IdeWindow {
  param([long]$TargetIdeHwnd)
  if ($TargetIdeHwnd -le 0 -or -not [AgyWin32]::IsWindow([IntPtr]$TargetIdeHwnd)) {
    return $false
  }
  if ((Get-WindowProcessName -Hwnd $TargetIdeHwnd) -ne 'Antigravity IDE') {
    return $false
  }
  $ptr = [IntPtr]$TargetIdeHwnd
  if ([AgyWin32]::IsIconic($ptr)) {
    [void][AgyWin32]::ShowWindow($ptr, 9)
  }
  $fg = [AgyWin32]::GetForegroundWindow()
  [uint32]$fgPid = 0
  $fgTid = if ($fg -ne [IntPtr]::Zero) { [AgyWin32]::GetWindowThreadProcessId($fg, [ref]$fgPid) } else { [uint32]0 }
  $curTid = [AgyWin32]::GetCurrentThreadId()
  $attached = $false
  if ($fgTid -ne 0 -and $fgTid -ne $curTid) {
    $attached = [AgyWin32]::AttachThreadInput($curTid, $fgTid, $true)
  }
  try {
    [void][AgyWin32]::BringWindowToTop($ptr)
    [void][AgyWin32]::SetForegroundWindow($ptr)
  } finally {
    if ($attached) {
      [void][AgyWin32]::AttachThreadInput($curTid, $fgTid, $false)
    }
  }
  return $true
}

if ($Action -eq 'selftest') {
  $ide = Find-IdeWindow
  $bounds = Get-RightHalfBounds -TargetIdeHwnd $ide
  @{
    ok = $true
    action = 'selftest'
    ideHwnd = $ide
    rect = $bounds
  } | ConvertTo-Json -Compress
  exit 0
}

if ($Action -eq 'close') {
  $closed = $false
  if ($MiniHwnd -gt 0 -and [AgyWin32]::IsWindow([IntPtr]$MiniHwnd)) {
    if ((Get-WindowProcessName -Hwnd $MiniHwnd) -eq 'chrome') {
      $closed = [AgyWin32]::PostMessage([IntPtr]$MiniHwnd, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)
    }
  }
  $focused = $false
  if ($IdeHwnd -gt 0) {
    Start-Sleep -Milliseconds 120
    $focused = Focus-IdeWindow -TargetIdeHwnd $IdeHwnd
  }
  @{
    ok = $true
    action = 'close'
    closed = $closed
    focused = $focused
  } | ConvertTo-Json -Compress
  exit 0
}

if ($Action -eq 'open') {
  if (-not $ChromeExe -or -not (Test-Path -LiteralPath $ChromeExe)) {
    @{ ok = $false; error = 'Chrome executable not found' } | ConvertTo-Json -Compress
    exit 1
  }
  if (-not $ProfileDir -or $ProfileDir -match '["\r\n\t]') {
    @{ ok = $false; error = 'Invalid ProfileDir' } | ConvertTo-Json -Compress
    exit 1
  }

  $ide = Find-IdeWindow
  $bounds = Get-RightHalfBounds -TargetIdeHwnd $ide
  $x = [int]$bounds.x
  $y = [int]$bounds.y
  $w = [int]$bounds.w
  $h = [int]$bounds.h

  $beforeSet = New-Object 'System.Collections.Generic.HashSet[long]'
  foreach ($hwnd in [AgyWin32]::ListVisibleTopWindows()) {
    if ((Get-WindowProcessName -Hwnd $hwnd) -eq 'chrome') {
      [void]$beforeSet.Add($hwnd)
    }
  }

  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $ChromeExe
  $psi.Arguments = "--profile-directory=`"$ProfileDir`" --new-window --window-position=$x,$y --window-size=$w,$h `"about:blank`""
  $psi.UseShellExecute = $false
  [void][System.Diagnostics.Process]::Start($psi)

  $miniHwndFound = 0
  $deadline = (Get-Date).AddMilliseconds(4500)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Milliseconds 80
    foreach ($hwnd in [AgyWin32]::ListVisibleTopWindows()) {
      if ($beforeSet.Contains($hwnd)) { continue }
      if ((Get-WindowProcessName -Hwnd $hwnd) -ne 'chrome') { continue }
      $r = New-Object AgyWin32+RECT
      if ([AgyWin32]::GetWindowRect([IntPtr]$hwnd, [ref]$r)) {
        if (($r.Right - $r.Left) -ge 200 -and ($r.Bottom - $r.Top) -ge 150) {
          $miniHwndFound = $hwnd
          break
        }
      }
    }
    if ($miniHwndFound -gt 0) { break }
  }

  if ($miniHwndFound -gt 0) {
    $ptr = [IntPtr]$miniHwndFound
    [void][AgyWin32]::ShowWindow($ptr, 9)
    [void][AgyWin32]::SetWindowPos($ptr, [IntPtr]::Zero, $x, $y, $w, $h, 0x0040)
    Start-Sleep -Milliseconds 120
    [void][AgyWin32]::SetWindowPos($ptr, [IntPtr]::Zero, $x, $y, $w, $h, 0x0040)
  }

  @{
    ok = $true
    action = 'open'
    miniHwnd = $miniHwndFound
    ideHwnd = $ide
    rect = $bounds
  } | ConvertTo-Json -Compress
  exit 0
}
