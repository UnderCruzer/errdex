// 상위 폴더의 errdex CLI(bin, src, package.json)를 앱 안(app/errdex)으로 복사한다.
// 앱은 이 사본으로 도감을 보여주고, "터미널 명령 설치" 시 이 사본을 errdex 명령으로 연결한다.
import { cpSync, rmSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = join(APP, '..');
const DEST = join(APP, 'errdex');
rmSync(DEST, { recursive: true, force: true });
mkdirSync(DEST);
for (const p of ['bin', 'src', 'package.json']) cpSync(join(ROOT, p), join(DEST, p), { recursive: true });
console.log('✔ errdex CLI → app/errdex');
