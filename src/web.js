// errdex ui: 브라우저로 보는 도감. Node 내장 http만 사용한다.
// 127.0.0.1 에만 열고, Host 헤더를 확인해 다른 사이트가 도감을 읽어가지 못하게 한다(DNS 리바인딩 방지).
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { spawn } from 'node:child_process';
import { SPECIES, TOTAL, LANG_ORDER, TYPES } from './species.js';
import { load, totalEncounters } from './store.js';

const PAGE = readFileSync(new URL('./ui.html', import.meta.url), 'utf8');

const tildify = (p) => {
  const home = homedir();
  return p && p.startsWith(home) ? '~' + p.slice(home.length) : p;
};
const entryOut = (e) => ({
  firstSeen: e.firstSeen, lastSeen: e.lastSeen, count: e.count,
  firstCommand: e.firstCommand, cwd: tildify(e.cwd), example: e.example,
});

/** 화면에 보낼 도감 데이터. 아직 못 만난 종은 번호·분류만 보낸다(실루엣). */
export function dexPayload(dex) {
  const species = SPECIES.map((s) => {
    const e = dex.caught[s.id];
    if (!e) return { no: s.no, lang: s.lang, seen: false };
    return { ...s, seen: true, entry: entryOut(e) };
  });
  const unknown = Object.entries(dex.unknown)
    .map(([id, e]) => ({ id, name: e.name, lang: e.lang, entry: entryOut(e) }))
    .sort((a, b) => b.entry.count - a.entry.count);
  return {
    total: TOTAL,
    caught: species.filter((s) => s.seen).length,
    legendTotal: SPECIES.filter((s) => s.rarity === 5).length,
    encounters: totalEncounters(dex),
    langs: LANG_ORDER,
    types: TYPES,
    species,
    unknown,
  };
}

const ALLOWED_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

export function createDexServer({ loadDex = load } = {}) {
  return createServer((req, res) => {
    const send = (code, type, body) => {
      res.writeHead(code, {
        'content-type': type,
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
        'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:",
      });
      res.end(body);
    };
    if (!ALLOWED_HOST.test(req.headers.host ?? '')) return send(403, 'text/plain; charset=utf-8', 'forbidden host');
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'text/plain; charset=utf-8', 'method not allowed');
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/') return send(200, 'text/html; charset=utf-8', PAGE);
    if (path === '/api/dex') {
      try {
        return send(200, 'application/json; charset=utf-8', JSON.stringify(dexPayload(loadDex())));
      } catch (e) {
        return send(500, 'application/json; charset=utf-8', JSON.stringify({ error: e.message }));
      }
    }
    return send(404, 'text/plain; charset=utf-8', 'not found');
  });
}

/** 지정한 포트로 열고, 이미 쓰는 중이면 남는 포트로 연다. */
export function listen(server, port) {
  return new Promise((resolve, reject) => {
    const tryListen = (p, fallback) => {
      const onError = (err) => {
        if (err.code === 'EADDRINUSE' && fallback) tryListen(0, false);
        else reject(err);
      };
      server.once('error', onError);
      server.listen(p, '127.0.0.1', () => {
        server.off('error', onError);
        resolve(server.address().port);
      });
    };
    tryListen(port, port !== 0);
  });
}

export function openBrowser(url) {
  const cmd =
    process.platform === 'darwin' ? ['open', [url]]
    : process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]]
    : ['xdg-open', [url]];
  try {
    const child = spawn(cmd[0], cmd[1], { detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', () => {});
    child.unref();
  } catch {
    /* 열지 못하면 주소만 안내 */
  }
}
