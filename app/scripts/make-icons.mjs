// 앱 아이콘 생성기: SVG 원본 → Chrome headless 로 PNG 렌더 → sips 로 축소 (macOS)
//   node scripts/make-icons.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const work = mkdtempSync(join(tmpdir(), 'errdex-icons-'));

const star = (cx, cy, r, fill) => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
};
const sparkle = (cx, cy, s, fill) =>
  `<path transform="translate(${cx} ${cy}) scale(${s})" fill="${fill}" d="M0,-1 C0.14,-0.14 0.14,-0.14 1,0 C0.14,0.14 0.14,0.14 0,1 C-0.14,0.14 -0.14,0.14 -1,0 C-0.14,-0.14 -0.14,-0.14 0,-1Z"/>`;

export const APP_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ff7a5c"/><stop offset=".5" stop-color="#ec4250"/><stop offset="1" stop-color="#a51f3d"/>
  </linearGradient>
  <radialGradient id="shine" cx=".28" cy=".12" r=".85">
    <stop offset="0" stop-color="#fff" stop-opacity=".24"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="card" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fffbf4"/><stop offset="1" stop-color="#f4e5d0"/>
  </linearGradient>
  <linearGradient id="emblem" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ff5d5f"/><stop offset="1" stop-color="#d22c45"/>
  </linearGradient>
  <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="16" stdDeviation="20" flood-color="#000" flood-opacity=".30"/></filter>
  <filter id="cs" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#5c0b20" flood-opacity=".45"/></filter>
</defs>
<g filter="url(#sh)"><rect x="100" y="100" width="824" height="824" rx="186" fill="url(#bg)"/></g>
<rect x="100" y="100" width="824" height="824" rx="186" fill="url(#shine)"/>
<rect x="101.5" y="101.5" width="821" height="821" rx="184.5" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="3"/>

<g transform="rotate(-13 512 560)"><rect x="326" y="282" width="372" height="500" rx="46" fill="#ffc7b5" opacity=".55"/></g>
<g transform="rotate(9 512 560)"><rect x="326" y="282" width="372" height="500" rx="46" fill="#ffdccd" opacity=".75"/></g>
<g filter="url(#cs)"><rect x="326" y="268" width="372" height="510" rx="46" fill="url(#card)"/></g>

<text x="368" y="336" font-family="SF Mono, Menlo, monospace" font-weight="700" font-size="38" fill="#c6a283" letter-spacing="1">#404</text>
<circle cx="512" cy="500" r="118" fill="url(#emblem)"/>
<circle cx="512" cy="500" r="118" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="6"/>
<rect x="493" y="418" width="38" height="112" rx="19" fill="#fff"/>
<circle cx="512" cy="570" r="22" fill="#fff"/>
${[0, 1, 2, 3, 4].map((i) => star(424 + i * 44, 690, 19, i < 3 ? '#f4b63b' : '#e7d6c0')).join('')}

${sparkle(742, 262, 62, '#ffe08a')}
${sparkle(800, 352, 26, '#fff3c9')}
${sparkle(262, 772, 30, '#ffd0a8')}
</svg>`;

// 메뉴바(트레이)용 템플릿 아이콘: 검정+투명, macOS가 밝기/다크모드에 맞춰 칠한다
const TRAY = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
<rect x="13" y="6" width="38" height="52" rx="8" fill="none" stroke="#000" stroke-width="5.5"/>
<rect x="28.75" y="17" width="6.5" height="20" rx="3.25" fill="#000"/>
<circle cx="32" cy="45" r="4" fill="#000"/>
</svg>`;

function render(svg, size, out) {
  const html = join(work, 'i.html');
  writeFileSync(html, `<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(work, 'p')}`,
    '--default-background-color=00000000', `--window-size=${size},${size}`, `--screenshot=${out}`, `file://${html}`], { stdio: 'ignore' });
}
const resize = (src, px, out) => execFileSync('sips', ['-z', String(px), String(px), src, '--out', out], { stdio: 'ignore' });

writeFileSync(join(APP, 'build', 'icon.svg'), APP_ICON);
render(APP_ICON, 1024, join(APP, 'build', 'icon.png'));
resize(join(APP, 'build', 'icon.png'), 256, join(APP, 'assets', 'icon-256.png'));
resize(join(APP, 'build', 'icon.png'), 32, join(APP, 'assets', 'tray-win.png'));

const trayBig = join(work, 'tray.png');
render(TRAY, 512, trayBig);
resize(trayBig, 16, join(APP, 'assets', 'trayTemplate.png'));
resize(trayBig, 32, join(APP, 'assets', 'trayTemplate@2x.png'));

rmSync(work, { recursive: true, force: true });
console.log('✔ build/icon.png (1024), build/icon.svg, assets/icon-256.png, assets/tray*.png');
