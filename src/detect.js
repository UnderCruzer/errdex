// 출력 텍스트에서 에러 종을 감지한다.
import { byId, langOf, ERRNO_CODES } from './species.js';

const ANSI_RE = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-Z\\-_]/g;
export const stripAnsi = (s) => s.replace(ANSI_RE, '');

const PY_CMDS = new Set([
  'python', 'python2', 'python3', 'py', 'pypy', 'pypy3', 'pip', 'pip3', 'pytest', 'ipython',
  'uv', 'uvx', 'poetry', 'pipenv', 'flask', 'django-admin', 'manage.py', 'jupyter', 'conda', 'pdm', 'hatch',
]);
const JS_CMDS = new Set([
  'node', 'nodejs', 'npm', 'npx', 'pnpm', 'pnpx', 'yarn', 'deno', 'bun', 'bunx', 'tsx', 'ts-node',
  'vite', 'next', 'jest', 'vitest', 'mocha', 'nodemon', 'webpack', 'esbuild',
]);

/** 명령어 토큰에서 언어를 추정한다. (예: ['python3.12', 'app.py'] → 'py') */
export function langFromCommand(cmd) {
  if (!cmd) return null;
  const tokens = Array.isArray(cmd) ? cmd : String(cmd).split(/\s+/);
  for (const t of tokens) {
    if (!t || t.startsWith('-') || t.includes('=')) continue;
    const base = t.split('/').pop().toLowerCase();
    const bare = base.replace(/[\d.]+$/, '');
    if (PY_CMDS.has(base) || PY_CMDS.has(bare)) return 'py';
    if (JS_CMDS.has(base) || JS_CMDS.has(bare)) return 'js';
  }
  return null;
}

/** 문맥으로 언어를 판단한다: Traceback → py, JS 스택/node:internal → js, 그 외 명령어 이름. */
export function detectLang(text, cmd) {
  if (/^Traceback \(most recent call last\):/m.test(text)) return 'py';
  if (/^\s+at .+:\d+:\d+\)?\s*$/m.test(text) || /\bnode:internal\b/.test(text)) return 'js';
  return langFromCommand(cmd);
}

const GENERIC = new Set(['Error', 'Exception', 'Warning', 'BaseException']);
const ERRNO_RE = new RegExp(`\\b(${ERRNO_CODES.join('|')})\\b`, 'g');
const NODE_CODE_ALIAS = { ERR_UNHANDLED_REJECTION: 'UnhandledPromiseRejection' };

// 각 규칙: (line, ctx) => 감지한 id 배열(또는 하나, 혹은 null)
const RULES = [
  // Python: 줄 맨 앞의 FooError: / FooError (마지막 점 뒤 이름만)
  (line, ctx) => {
    if (ctx === 'js') return null;
    const m = line.match(/^([\w.]*(?:Error|Exception|Exit|Interrupt|Warning))(?::\s|$)/);
    if (!m || /^(?:java|javax|kotlin)\./.test(m[1])) return null;
    const name = m[1].split('.').pop();
    if (!name || GENERIC.has(name)) return null;
    if (ctx === 'py') return `py:${name}`;
    // 문맥이 없을 때: 도감에 있는 쪽을 우선, 없으면 '기타' 미기록종
    if (byId.has(`py:${name}`)) return `py:${name}`;
    if (byId.has(`js:${name}`)) return `js:${name}`;
    if (name.endsWith('Warning')) return null;
    return `etc:${name}`;
  },

  // JS: TypeError: … / Uncaught TypeError … / Error [ERR_X]: …
  (line, ctx) => {
    if (ctx !== 'js') return null;
    const m = line.match(
      /^(?:error: )?(?:Uncaught\s+(?:\(in promise\)\s+)?)?([A-Z][\w$]*(?:Error|Exception))(?:\s\[[A-Z0-9_]+\])?(?::\s|$)/,
    );
    if (!m || GENERIC.has(m[1])) return null;
    if (/Maximum call stack size exceeded/.test(line)) return null; // 아래 전용 규칙이 처리
    return `js:${m[1]}`;
  },

  // Node 에러 코드
  (line, ctx) => {
    const out = [];
    for (const m of line.matchAll(/\b(ERR_[A-Z][A-Z0-9_]*[A-Z0-9]|MODULE_NOT_FOUND)\b/g)) {
      const code = NODE_CODE_ALIAS[m[1]] ?? m[1];
      const id = `js:${code}`;
      if (byId.has(id) || ctx === 'js') out.push(id);
    }
    return out;
  },
  (line) => (/UnhandledPromiseRejection/.test(line) ? 'js:UnhandledPromiseRejection' : null),
  (line) => (/JavaScript heap out of memory/.test(line) ? 'js:HeapOOM' : null),
  (line) => (/Maximum call stack size exceeded/.test(line) ? 'js:MaxCallStack' : null),

  // 시스템 errno
  (line) => [...line.matchAll(ERRNO_RE)].map((m) => `errno:${m[1]}`),

  // TypeScript
  (line) => [...line.matchAll(/\berror TS(\d+):/g)].map((m) => `ts:TS${m[1]}`),

  // Rust
  (line) => [...line.matchAll(/error\[(E\d{4})\]/g)].map((m) => `rust:${m[1]}`),
  (line) => (/^thread '.*' panicked at/.test(line) ? 'rust:panic' : null),

  // Go
  (line) => (/invalid memory address or nil pointer dereference/.test(line) ? 'go:nil-pointer' : null),
  (line) => (/index out of range \[-?\d+\]/.test(line) ? 'go:index-out-of-range' : null),
  (line) => (/all goroutines are asleep - deadlock!/.test(line) ? 'go:deadlock' : null),
  (line) => (/concurrent map (?:writes|read and map write)/.test(line) ? 'go:concurrent-map-writes' : null),
  (line) => (/declared and not used/.test(line) ? 'go:declared-not-used' : null),
  (line) => (/imported and not used/.test(line) ? 'go:imported-not-used' : null),

  // Java / Kotlin
  (line) =>
    [...line.matchAll(/\b(?:java|javax|kotlin)\.[\w.]+\.(\w+(?:Exception|Error))\b/g)].map((m) => `java:${m[1]}`),

  // Shell
  (line) => (/command not found/.test(line) ? 'sh:command-not-found' : null),
  (line) => (/: Permission denied\s*$|^zsh: permission denied:/.test(line) ? 'sh:permission-denied' : null),
  (line) => (/: No such file or directory\s*$|^zsh: no such file or directory:/.test(line) ? 'sh:no-such-file' : null),

  // git
  (line) => (/not a git repository/.test(line) ? 'git:not-a-repo' : null),
  (line) => (/pathspec '.*' did not match/.test(line) ? 'git:pathspec' : null),
  (line) => (/^CONFLICT \(.+\): |Automatic merge failed/.test(line) ? 'git:merge-conflict' : null),
  (line) => (/\[(?:remote )?rejected\]|failed to push some refs/.test(line) ? 'git:push-rejected' : null),
  (line) => (/Permission denied \(publickey/.test(line) ? 'git:publickey' : null),
  (line) => (/refusing to merge unrelated histories/.test(line) ? 'git:unrelated-histories' : null),

  // npm
  (line) => {
    const m = line.match(/npm (?:ERR!|error) code (\w+)/);
    if (!m) return /npm (?:ERR!|error) Lifecycle script `.*` failed/.test(line) ? 'npm:ELIFECYCLE' : null;
    if (ERRNO_CODES.includes(m[1])) return `errno:${m[1]}`;
    if (/^\d+$/.test(m[1])) return 'npm:ELIFECYCLE'; // npm 7+ 는 스크립트 실패 시 "code 1" 을 찍는다
    return `npm:${m[1]}`;
  },

  // pip
  (line) => (/externally-managed-environment/.test(line) ? 'pip:externally-managed' : null),
  (line) => (/No matching distribution found/.test(line) ? 'pip:no-matching-distribution' : null),

  // Docker
  (line) => (/Cannot connect to the Docker daemon/.test(line) ? 'docker:daemon-not-running' : null),
  (line) => (/port is already allocated/.test(line) ? 'docker:port-allocated' : null),

  // C / 링커
  (line) => (/undefined reference to|Undefined symbols for architecture/.test(line) ? 'c:undefined-reference' : null),
  (line) => (/Segmentation fault/.test(line) ? 'c:segfault' : null),

  // curl
  (line) => {
    const m = line.match(/^curl: \((\d+)\)/);
    return m ? `curl:${m[1]}` : null;
  },
];

const clip = (s, n = 200) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

function unknownName(id) {
  const [prefix, rest] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
  return prefix === 'curl' ? `curl (${rest})` : rest;
}

/**
 * 텍스트에서 에러를 감지한다.
 * @param {string} text  분석할 출력(ANSI 포함 가능)
 * @param {{cmd?: string[]|string, signal?: string|null}} [opts]
 * @returns {{id:string, known:boolean, name:string, lang:string, example:string}[]}
 *          같은 종은 한 번만, 처음 등장한 순서대로.
 */
export function detect(text, opts = {}) {
  const clean = stripAnsi(String(text ?? ''));
  const ctx = detectLang(clean, opts.cmd);
  const found = new Map();

  const add = (id, example) => {
    if (!id || found.has(id)) return;
    const sp = byId.get(id);
    found.set(id, {
      id,
      known: Boolean(sp),
      name: sp ? sp.name : unknownName(id),
      lang: sp ? sp.lang : langOf(id),
      example: clip(example.trim()),
    });
  };

  for (const line of clean.split(/\r?\n|\r/)) {
    if (!line.trim()) continue;
    for (const rule of RULES) {
      const r = rule(line, ctx);
      if (!r) continue;
      for (const id of Array.isArray(r) ? r : [r]) add(id, line);
    }
  }

  if (opts.signal === 'SIGSEGV') add('c:segfault', '(시그널 SIGSEGV로 종료)');
  if (opts.signal === 'SIGKILL') add('sig:killed', '(시그널 SIGKILL로 종료)');

  return [...found.values()];
}
