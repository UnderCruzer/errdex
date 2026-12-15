// 도감 저장소: ~/.errdex/dex.json (ERRDEX_HOME 환경변수로 위치 변경 가능)
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const dexDir = () => process.env.ERRDEX_HOME || join(homedir(), '.errdex');
export const dexPath = () => join(dexDir(), 'dex.json');

export const emptyDex = () => ({ version: 1, createdAt: new Date().toISOString(), caught: {}, unknown: {} });

/** 도감을 읽는다. 파일이 없으면 빈 도감, 깨져 있으면 백업해 두고 빈 도감으로 시작한다. */
export function load() {
  const file = dexPath();
  let raw;
  try {
    raw = readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return emptyDex();
    throw err;
  }
  try {
    const dex = JSON.parse(raw);
    dex.caught ??= {};
    dex.unknown ??= {};
    return dex;
  } catch {
    const broken = `${file}.broken-${Date.now()}`;
    renameSync(file, broken);
    process.stderr.write(`errdex: 도감 파일이 손상되어 ${broken} 로 옮기고 새 도감을 폈습니다.\n`);
    return emptyDex();
  }
}

/** 임시 파일에 쓴 뒤 rename 해서, 중간에 죽어도 도감이 반쯤 쓰인 채로 남지 않게 한다. */
export function save(dex) {
  mkdirSync(dexDir(), { recursive: true });
  const file = dexPath();
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(dex, null, 2) + '\n');
  renameSync(tmp, file);
}

/**
 * 감지 결과를 도감에 기록한다.
 * @returns {{finding: object, isNew: boolean, entry: object}[]}
 */
export function record(dex, findings, { command = '', cwd = process.cwd(), now = new Date() } = {}) {
  const ts = now.toISOString();
  return findings.map((f) => {
    const book = f.known ? dex.caught : dex.unknown;
    let entry = book[f.id];
    const isNew = !entry;
    if (isNew) {
      entry = book[f.id] = {
        ...(f.known ? {} : { name: f.name, lang: f.lang }),
        firstSeen: ts,
        lastSeen: ts,
        count: 0,
        firstCommand: command,
        cwd,
        example: f.example,
      };
    }
    entry.count += 1;
    entry.lastSeen = ts;
    return { finding: f, isNew, entry };
  });
}

/** 도감을 초기화한다. 기존 파일은 dex.json.bak 으로 남긴다. 백업 경로(없었으면 null)를 돌려준다. */
export function reset() {
  const file = dexPath();
  if (!existsSync(file)) return null;
  const bak = `${file}.bak`;
  renameSync(file, bak);
  return bak;
}

export const caughtCount = (dex) => Object.keys(dex.caught).length;
export const totalEncounters = (dex) =>
  [...Object.values(dex.caught), ...Object.values(dex.unknown)].reduce((n, e) => n + e.count, 0);
