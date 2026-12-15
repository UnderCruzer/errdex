// README용 실행 화면 생성기 (개발용, npm 패키지에는 포함되지 않음)
//   node scripts/screenshots.mjs
// 실제 명령을 가상 터미널(script)에서 실행해 ANSI 출력을 받고,
// HTML 터미널 창으로 옮긴 뒤 headless Chrome으로 PNG를 찍는다.
// 실제 ~/.errdex 는 건드리지 않는다 (임시 ERRDEX_HOME 사용).
import { execFileSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, symlinkSync, rmSync, openSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'docs', 'screenshots');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const COLS = 100;

const work = mkdtempSync(join(tmpdir(), 'errdex-shots-'));
const dexHome = join(work, 'dex');
const binDir = join(work, 'bin');
const appDir = join(work, 'my-app');
mkdirSync(binDir);
mkdirSync(appDir);
symlinkSync(join(ROOT, 'bin', 'errdex.js'), join(binDir, 'errdex'));
const env = { ...process.env, ERRDEX_HOME: dexHome, PATH: `${binDir}:${process.env.PATH}` };
delete env.NO_COLOR;
delete env.FORCE_COLOR;

// ── 예시 도감 (데모용) ──────────────────────────────────
const DAY = 86400e3;
const now = Date.now();
const H = homedir();
const seed = [
  ['js:TypeError', 23, 92, 'npm run dev', 'web-shop', "TypeError: Cannot read properties of undefined (reading 'map')"],
  ['ts:TS2322', 17, 65, 'npx tsc --noEmit', 'web-shop', "src/cart.ts(42,7): error TS2322: Type 'string' is not assignable to type 'number'."],
  ['py:TypeError', 14, 40, 'python3 train.py', 'ml-playground', "TypeError: unsupported operand type(s) for +: 'int' and 'str'"],
  ['errno:EADDRINUSE', 12, 70, 'npm run dev', 'web-shop', 'Error: listen EADDRINUSE: address already in use :::3000'],
  ['py:ModuleNotFoundError', 11, 60, 'python3 -m app', 'ml-playground', "ModuleNotFoundError: No module named 'numpy'"],
  ['ts:TS2339', 10, 64, 'npx tsc --noEmit', 'web-shop', "src/api.ts(8,12): error TS2339: Property 'data' does not exist on type 'Response'."],
  ['py:KeyError', 9, 35, 'python3 train.py', 'ml-playground', "KeyError: 'label'"],
  ['sh:command-not-found', 9, 101, 'pyhton3 app.py', 'ml-playground', 'zsh: command not found: pyhton3'],
  ['errno:ENOENT', 8, 85, 'node scripts/seed.js', 'web-shop', "Error: ENOENT: no such file or directory, open 'data/seed.json'"],
  ['js:MODULE_NOT_FOUND', 7, 88, 'node server.js', 'web-shop', "Error: Cannot find module 'express'"],
  ['py:KeyboardInterrupt', 6, 20, 'python3 train.py', 'ml-playground', 'KeyboardInterrupt'],
  ['ts:TS2532', 6, 50, 'npx tsc --noEmit', 'web-shop', "src/user.ts(3,10): error TS2532: Object is possibly 'undefined'."],
  ['js:ReferenceError', 5, 80, 'node server.js', 'web-shop', 'ReferenceError: process is not defined'],
  ['rust:E0382', 5, 15, 'cargo build', 'rusty-cli', 'error[E0382]: borrow of moved value: `config`'],
  ['git:push-rejected', 5, 22, 'git push', 'web-shop', ' ! [rejected]        main -> main (fetch first)'],
  ['errno:ECONNREFUSED', 4, 30, 'npm test', 'web-shop', 'Error: connect ECONNREFUSED 127.0.0.1:5432'],
  ['git:not-a-repo', 4, 100, 'git status', '', 'fatal: not a git repository (or any of the parent directories): .git'],
  ['docker:daemon-not-running', 4, 33, 'docker compose up', 'web-shop', 'Cannot connect to the Docker daemon at unix:///var/run/docker.sock.'],
  ['py:IndentationError', 3, 58, 'python3 app.py', 'ml-playground', 'IndentationError: unexpected indent'],
  ['rust:E0502', 3, 14, 'cargo build', 'rusty-cli', 'error[E0502]: cannot borrow `v` as mutable because it is also borrowed as immutable'],
  ['git:merge-conflict', 3, 25, 'git merge feature/cart', 'web-shop', 'CONFLICT (content): Merge conflict in src/cart.ts'],
  ['npm:ERESOLVE', 3, 45, 'npm install', 'web-shop', 'npm error code ERESOLVE'],
  ['py:JSONDecodeError', 2, 5, 'python3 fetch.py', 'ml-playground', 'json.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0)'],
  ['js:UnhandledPromiseRejection', 2, 12, 'node worker.js', 'web-shop', 'UnhandledPromiseRejection: This error originated either by throwing inside of an async function'],
];
const iso = (daysAgo) => new Date(now - daysAgo * DAY).toISOString();
const dex = { version: 1, createdAt: iso(110), caught: {}, unknown: {} };
for (const [id, count, days, command, proj, example] of seed) {
  dex.caught[id] = {
    firstSeen: iso(days), lastSeen: iso(Math.max(0.2, days / 7)), count,
    firstCommand: command, cwd: proj ? join(H, 'projects', proj) : H, example,
  };
}
dex.unknown['rust:E0599'] = {
  name: 'E0599', lang: 'Rust', firstSeen: iso(13), lastSeen: iso(2), count: 2,
  firstCommand: 'cargo build', cwd: join(H, 'projects', 'rusty-cli'), example: 'error[E0599]: no method named `len` found for enum `Option`',
};
mkdirSync(dexHome, { recursive: true });
writeFileSync(join(dexHome, 'dex.json'), JSON.stringify(dex, null, 2));

// 전설 장면용: 서로 무관한 역사를 가진 두 git 저장소
const git = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: 'ignore', env: { ...env, GIT_AUTHOR_NAME: 'demo', GIT_AUTHOR_EMAIL: 'demo@example.com', GIT_COMMITTER_NAME: 'demo', GIT_COMMITTER_EMAIL: 'demo@example.com' } });
const other = join(work, 'other');
mkdirSync(other);
for (const dir of [appDir, other]) {
  git(dir, 'init', '-q', '-b', 'main');
  writeFileSync(join(dir, 'README.md'), dir);
  git(dir, 'add', '.');
  git(dir, 'commit', '-q', '-m', 'init');
}
git(appDir, 'remote', 'add', 'origin', '../other'); // 상대 경로라 출력에 임시 폴더가 드러나지 않는다
git(appDir, 'config', 'pull.rebase', 'false');

// ── 가상 터미널에서 실행 ─────────────────────────────────
function tty(cmd) {
  const raw = execFileSync('script', ['-q', '/dev/null', 'sh', '-c', `stty cols ${COLS} rows 60; ${cmd}`], {
    cwd: appDir, env, stdio: [openSync('/dev/null', 'r'), 'pipe', 'pipe'], encoding: 'utf8',
  }).toString();
  return raw.replace(/\^D\x08\x08/g, '').replace(/\r/g, '').replace(/^\n+/, '').replace(/\n+$/, '');
}
const q = (s) => `'${s.replace(/'/g, `'\\''`)}'`;
function scene(...steps) {
  return steps.map(([shown, real]) => ({ shown, out: tty(`${real ?? shown} || true`) }));
}

const scenes = {
  discover: scene(
    ['errdex run -- python3 -c "1/0"'],
    ['errdex run -- python3 -c "1/0"'],
  ),
  legendary: scene(['errdex run -- git pull origin main']),
  dex: scene(['errdex']),
  show: scene(['errdex show 4']),
  stats: scene(['errdex stats']),
  newjs: scene([`errdex run -- node -e ${q('JSON.parse("<html>")')}`]),
};

// ── ANSI → HTML ──────────────────────────────────────────
const PALETTE = ['#1d1f21', '#ff6b6b', '#7ee787', '#f2cc60', '#6cb6ff', '#d2a8ff', '#76e3ea', '#e6edf3'];
const BRIGHT = ['#8b949e', '#ff8b8b', '#a5f0b0', '#f8dd8a', '#9ccfff', '#e2c5ff', '#a3f0f5', '#ffffff'];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const WIDE = /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]|\p{Extended_Pictographic}/u;

function ansiToHtml(text) {
  let st = { b: 0, d: 0, i: 0, fg: null };
  let html = '';
  for (const part of text.split(/(\x1b\[[0-9;]*m)/)) {
    const m = part.match(/^\x1b\[([0-9;]*)m$/);
    if (m) {
      const codes = (m[1] || '0').split(';').map(Number);
      for (let k = 0; k < codes.length; k++) {
        const c = codes[k];
        if (c === 0) st = { b: 0, d: 0, i: 0, fg: null };
        else if (c === 1) st.b = 1;
        else if (c === 2) st.d = 1;
        else if (c === 3) st.i = 1;
        else if (c === 22) st.b = st.d = 0;
        else if (c === 23) st.i = 0;
        else if (c >= 30 && c <= 37) st.fg = PALETTE[c - 30];
        else if (c >= 90 && c <= 97) st.fg = BRIGHT[c - 90];
        else if (c === 39) st.fg = null;
        else if (c === 38 && codes[k + 1] === 5) { const n = codes[k + 2]; st.fg = n < 8 ? PALETTE[n] : n < 16 ? BRIGHT[n - 8] : null; k += 2; }
      }
      continue;
    }
    const clean = part.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
    if (!clean) continue;
    let body = '';
    // 한글은 낱자마다 칸을 나누면 자간이 벌어지므로, 연속된 한글을 한 덩어리(글자수×2칸)로 묶는다.
    for (const tok of clean.replace(/\uFE0F/g, '').match(/[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]+|[^]/gu) ?? []) {
      if (/^[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/.test(tok)) body += `${[...tok].map((ch) => `<span class="w h"><i>${esc(ch)}</i></span>`).join('')}`;
      else body += WIDE.test(tok) ? `<span class="w" style="width:2ch;text-align:center">${esc(tok)}</span>` : esc(tok);
    }
    const style = [
      st.fg && `color:${st.fg}`, st.b && 'font-weight:700', st.d && 'opacity:.6', st.i && 'font-style:italic',
    ].filter(Boolean).join(';');
    html += style ? `<span style="${style}">${body}</span>` : body;
  }
  return html;
}

function page(steps, title) {
  const body = steps
    .map(({ shown, out }) => `<span class="ps">~/my-app</span> <span class="dollar">$</span> <span class="cmd">${esc(shown)}</span>\n${ansiToHtml(out)}`)
    .join('\n\n');
  const lines = body.split('\n').length;
  return {
    lines,
    html: `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;background:transparent}
.win{margin:24px;background:#0d1117;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.35);border:1px solid #30363d;overflow:hidden;width:${COLS + 4}ch;font:15px/1.45 "SF Mono",Menlo,"Apple SD Gothic Neo",monospace}
.bar{height:34px;background:#161b22;display:flex;align-items:center;padding:0 14px;gap:8px;border-bottom:1px solid #30363d}
.dot{width:12px;height:12px;border-radius:50%}.t{flex:1;text-align:center;color:#8b949e;font-size:13px;margin-right:52px;font-family:-apple-system,"Apple SD Gothic Neo",sans-serif}
pre{margin:0;padding:16px 2ch 20px;color:#e6edf3;font:inherit;white-space:pre}
.w{display:inline-block;white-space:pre}.h{width:2ch;text-align:center}.h i{font-style:inherit;font-size:1.13em;line-height:1}
.ps{color:#6cb6ff}.dollar{color:#8b949e}.cmd{color:#e6edf3;font-weight:700}
</style><div class="win"><div class="bar"><span class="dot" style="background:#ff5f57"></span><span class="dot" style="background:#febc2e"></span><span class="dot" style="background:#28c840"></span><span class="t">${esc(title)}</span></div><pre>${body}</pre></div>`,
  };
}

mkdirSync(OUT, { recursive: true });
const profile = join(work, 'chrome-profile');
for (const [name, steps] of Object.entries(scenes)) {
  const { html, lines } = page(steps, 'errdex — zsh');
  const file = join(work, `${name}.html`);
  writeFileSync(file, html);
  const width = Math.ceil((COLS + 4) * 9.03) + 48;
  const height = Math.ceil(lines * 15 * 1.45 + 34 + 36 + 48 + 4);
  execFileSync(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${profile}`,
    '--force-device-scale-factor=2', '--default-background-color=00000000',
    `--window-size=${width},${height}`, `--screenshot=${join(OUT, `${name}.png`)}`, `file://${file}`,
  ], { stdio: 'ignore' });
  console.log(`✔ docs/screenshots/${name}.png (${lines} lines)`);
}
// ── 웹 도감 (errdex ui) ──────────────────────────────────
process.env.ERRDEX_HOME = dexHome;
{ // 장면 실행으로 기록된 임시 폴더 경로를 데모용 경로로 바꾼다
  const f = join(dexHome, 'dex.json');
  const d = JSON.parse(readFileSync(f, 'utf8'));
  for (const e of [...Object.values(d.caught), ...Object.values(d.unknown)]) {
    if (e.cwd && e.cwd.includes('errdex-shots-')) e.cwd = join(H, 'projects', 'my-app');
  }
  writeFileSync(f, JSON.stringify(d, null, 2));
}
const { createDexServer, listen } = await import('../src/web.js');
const server = createDexServer();
const port = await listen(server, 0);
const webShots = [
  ['web', '/', 1440, 1500],
  ['web-detail', '/#no-77', 1440, 1000],
];
for (const [name, path, w, h] of webShots) {
  await promisify(execFile)(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${profile}`,
    '--force-device-scale-factor=1.5', '--virtual-time-budget=4000',
    `--window-size=${w},${h}`, `--screenshot=${join(OUT, `${name}.png`)}`, `http://localhost:${port}${path}`,
  ]);
  console.log(`✔ docs/screenshots/${name}.png`);
}
server.close();

if (!process.env.KEEP) rmSync(work, { recursive: true, force: true });
else console.log('작업 폴더:', work);
