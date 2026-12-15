// errdex 데스크톱 앱
// - 창: errdex 웹 도감(src/web.js + ui.html)을 그대로 띄운다. 서버는 127.0.0.1 임의 포트.
// - 메뉴바/트레이: 수집률 표시, 메뉴
// - 알림: ~/.errdex/dex.json 이 바뀌면 새로 잡은 종을 앱이 직접 알린다
// - 터미널 명령 설치: 앱에 내장된 CLI를 errdex 명령으로 연결 (Node 설치 불필요)
import { app, BrowserWindow, Tray, Menu, Notification, dialog, nativeImage, shell } from 'electron';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import updaterPkg from 'electron-updater';

const { autoUpdater } = updaterPkg;
const REPO_URL = 'https://github.com/UnderCruzer/errdex';

const run = promisify(execFile);
const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = app.isPackaged ? join(process.resourcesPath, 'errdex') : join(HERE, 'errdex');
const ASSETS = join(HERE, 'assets');
const isMac = process.platform === 'darwin';
const isWin = process.platform === 'win32';

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

const cli = async (p) => import(pathToFileURL(join(CLI, p)).href);
const { createDexServer, listen } = await cli('src/web.js');
const { load, dexDir } = await cli('src/store.js');
const { SPECIES, TOTAL, byId, formatNo } = await cli('src/species.js');

// ── 설정 ─────────────────────────────────────────────────
const SETTINGS = join(app.getPath('userData'), 'settings.json');
const settings = { notify: true, cliPrompted: false, autoUpdate: true, notifiedVersion: null };
try { Object.assign(settings, JSON.parse(fs.readFileSync(SETTINGS, 'utf8'))); } catch { /* 첫 실행 */ }
const saveSettings = () => {
  fs.mkdirSync(dirname(SETTINGS), { recursive: true });
  fs.writeFileSync(SETTINGS, JSON.stringify(settings, null, 2));
};

let win = null;
let tray = null;
let url = null;
let quitting = false;
let known = null; // 지금까지 본 종 id 집합 (알림 비교용)
let lastStats = { caught: 0, encounters: 0 };

// ── 도감 상태 ────────────────────────────────────────────
function snapshot() {
  const dex = load();
  const ids = new Set([...Object.keys(dex.caught).filter((id) => byId.has(id)), ...Object.keys(dex.unknown)]);
  const caught = SPECIES.filter((s) => dex.caught[s.id]).length;
  const encounters = [...Object.values(dex.caught), ...Object.values(dex.unknown)].reduce((n, e) => n + e.count, 0);
  return { dex, ids, caught, encounters };
}

function refresh() {
  let snap;
  try { snap = snapshot(); } catch { return; }
  if (known && settings.notify) {
    const fresh = [...snap.ids].filter((id) => !known.has(id));
    fresh.slice(0, 3).forEach((id) => notifyCatch(id, snap));
    if (fresh.length > 3) {
      new Notification({ title: `✨ 그 외 ${fresh.length - 3}종 더 발견!`, body: `도감 ${snap.caught}/${TOTAL}` }).show();
    }
  }
  known = snap.ids;
  lastStats = { caught: snap.caught, encounters: snap.encounters };
  updateTray();
}

function notifyCatch(id, snap) {
  const sp = byId.get(id);
  const u = snap.dex.unknown[id];
  const n = new Notification({
    title: sp ? (sp.rarity === 5 ? '🌟 전설의 에러 출현!' : '✨ 새로운 에러 발견!') : '❓ 미기록종 발견!',
    subtitle: sp ? `${formatNo(sp.no)} ${sp.name} · ${sp.lang}` : `${u?.name ?? id} · ${u?.lang ?? ''}`,
    body: sp ? `${sp.desc} (${snap.caught}/${TOTAL})` : '도감 외 기록에 남겨두었습니다.',
    icon: isWin ? join(ASSETS, 'icon-256.png') : undefined,
    silent: false,
  });
  n.on('click', () => showWindow(sp ? `#no-${sp.no}` : null));
  n.show();
}

function watchDex() {
  const dir = dexDir();
  fs.mkdirSync(dir, { recursive: true });
  let timer = null;
  const kick = () => { clearTimeout(timer); timer = setTimeout(refresh, 300); };
  try {
    fs.watch(dir, (_, file) => { if (!file || String(file).startsWith('dex.json')) kick(); });
  } catch { /* 감시가 안 되는 환경이면 아래 주기 확인으로 충분 */ }
  setInterval(refresh, 5000);
}

// CLI 가 알림을 중복으로 띄우지 않도록 앱이 켜져 있음을 알린다
const APP_FLAG = () => join(dexDir(), 'app.json');
function markRunning() {
  try { fs.writeFileSync(APP_FLAG(), JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() })); } catch { /* 무시 */ }
}
function unmarkRunning() {
  try {
    const { pid } = JSON.parse(fs.readFileSync(APP_FLAG(), 'utf8'));
    if (pid === process.pid) fs.rmSync(APP_FLAG());
  } catch { /* 무시 */ }
}

// ── 창 ───────────────────────────────────────────────────
function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 720, minHeight: 520,
    title: 'errdex', backgroundColor: '#0b0e14', show: false,
    icon: isMac ? undefined : join(ASSETS, 'icon-256.png'),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.loadURL(url);
  // 도감 밖으로 나가는 탐색은 막고, 외부 링크는 기본 브라우저로
  win.webContents.on('will-navigate', (e, target) => { if (!target.startsWith(url)) { e.preventDefault(); shell.openExternal(target); } });
  win.webContents.setWindowOpenHandler(({ url: target }) => { shell.openExternal(target); return { action: 'deny' }; });
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault(); // 창을 닫아도 메뉴바/트레이에 남아 알림을 계속 받는다
    win.hide();
    if (isMac) app.dock?.hide();
  });
}

function showWindow(hash) {
  if (!win || win.isDestroyed()) createWindow();
  if (isMac) app.dock?.show();
  const reveal = () => {
    win.show();
    win.focus();
    if (hash) win.webContents.executeJavaScript(`location.hash = ${JSON.stringify(hash)}`).catch(() => {});
  };
  if (win.webContents.isLoading()) win.webContents.once('did-finish-load', reveal);
  else reveal();
}

// ── 터미널 명령 설치 ─────────────────────────────────────
const MARK = 'errdex-app-launcher';
function cliTarget() {
  if (isWin) return join(process.env.LOCALAPPDATA || join(os.homedir(), 'AppData', 'Local'), 'errdex', 'bin', 'errdex.cmd');
  if (isMac) return '/usr/local/bin/errdex';
  return join(os.homedir(), '.local', 'bin', 'errdex');
}
function launcherScript() {
  const entry = join(CLI, 'bin', 'errdex.js');
  if (isWin) {
    return `@echo off\r\nrem ${MARK}\r\nset ELECTRON_RUN_AS_NODE=1\r\n"${process.execPath}" "${entry}" %*\r\n`;
  }
  const q = (s) => `'${s.replace(/'/g, `'\\''`)}'`;
  return `#!/bin/sh\n# ${MARK}: errdex 데스크톱 앱에 내장된 CLI를 실행합니다\nELECTRON_RUN_AS_NODE=1 exec ${q(process.execPath)} ${q(entry)} "$@"\n`;
}
const cliInstalled = () => {
  try { return fs.readFileSync(cliTarget(), 'utf8').includes(MARK); } catch { return false; }
};

async function installCli() {
  const target = cliTarget();
  let existing = null;
  try { existing = fs.readFileSync(target, 'utf8'); } catch { /* 없음 */ }
  if (existing !== null && !existing.includes(MARK)) {
    const { response } = await dialog.showMessageBox({
      type: 'question', buttons: ['덮어쓰기', '취소'], defaultId: 1, cancelId: 1,
      message: `${target} 에 이미 다른 errdex가 있습니다.`,
      detail: 'npm으로 설치한 errdex일 수 있습니다. 앱에 내장된 errdex로 바꿀까요?',
    });
    if (response !== 0) return;
  }
  const script = launcherScript();
  try {
    if (isWin) {
      fs.mkdirSync(dirname(target), { recursive: true });
      fs.writeFileSync(target, script);
      const dir = dirname(target).replace(/'/g, "''");
      await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
        `$d='${dir}'; $p=[Environment]::GetEnvironmentVariable('Path','User'); if (-not $p) { $p='' }; ` +
        `if (-not (($p -split ';') -contains $d)) { [Environment]::SetEnvironmentVariable('Path', (($p.TrimEnd(';') + ';' + $d).TrimStart(';')), 'User') }`]);
    } else {
      try {
        fs.mkdirSync(dirname(target), { recursive: true });
        fs.writeFileSync(target, script, { mode: 0o755 });
        fs.chmodSync(target, 0o755);
      } catch (e) {
        if (!isMac || !['EACCES', 'EPERM'].includes(e.code)) throw e;
        // /usr/local/bin 은 관리자 권한이 필요할 수 있다: macOS 암호 창으로 요청
        const tmp = join(os.tmpdir(), `errdex-launcher-${process.pid}`);
        fs.writeFileSync(tmp, script, { mode: 0o755 });
        const aq = (s) => '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
        const sh = `mkdir -p /usr/local/bin && cp '${tmp}' '${target}' && chmod 755 '${target}'`;
        await run('osascript', ['-e', `do shell script ${aq(sh)} with prompt ${aq('errdex 터미널 명령을 /usr/local/bin 에 설치합니다.')} with administrator privileges`]);
        fs.rmSync(tmp, { force: true });
      }
    }
    settings.cliPrompted = true;
    saveSettings();
    updateTray();
    await dialog.showMessageBox({
      type: 'info', message: '터미널 명령을 설치했습니다 🎉',
      detail: `${target}\n\n터미널을 새로 열고 이렇게 첫 에러를 잡아보세요:\n\n  errdex run -- python3 -c "1/0"\n\n팁: alias e='errdex run' 을 셸 설정에 추가하면 더 편합니다.`,
    });
  } catch (e) {
    if (/User canceled|-128/.test(String(e.message))) return;
    dialog.showErrorBox('설치하지 못했습니다', String(e.message || e));
  }
}

async function firstRunPrompt() {
  if (settings.cliPrompted || cliInstalled()) return;
  settings.cliPrompted = true;
  saveSettings();
  const { response } = await dialog.showMessageBox({
    type: 'question', buttons: ['설치', '나중에'], defaultId: 0, cancelId: 1,
    message: 'errdex 터미널 명령을 설치할까요?',
    detail: '에러는 터미널에서 채집합니다. 명령을 errdex run 으로 감싸면 이 도감에 바로 등록됩니다.\n예) errdex run -- npm test\n\n나중에 메뉴바(트레이) 메뉴에서도 설치할 수 있습니다.',
  });
  if (response === 0) installCli();
}

// ── 자동 업데이트 ────────────────────────────────────────
// Windows: 백그라운드로 내려받고, 재시작하면 설치된다.
// macOS: 자동 설치(Squirrel.Mac)는 유료 Apple 개발자 서명이 있어야 동작한다.
//        서명 전까지는 새 버전을 감지해 알리고 다운로드 페이지를 연다.
const update = { state: 'idle', version: null, percent: 0, manual: false };
const canAutoInstall = !isMac;
const releasePage = (v) => `${REPO_URL}/releases/tag/v${v}`;

async function setupUpdater() {
  if (!app.isPackaged) {
    if (!process.env.ERRDEX_UPDATE_TEST) return; // 개발 중에는 테스트할 때만
    autoUpdater.forceDevUpdateConfig = true;
    autoUpdater.updateConfigPath = join(HERE, 'dev-app-update.yml');
    if (process.env.ERRDEX_UPDATE_TEST_VERSION) {
      const { SemVer } = (await import('semver')).default;
      autoUpdater.currentVersion = new SemVer(process.env.ERRDEX_UPDATE_TEST_VERSION);
    }
  }
  autoUpdater.autoDownload = canAutoInstall;
  autoUpdater.autoInstallOnAppQuit = canAutoInstall;
  autoUpdater.logger = { info() {}, warn() {}, debug() {}, error: (e) => console.error('[updater]', e) };

  autoUpdater.on('checking-for-update', () => { update.state = 'checking'; updateTray(); });
  autoUpdater.on('update-not-available', (info) => {
    update.state = 'latest';
    updateTray();
    if (update.manual) dialog.showMessageBox({ type: 'info', message: '최신 버전입니다 ✨', detail: `errdex v${app.getVersion()} 을(를) 쓰고 있습니다.` });
  });
  autoUpdater.on('update-available', async (info) => {
    update.version = info.version;
    update.state = canAutoInstall ? 'downloading' : 'available';
    updateTray();
    if (canAutoInstall) return; // 다 받으면 update-downloaded 에서 알린다
    const first = settings.notifiedVersion !== info.version;
    if (first || update.manual) {
      settings.notifiedVersion = info.version;
      saveSettings();
      const n = new Notification({ title: `⬆️ errdex v${info.version} 이(가) 나왔습니다`, body: '눌러서 다운로드 페이지 열기' });
      n.on('click', () => shell.openExternal(releasePage(info.version)));
      n.show();
      const { response } = await dialog.showMessageBox({
        type: 'info', buttons: ['다운로드 페이지 열기', '나중에'], defaultId: 0, cancelId: 1,
        message: `새 버전 v${info.version} 이(가) 나왔습니다`,
        detail: `지금 버전: v${app.getVersion()}\n\n새 dmg를 받아 Applications 폴더에 덮어쓰면 됩니다. 도감 기록은 그대로 유지됩니다.`,
      });
      if (response === 0) shell.openExternal(releasePage(info.version));
    }
  });
  autoUpdater.on('download-progress', (p) => { update.percent = Math.floor(p.percent); updateTray(); });
  autoUpdater.on('update-downloaded', async (info) => {
    update.version = info.version;
    update.state = 'ready';
    updateTray();
    new Notification({ title: `🔄 errdex v${info.version} 준비 완료`, body: '재시작하면 설치됩니다. (종료할 때 자동으로 설치돼요)' }).show();
    const { response } = await dialog.showMessageBox({
      type: 'info', buttons: ['지금 재시작', '나중에'], defaultId: 0, cancelId: 1,
      message: `errdex v${info.version} 업데이트를 받았습니다`,
      detail: '지금 재시작해서 설치할까요? 나중에 앱을 종료할 때 자동으로 설치됩니다.',
    });
    if (response === 0) installUpdate();
  });
  autoUpdater.on('error', (e) => {
    update.state = 'error';
    updateTray();
    if (update.manual) dialog.showErrorBox('업데이트를 확인하지 못했습니다', String(e?.message || e));
  });

  setTimeout(() => settings.autoUpdate && checkUpdates(false), 10_000);
  setInterval(() => settings.autoUpdate && checkUpdates(false), 6 * 60 * 60 * 1000);
}

function checkUpdates(manual) {
  if (!app.isPackaged && !process.env.ERRDEX_UPDATE_TEST) {
    if (manual) dialog.showMessageBox({ type: 'info', message: '개발 모드에서는 업데이트를 확인하지 않습니다.' });
    return;
  }
  if (['checking', 'downloading'].includes(update.state)) return;
  update.manual = manual;
  autoUpdater.checkForUpdates().catch(() => {}); // 오류는 'error' 이벤트에서 처리
}

function installUpdate() {
  quitting = true;
  unmarkRunning();
  setImmediate(() => autoUpdater.quitAndInstall(false, true));
}

function updateMenuItem() {
  switch (update.state) {
    case 'available': return { label: `⬆️ v${update.version} 다운로드…`, click: () => shell.openExternal(releasePage(update.version)) };
    case 'downloading': return { label: `⬇️ v${update.version} 받는 중… ${update.percent}%`, enabled: false };
    case 'ready': return { label: `🔄 재시작하여 v${update.version} 설치`, click: installUpdate };
    case 'checking': return { label: '업데이트 확인 중…', enabled: false };
    default: return { label: '업데이트 확인…', click: () => checkUpdates(true) };
  }
}

// ── 메뉴바 / 트레이 ──────────────────────────────────────
const loginHidden = () => process.argv.includes('--hidden') || app.getLoginItemSettings().wasOpenedAtLogin;
function setLogin(on) {
  app.setLoginItemSettings({ openAtLogin: on, openAsHidden: true, args: isWin ? ['--hidden'] : [] });
  updateTray();
}

function trayMenu() {
  const pct = Math.floor((lastStats.caught / TOTAL) * 100);
  return Menu.buildFromTemplate([
    { label: `📕 ${lastStats.caught}/${TOTAL} 수집 (${pct}%) · 총 조우 ${lastStats.encounters}회`, enabled: false },
    { type: 'separator' },
    { label: '도감 열기', click: () => showWindow() },
    { label: cliInstalled() ? '터미널 명령 설치됨 ✓' : '터미널 명령 설치…', click: installCli },
    { type: 'separator' },
    { label: '새 에러 알림', type: 'checkbox', checked: settings.notify, click: (i) => { settings.notify = i.checked; saveSettings(); } },
    { label: '로그인 시 자동 실행', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (i) => setLogin(i.checked) },
    { type: 'separator' },
    updateMenuItem(),
    { label: '업데이트 자동 확인', type: 'checkbox', checked: settings.autoUpdate, click: (i) => { settings.autoUpdate = i.checked; saveSettings(); } },
    { type: 'separator' },
    { label: `GitHub · v${app.getVersion()}`, click: () => shell.openExternal(REPO_URL) },
    { label: 'errdex 종료', role: 'quit' },
  ]);
}

function createTray() {
  const img = isMac
    ? nativeImage.createFromPath(join(ASSETS, 'trayTemplate.png'))
    : nativeImage.createFromPath(join(ASSETS, 'tray-win.png'));
  if (isMac) img.setTemplateImage(true);
  tray = new Tray(img);
  tray.setToolTip('errdex · 에러 도감');
  if (!isMac) tray.on('click', () => (win?.isVisible() ? win.hide() : showWindow()));
  updateTray();
}

function updateTray() {
  if (!tray) return;
  if (isMac) tray.setTitle(` ${lastStats.caught}/${TOTAL}`, { fontType: 'monospacedDigit' });
  tray.setToolTip(`errdex · ${lastStats.caught}/${TOTAL} 수집`);
  tray.setContextMenu(trayMenu());
}

function appMenu() {
  const template = [
    ...(isMac ? [{
      label: app.name,
      submenu: [
        { role: 'about', label: 'errdex 정보' },
        { type: 'separator' },
        { label: '업데이트 확인…', click: () => checkUpdates(true) },
        { label: '터미널 명령 설치…', click: installCli },
        { type: 'separator' },
        { role: 'hide', label: 'errdex 가리기' },
        { role: 'hideOthers', label: '기타 가리기' },
        { type: 'separator' },
        { role: 'quit', label: 'errdex 종료' },
      ],
    }] : []),
    { role: 'editMenu', label: '편집' },
    { label: '보기', submenu: [{ role: 'reload', label: '새로고침' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { role: 'windowMenu', label: '윈도우' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ── 시작 ─────────────────────────────────────────────────
app.on('second-instance', () => showWindow());
app.on('activate', () => showWindow());
app.on('before-quit', () => { quitting = true; unmarkRunning(); });
app.on('window-all-closed', (e) => e.preventDefault?.());

app.whenReady().then(async () => {
  if (isWin) app.setAppUserModelId('io.github.undercruzer.errdex');
  if (isMac && !app.isPackaged) app.dock?.setIcon(join(HERE, 'build', 'icon.png'));
  app.setAboutPanelOptions({
    applicationName: 'errdex',
    applicationVersion: app.getVersion(),
    credits: '개발하면서 만나는 에러를 수집하는 에러 도감',
    website: 'https://github.com/UnderCruzer/errdex',
  });

  const server = createDexServer();
  const port = await listen(server, 0);
  url = `http://localhost:${port}/`;
  app.on('will-quit', () => server.close());

  appMenu();
  refresh();
  createTray();
  watchDex();
  markRunning();
  createWindow();
  if (loginHidden()) {
    if (isMac) app.dock?.hide();
  } else {
    showWindow();
    firstRunPrompt();
  }
  setupUpdater();
});
