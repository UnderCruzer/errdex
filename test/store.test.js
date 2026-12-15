import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SPECIES, TYPES, TOTAL } from '../src/species.js';
import { detect } from '../src/detect.js';

test('도감 데이터 무결성', () => {
  assert.ok(TOTAL >= 85 && TOTAL <= 100, `약 90종이어야 함 (현재 ${TOTAL})`);
  assert.equal(new Set(SPECIES.map((s) => s.id)).size, TOTAL, 'id 중복');
  SPECIES.forEach((s, i) => {
    assert.equal(s.no, i + 1);
    assert.ok(TYPES.includes(s.type), `${s.id}: 알 수 없는 타입 ${s.type}`);
    assert.ok(s.rarity >= 1 && s.rarity <= 5, `${s.id}: 희귀도 범위`);
    assert.ok(s.desc && s.name && s.lang, `${s.id}: 빈 필드`);
  });
  const legends = SPECIES.filter((s) => s.rarity === 5).map((s) => s.id).sort();
  assert.deepEqual(legends, ['git:unrelated-histories', 'go:deadlock', 'ts:TS2589']);
});

test('기록: 새 종 / 재조우 / 미기록종, 저장 후 다시 읽기, 초기화', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'errdex-'));
  process.env.ERRDEX_HOME = dir;
  try {
    const { load, save, record, reset, dexPath } = await import('../src/store.js');
    const dex = load();
    const findings = detect('Traceback (most recent call last):\nKeyError: 1\nWeirdError: 2\n');
    const r1 = record(dex, findings, { command: 'python3 a.py', cwd: '/proj' });
    assert.deepEqual(r1.map((r) => [r.finding.id, r.isNew, r.entry.count]), [
      ['py:KeyError', true, 1],
      ['py:WeirdError', true, 1],
    ]);
    save(dex);

    const dex2 = load();
    const r2 = record(dex2, detect('Traceback (most recent call last):\nKeyError: 1\n'), { command: 'python3 b.py' });
    assert.equal(r2[0].isNew, false);
    assert.equal(r2[0].entry.count, 2);
    assert.equal(dex2.caught['py:KeyError'].firstCommand, 'python3 a.py');
    assert.equal(dex2.unknown['py:WeirdError'].name, 'WeirdError');

    const bak = reset();
    assert.ok(existsSync(bak));
    assert.ok(!existsSync(dexPath()));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
