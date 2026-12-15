import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { createDexServer, listen, dexPayload } from '../src/web.js';
import { buildNotification, notifyEnabled, notifyCommand, appleQuote } from '../src/notify.js';
import { detect } from '../src/detect.js';
import { record } from '../src/store.js';
import { TOTAL } from '../src/species.js';

const sampleDex = () => {
  const dex = { version: 1, caught: {}, unknown: {} };
  record(dex, detect('Traceback (most recent call last):\nKeyError: 1\nBananaError: x\n'), { command: 'python3 a.py', cwd: '/p' });
  return dex;
};

function get(port, path, host = `localhost:${port}`) {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, headers: { host } }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('dexPayload: 못 만난 종은 번호와 분류만 (실루엣)', () => {
  const p = dexPayload(sampleDex());
  assert.equal(p.total, TOTAL);
  assert.equal(p.caught, 1);
  assert.equal(p.legendTotal, 3);
  const seen = p.species.find((s) => s.seen);
  assert.equal(seen.id, 'py:KeyError');
  assert.equal(seen.entry.count, 1);
  const unseen = p.species.find((s) => !s.seen);
  assert.deepEqual(Object.keys(unseen).sort(), ['lang', 'no', 'seen']);
  assert.equal(p.unknown[0].name, 'BananaError');
});

test('서버: 페이지와 API, 낯선 Host 거부', async () => {
  const server = createDexServer({ loadDex: sampleDex });
  const port = await listen(server, 0);
  try {
    const page = await get(port, '/');
    assert.equal(page.status, 200);
    assert.match(page.type, /text\/html/);
    assert.match(page.body, /에러 도감/);

    const api = await get(port, '/api/dex');
    assert.equal(api.status, 200);
    assert.equal(JSON.parse(api.body).caught, 1);

    assert.equal((await get(port, '/api/dex', 'evil.example.com')).status, 403); // DNS 리바인딩 방지
    assert.equal((await get(port, '/nope')).status, 404);
  } finally {
    server.close();
  }
});

test('알림 내용: 새 종 / 전설 우선 / 재조우는 알림 없음', () => {
  const dex = { caught: {}, unknown: {} };
  const r1 = record(dex, detect('Traceback (most recent call last):\nKeyError: 1\n'));
  const n1 = buildNotification(r1, 1, TOTAL);
  assert.equal(n1.title, '✨ 새로운 에러 발견!');
  assert.match(n1.subtitle, /#007 KeyError · Python/);
  assert.match(n1.body, /\(1\/90\)$/);

  const r2 = record(dex, detect('Traceback (most recent call last):\nKeyError: 1\n'));
  assert.equal(buildNotification(r2, 1, TOTAL), null);

  const r3 = record(dex, detect('error: x\nfatal: refusing to merge unrelated histories\nfatal: not a git repository'));
  const n3 = buildNotification(r3, 3, TOTAL);
  assert.equal(n3.title, '🌟 전설의 에러 출현!');
  assert.match(n3.body, /^외 1종 더!/);
});

test('알림 켜기/끄기 규칙과 명령 이스케이프', () => {
  assert.equal(notifyEnabled({}, true), true);
  assert.equal(notifyEnabled({}, false), false);
  assert.equal(notifyEnabled({ ERRDEX_NOTIFY: '0' }, true), false);
  assert.equal(notifyEnabled({ ERRDEX_NOTIFY: '1' }, false), true);
  assert.equal(notifyEnabled({ CI: 'true' }, true), false);

  assert.equal(appleQuote('a "b" \\c'), '"a \\"b\\" \\\\c"');
  const [cmd, args] = notifyCommand({ title: 't', subtitle: 's', body: 'say "hi"' }, 'darwin');
  assert.equal(cmd, 'osascript');
  assert.match(args[1], /display notification "say \\"hi\\"" with title "t" subtitle "s"/);
  assert.equal(notifyCommand({ title: 't', subtitle: 's', body: 'b' }, 'linux')[0], 'notify-send');
  assert.equal(notifyCommand({ title: 't', subtitle: 's', body: 'b' }, 'sunos'), null);
});
