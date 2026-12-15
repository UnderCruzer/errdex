// 새 에러를 잡았을 때 데스크톱 알림을 띄운다.
//   macOS: osascript, Linux: notify-send, Windows: PowerShell 풍선 알림
// 알림은 분리된 프로세스로 띄우고 기다리지 않는다. 실패해도 조용히 넘어간다.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { byId, formatNo } from './species.js';
import { dexDir } from './store.js';

/** 데스크톱 앱이 켜져 있으면 알림은 앱이 띄운다 (중복 방지). 앱은 ~/.errdex/app.json 에 pid를 남긴다. */
export function appRunning() {
  try {
    const { pid } = JSON.parse(readFileSync(join(dexDir(), 'app.json'), 'utf8'));
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** 알림을 띄울지: ERRDEX_NOTIFY=0 이면 끔, =1 이면 강제로 켬, 그 외엔 터미널(TTY)에서 쓸 때만, CI에서는 끔. */
export function notifyEnabled(env = process.env, isTTY = Boolean(process.stderr.isTTY)) {
  if (env.ERRDEX_NOTIFY === '0' || env.ERRDEX_NOTIFY === 'false') return false;
  if (env.ERRDEX_NOTIFY === '1' || env.ERRDEX_NOTIFY === 'true') return true;
  if (env.CI) return false;
  return isTTY;
}

/** record() 결과에서 알림 내용을 만든다. 새로 잡은 종이 없으면 null. */
export function buildNotification(results, caught, total) {
  const fresh = results.filter((r) => r.isNew);
  if (!fresh.length) return null;
  const known = fresh.filter((r) => r.finding.known);
  const legend = known.find((r) => byId.get(r.finding.id)?.rarity === 5);
  const first = legend ?? known[0] ?? fresh[0];
  const f = first.finding;
  const sp = byId.get(f.id);

  let title;
  if (legend) title = '🌟 전설의 에러 출현!';
  else if (sp) title = '✨ 새로운 에러 발견!';
  else title = '❓ 미기록종 발견!';

  const subtitle = sp ? `${formatNo(sp.no)} ${sp.name} · ${sp.lang}` : `${f.name} · ${f.lang}`;
  let body = sp ? `${sp.desc}` : '도감 외 기록에 남겨두었습니다.';
  if (fresh.length > 1) body = `외 ${fresh.length - 1}종 더! ` + body;
  if (known.length) body += ` (${caught}/${total})`;
  return { title, subtitle, body };
}

// AppleScript 문자열 리터럴 안에 넣을 수 있도록 이스케이프
export const appleQuote = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' ') + '"';
// PowerShell 작은따옴표 문자열
const psQuote = (s) => "'" + String(s).replace(/'/g, "''").replace(/[\r\n]+/g, ' ') + "'";

export function notifyCommand(n, platform = process.platform) {
  if (platform === 'darwin') {
    return ['osascript', ['-e', `display notification ${appleQuote(n.body)} with title ${appleQuote(n.title)} subtitle ${appleQuote(n.subtitle)}`]];
  }
  if (platform === 'linux') {
    return ['notify-send', ['--app-name=errdex', n.title, `${n.subtitle}\n${n.body}`]];
  }
  if (platform === 'win32') {
    const script = [
      'Add-Type -AssemblyName System.Windows.Forms',
      '$n = New-Object System.Windows.Forms.NotifyIcon',
      '$n.Icon = [System.Drawing.SystemIcons]::Information',
      '$n.Visible = $true',
      `$n.ShowBalloonTip(5000, ${psQuote(n.title)}, ${psQuote(`${n.subtitle} — ${n.body}`)}, 'Info')`,
      'Start-Sleep -Seconds 6',
      '$n.Dispose()',
    ].join('; ');
    return ['powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', script]];
  }
  return null;
}

export function notify(n) {
  const cmd = n && notifyCommand(n);
  if (!cmd) return;
  try {
    const child = spawn(cmd[0], cmd[1], { detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', () => {}); // notify-send 가 없는 경우 등
    child.unref();
  } catch {
    /* 알림은 덤이다 */
  }
}
