'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');
const vscode = require('vscode');

const HELPER_SCRIPT = path.join(__dirname, 'chrome-window-helper.ps1');
const AUTH_WINDOW_TTL_MS = 10 * 60 * 1000;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatErr(err) {
  return err && err.message ? err.message : String(err);
}

function runWindowHelper(args) {
  return new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', HELPER_SCRIPT, ...args],
      { timeout: 10000, windowsHide: true },
      (err, stdout, stderr) => {
        const lines = String(stdout || '').trim().split(/\r?\n/).filter(Boolean);
        const lastLine = lines.length > 0 ? lines[lines.length - 1] : '';
        if (lastLine) {
          try {
            const parsed = JSON.parse(lastLine);
            resolve(parsed);
            return;
          } catch (_) {
            // 繼續走錯誤處理
          }
        }
        if (err) {
          reject(new Error(stderr ? String(stderr).trim() : formatErr(err)));
          return;
        }
        resolve({ ok: false });
      }
    );
  });
}

function findChromeExecutable() {
  const candidates = [
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe')
  ].filter(Boolean);

  for (const exePath of candidates) {
    try {
      if (fs.existsSync(exePath)) return exePath;
    } catch (_) {
      // 忽略檢查例外
    }
  }
  return '';
}

function sortProfileDirs(a, b) {
  if (a === 'Default') return -1;
  if (b === 'Default') return 1;
  const ma = /^Profile\s+(\d+)$/i.exec(a);
  const mb = /^Profile\s+(\d+)$/i.exec(b);
  if (ma && mb) return Number(ma[1]) - Number(mb[1]);
  if (ma) return -1;
  if (mb) return 1;
  return a.localeCompare(b);
}

function readChromeProfiles() {
  const localAppData = process.env.LOCALAPPDATA || '';
  if (!localAppData) return [];
  const localStatePath = path.join(localAppData, 'Google', 'Chrome', 'User Data', 'Local State');
  try {
    if (!fs.existsSync(localStatePath)) return [];
    const raw = fs.readFileSync(localStatePath, 'utf8');
    const json = JSON.parse(raw);
    const cache = json && json.profile && json.profile.info_cache;
    if (!cache || typeof cache !== 'object') return [];

    const dirs = Object.keys(cache).sort(sortProfileDirs).slice(0, 20);
    return dirs.map((dir, idx) => {
      const entry = cache[dir] || {};
      return {
        idx,
        dir,
        name: String(entry.name || dir).trim() || dir,
        email: String(entry.user_name || '').trim(),
        gaiaName: String(entry.gaia_name || '').trim()
      };
    });
  } catch (_) {
    return [];
  }
}

function launchChromeProfile(dir, allowedDirs) {
  if (!dir || !allowedDirs.has(dir)) {
    throw new Error(`找不到 Chrome 設定檔：${dir || '(空)'}`);
  }
  const chromeExe = findChromeExecutable();
  if (!chromeExe) {
    throw new Error('找不到 Google Chrome 執行檔');
  }
  const child = spawn(chromeExe, [`--profile-directory=${dir}`], {
    detached: true,
    stdio: 'ignore',
    windowsHide: false
  });
  child.unref();
}

function activate(context) {
  let isSwitching = false;
  let openCounter = 0;
  let activeAuthWindow = null;

  const createBridgeItem = (idSuffix, command, priority, initialText = '·') => {
    const item = vscode.window.createStatusBarItem(
      idSuffix,
      vscode.StatusBarAlignment.Right,
      priority
    );
    if (command) item.command = command;
    item.text = initialText;
    item.show();
    context.subscriptions.push(item);
    return item;
  };

  createBridgeItem('bridgeSwitch', 'agyAccountSwitcher.switchFlow', -9990);
  createBridgeItem('bridgeSignIn', 'agyAccountSwitcher.signIn', -9991);
  createBridgeItem('bridgeSignOut', 'agyAccountSwitcher.signOut', -9992);
  createBridgeItem('bridgeStatusMenu', 'agyAccountSwitcher.statusMenu', -9993);
  const bridgeOpenTrigger = createBridgeItem('bridgeOpenTrigger', 'agyAccountSwitcher.open', -9994);
  bridgeOpenTrigger.tooltip = 'agy-open-trigger:0';

  const chromeProfiles = readChromeProfiles();
  const allowedChromeDirs = new Set(chromeProfiles.map((p) => p.dir));
  const bridgeProfilesData = createBridgeItem('bridgeProfilesData', null, -9995);
  bridgeProfilesData.tooltip = `agy-chrome-profiles:${encodeURIComponent(JSON.stringify(chromeProfiles))}`;

  async function closeTrackedAuthWindow(refocusIde = true) {
    const tracked = activeAuthWindow;
    activeAuthWindow = null;
    if (!tracked) return;
    if (Date.now() - tracked.createdAt > AUTH_WINDOW_TTL_MS) return;
    try {
      await runWindowHelper([
        '-Action', 'close',
        '-MiniHwnd', String(tracked.miniHwnd || 0),
        '-IdeHwnd', refocusIde ? String(tracked.ideHwnd || 0) : '0'
      ]);
    } catch (_) {
      // 忽略關閉臨時視窗失敗
    }
  }

  async function openDockedAuthChrome(dir) {
    if (!dir || !allowedChromeDirs.has(dir)) {
      throw new Error(`找不到 Chrome 設定檔：${dir || '(空)'}`);
    }
    const chromeExe = findChromeExecutable();
    if (!chromeExe) {
      throw new Error('找不到 Google Chrome 執行檔');
    }
    if (activeAuthWindow && Date.now() - activeAuthWindow.createdAt <= AUTH_WINDOW_TTL_MS) {
      await closeTrackedAuthWindow(false);
    }
    const res = await runWindowHelper([
      '-Action', 'open',
      '-ChromeExe', chromeExe,
      '-ProfileDir', dir
    ]);
    if (res && res.ok) {
      activeAuthWindow = {
        miniHwnd: Number(res.miniHwnd || 0),
        ideHwnd: Number(res.ideHwnd || 0),
        dir,
        createdAt: Date.now()
      };
    }
  }

  chromeProfiles.forEach((p) => {
    const cmdId = `agyAccountSwitcher.openChromeProfile_${p.idx}`;
    context.subscriptions.push(
      vscode.commands.registerCommand(cmdId, () => {
        try {
          launchChromeProfile(p.dir, allowedChromeDirs);
        } catch (err) {
          vscode.window.showWarningMessage(`無法開啟 Chrome 設定檔（${formatErr(err)}）`);
        }
      })
    );
    createBridgeItem(`bridgeChrome_${p.idx}`, cmdId, -10000 - p.idx);

    const authCmdId = `agyAccountSwitcher.openChromeAuth_${p.idx}`;
    context.subscriptions.push(
      vscode.commands.registerCommand(authCmdId, async () => {
        try {
          await openDockedAuthChrome(p.dir);
        } catch (err) {
          vscode.window.showWarningMessage(`無法開啟並排 Chrome 視窗（${formatErr(err)}）`);
        }
      })
    );
    createBridgeItem(`bridgeChromeAuth_${p.idx}`, authCmdId, -10100 - p.idx);
  });

  context.subscriptions.push(
    vscode.commands.registerCommand('agyAccountSwitcher.finishAuthWindow', async () => {
      await closeTrackedAuthWindow(true);
    })
  );
  createBridgeItem('bridgeFinishAuth', 'agyAccountSwitcher.finishAuthWindow', -9996);

  context.subscriptions.push(
    vscode.commands.registerCommand('agyAccountSwitcher.cancelAuthTracking', () => {
      activeAuthWindow = null;
    })
  );
  createBridgeItem('bridgeCancelAuth', 'agyAccountSwitcher.cancelAuthTracking', -9997);

  async function focusAgentSignIn() {
    await vscode.commands.executeCommand('antigravity.signIn');
    try {
      await vscode.commands.executeCommand('antigravity.panel.focus');
    } catch (_) {
      // 忽略舊版無 panel.focus 指令
    }
  }

  context.subscriptions.push(
    vscode.commands.registerCommand('agyAccountSwitcher.switchFlow', async () => {
      if (isSwitching) return;
      isSwitching = true;
      try {
        await vscode.commands.executeCommand('antigravity.signOut');
        await delay(750);
        await focusAgentSignIn();
      } catch (err) {
        vscode.window.showWarningMessage(`切換 Google 帳號失敗（${formatErr(err)}）`);
      } finally {
        isSwitching = false;
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyAccountSwitcher.signIn', async () => {
      try {
        await focusAgentSignIn();
      } catch (err) {
        vscode.window.showWarningMessage(`無法啟動 Google 登入（${formatErr(err)}）`);
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyAccountSwitcher.signOut', async () => {
      try {
        await vscode.commands.executeCommand('antigravity.signOut');
      } catch (err) {
        vscode.window.showWarningMessage(`無法登出目前帳號（${formatErr(err)}）`);
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyAccountSwitcher.statusMenu', async () => {
      try {
        await vscode.commands.executeCommand('antigravity.statusMenu');
      } catch (err) {
        vscode.window.showWarningMessage(`無法開啟原生 Antigravity 選單（${formatErr(err)}）`);
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyAccountSwitcher.open', () => {
      openCounter += 1;
      bridgeOpenTrigger.tooltip = `agy-open-trigger:${openCounter}`;
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyAccountSwitcher.openChromeProfilePicker', async () => {
      const latestProfiles = readChromeProfiles();
      if (latestProfiles.length === 0) {
        vscode.window.showInformationMessage('未偵測到本機 Google Chrome 設定檔。');
        return;
      }
      const latestDirs = new Set(latestProfiles.map((p) => p.dir));
      const picked = await vscode.window.showQuickPick(
        latestProfiles.map((p) => ({
          label: `$(globe) ${p.name}`,
          description: p.email || p.dir,
          detail: p.gaiaName ? `${p.gaiaName} · ${p.dir}` : p.dir,
          dir: p.dir
        })),
        {
          title: '開啟 Google Chrome 設定檔',
          placeHolder: '選擇要喚起的 Chrome 設定檔視窗'
        }
      );
      if (picked && picked.dir) {
        try {
          launchChromeProfile(picked.dir, latestDirs);
        } catch (err) {
          vscode.window.showWarningMessage(`無法開啟 Chrome 設定檔（${formatErr(err)}）`);
        }
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyAccountSwitcher.quickPick', async () => {
      const picked = await vscode.window.showQuickPick(
        [
          {
            label: '$(arrow-swap) 切換其他 Google 帳號',
            description: '先登出目前帳號並開啟登入畫面',
            command: 'agyAccountSwitcher.switchFlow'
          },
          {
            label: '$(globe) 開啟指定 Chrome 設定檔',
            description: '依 Gmail 選擇並喚起對應 Chrome 視窗',
            command: 'agyAccountSwitcher.openChromeProfilePicker'
          },
          {
            label: '$(sign-in) 立即登入 Google',
            description: '開啟 Antigravity 登入畫面',
            command: 'agyAccountSwitcher.signIn'
          },
          {
            label: '$(sign-out) 登出目前帳號',
            description: '清除目前 Antigravity 登入工作階段',
            command: 'agyAccountSwitcher.signOut'
          },
          {
            label: '$(account) 開啟原生 Antigravity 選單',
            description: '顯示 Antigravity 狀態與帳號資訊',
            command: 'agyAccountSwitcher.statusMenu'
          }
        ],
        {
          title: 'Antigravity Google 帳號快速選單',
          placeHolder: '選擇要執行的帳號操作'
        }
      );
      if (picked && picked.command) {
        await vscode.commands.executeCommand(picked.command);
      }
    })
  );
}

function deactivate() {}

module.exports = {
  activate,
  deactivate
};
