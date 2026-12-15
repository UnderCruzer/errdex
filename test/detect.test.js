import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detect, detectLang, langFromCommand, stripAnsi } from '../src/detect.js';

const ids = (text, opts) => detect(text, opts).map((f) => f.id);

// ── Python ───────────────────────────────────────────────
test('Python: Traceback 속 ZeroDivisionError', () => {
  const out = `Traceback (most recent call last):
  File "<string>", line 1, in <module>
    1/0
    ~^~
ZeroDivisionError: division by zero
`;
  assert.deepEqual(ids(out), ['py:ZeroDivisionError']);
  assert.equal(detect(out)[0].example, 'ZeroDivisionError: division by zero');
});

test('Python: Traceback 없는 SyntaxError는 명령어 이름으로 판단', () => {
  const out = `  File "<string>", line 1
    1 +
       ^
SyntaxError: invalid syntax
`;
  assert.deepEqual(ids(out, { cmd: ['python3', '-c', '1 +'] }), ['py:SyntaxError']);
  assert.deepEqual(ids(out, { cmd: ['node', 'x.js'] }), ['js:SyntaxError']); // 같은 줄도 JS 문맥이면 JS 종
});

test('Python: 점이 들어간 이름은 마지막 부분만 사용', () => {
  const out = `Traceback (most recent call last):
  File "/x/json/decoder.py", line 363, in raw_decode
    raise JSONDecodeError("Expecting value", s, err.value) from None
json.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0)
`;
  assert.deepEqual(ids(out), ['py:JSONDecodeError']);
});

test('Python: 연쇄 예외는 모두, 같은 종은 한 번만', () => {
  const out = `Traceback (most recent call last):
  File "a.py", line 2, in <module>
KeyError: 'name'

During handling of the above exception, another exception occurred:

Traceback (most recent call last):
  File "a.py", line 4, in <module>
KeyError: 'id'
ValueError: nope
`;
  assert.deepEqual(ids(out), ['py:KeyError', 'py:ValueError']);
});

test('Python: KeyboardInterrupt(메시지 없음)', () => {
  const out = `Traceback (most recent call last):
  File "a.py", line 1, in <module>
    time.sleep(100)
KeyboardInterrupt
`;
  assert.deepEqual(ids(out), ['py:KeyboardInterrupt']);
});

test('Python: 도감에 없는 예외는 미기록종', () => {
  const out = `Traceback (most recent call last):
  File "a.py", line 1, in <module>
mylib.errors.BananaError: too ripe
`;
  const [f] = detect(out);
  assert.equal(f.id, 'py:BananaError');
  assert.equal(f.known, false);
  assert.equal(f.name, 'BananaError');
  assert.equal(f.lang, 'Python');
});

// ── Node / JavaScript ────────────────────────────────────
test('Node: TypeError + 스택', () => {
  const out = `[eval]:1
null.x
     ^

TypeError: Cannot read properties of null (reading 'x')
    at [eval]:1:6
    at runScriptInThisContext (node:internal/vm:219:10)

Node.js v25.9.0
`;
  assert.equal(detectLang(out), 'js');
  assert.deepEqual(ids(out), ['js:TypeError']);
});

test('Node: MODULE_NOT_FOUND (Error 자체는 너무 흔해서 세지 않는다)', () => {
  const out = `node:internal/modules/cjs/loader:1478
  throw err;
  ^

Error: Cannot find module 'nope'
    at Module._resolveFilename (node:internal/modules/cjs/loader:1475:15) {
  code: 'MODULE_NOT_FOUND',
  requireStack: []
}
`;
  assert.deepEqual(ids(out), ['js:MODULE_NOT_FOUND']);
});

test('Node: ERR_REQUIRE_ESM / UnhandledPromiseRejection / heap OOM / 콜스택', () => {
  assert.deepEqual(
    ids(`Error [ERR_REQUIRE_ESM]: require() of ES Module /x/index.js not supported.\n    at Object.<anonymous> (/x/a.js:1:1)`),
    ['js:ERR_REQUIRE_ESM'],
  );
  assert.deepEqual(
    ids(`UnhandledPromiseRejection: This error originated either by throwing inside of an async function
    at throwUnhandledRejectionsMode (node:internal/process/promises:330:7) {
  code: 'ERR_UNHANDLED_REJECTION'
}`),
    ['js:UnhandledPromiseRejection'],
  );
  assert.deepEqual(
    ids('FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory'),
    ['js:HeapOOM'],
  );
  assert.deepEqual(
    ids(`RangeError: Maximum call stack size exceeded\n    at f ([eval]:1:14)`),
    ['js:MaxCallStack'],
  );
});

test('Node: errno (ENOENT, EADDRINUSE)', () => {
  const out = `Error: listen EADDRINUSE: address already in use :::3000
    at Server.setupListenHandle [as _listen2] (node:net:1908:16) {
  code: 'EADDRINUSE',
  errno: -48,
}`;
  assert.deepEqual(ids(out), ['errno:EADDRINUSE']);
  assert.deepEqual(ids("Error: ENOENT: no such file or directory, open 'x.txt'"), ['errno:ENOENT']);
});

test('같은 이름이라도 문맥에 따라 다른 종 (Python TypeError vs JS TypeError)', () => {
  const line = "TypeError: unsupported operand type(s) for +: 'int' and 'str'";
  assert.deepEqual(ids(line, { cmd: ['python3', 'a.py'] }), ['py:TypeError']);
  assert.deepEqual(ids(line, { cmd: ['node', 'a.js'] }), ['js:TypeError']);
});

// ── Rust ─────────────────────────────────────────────────
test('Rust: 에러 코드와 panic', () => {
  const out = `error[E0382]: borrow of moved value: \`v\`
 --> src/main.rs:4:20
error[E0502]: cannot borrow \`x\` as mutable because it is also borrowed as immutable
error[E0382]: borrow of moved value: \`w\`
error: aborting due to 3 previous errors
`;
  assert.deepEqual(ids(out), ['rust:E0382', 'rust:E0502']);
  assert.deepEqual(
    ids(`thread 'main' panicked at src/main.rs:2:5:\ncalled \`Option::unwrap()\` on a \`None\` value`),
    ['rust:panic'],
  );
  assert.equal(detect('error[E0599]: no method named `foo`')[0].known, false);
});

// ── TypeScript ───────────────────────────────────────────
test('TypeScript: tsc 두 가지 출력 형식', () => {
  const out = `src/a.ts(3,7): error TS2322: Type 'string' is not assignable to type 'number'.
src/b.ts:10:5 - error TS2339: Property 'foo' does not exist on type 'Bar'.
src/c.ts:1:1 - error TS2589: Type instantiation is excessively deep and possibly infinite.
`;
  assert.deepEqual(ids(out), ['ts:TS2322', 'ts:TS2339', 'ts:TS2589']);
});

// ── git ──────────────────────────────────────────────────
test('git: 대표 에러들', () => {
  assert.deepEqual(ids('fatal: not a git repository (or any of the parent directories): .git'), ['git:not-a-repo']);
  assert.deepEqual(
    ids(`Auto-merging a.txt
CONFLICT (content): Merge conflict in a.txt
Automatic merge failed; fix conflicts and then commit the result.`),
    ['git:merge-conflict'],
  );
  assert.deepEqual(
    ids(` ! [rejected]        main -> main (fetch first)
error: failed to push some refs to 'github.com:me/repo.git'`),
    ['git:push-rejected'],
  );
  assert.deepEqual(ids('fatal: refusing to merge unrelated histories'), ['git:unrelated-histories']);
  // "Permission denied (publickey)" 는 셸의 Permission denied 와 구분된다
  assert.deepEqual(ids('git@github.com: Permission denied (publickey).'), ['git:publickey']);
});

// ── npm ──────────────────────────────────────────────────
test('npm: ERESOLVE, E404, 스크립트 실패, errno 코드', () => {
  assert.deepEqual(
    ids(`npm error code ERESOLVE
npm error ERESOLVE unable to resolve dependency tree`),
    ['npm:ERESOLVE'],
  );
  assert.deepEqual(ids('npm ERR! code E404\nnpm ERR! 404 Not Found - GET https://registry.npmjs.org/nope'), ['npm:E404']);
  assert.deepEqual(ids('npm error Lifecycle script `build` failed with error:\nnpm error code 1'), ['npm:ELIFECYCLE']);
  assert.deepEqual(ids('npm error code ENOENT\nnpm error syscall open'), ['errno:ENOENT']);
});

// ── 그 외 ────────────────────────────────────────────────
test('Go / Java / Shell / curl / Docker / pip', () => {
  assert.deepEqual(ids('fatal error: all goroutines are asleep - deadlock!'), ['go:deadlock']);
  assert.deepEqual(
    ids('panic: runtime error: invalid memory address or nil pointer dereference\n[signal SIGSEGV: segmentation violation]'),
    ['go:nil-pointer'],
  );
  assert.deepEqual(
    ids('Exception in thread "main" java.lang.NullPointerException: Cannot invoke "String.length()"\n\tat Main.main(Main.java:3)'),
    ['java:NullPointerException'],
  );
  assert.deepEqual(ids('zsh: command not found: pyhton'), ['sh:command-not-found']);
  assert.deepEqual(ids('bash: ./deploy.sh: Permission denied'), ['sh:permission-denied']);
  assert.deepEqual(ids('cat: nope.txt: No such file or directory'), ['sh:no-such-file']);
  assert.deepEqual(ids('curl: (6) Could not resolve host: exmaple.com'), ['curl:6']);
  assert.deepEqual(ids('Cannot connect to the Docker daemon at unix:///var/run/docker.sock.'), ['docker:daemon-not-running']);
  assert.deepEqual(ids('error: externally-managed-environment'), ['pip:externally-managed']);
});

test('Python FileNotFoundError는 셸의 No such file 과 겹치지 않는다', () => {
  const out = `Traceback (most recent call last):
  File "a.py", line 1, in <module>
FileNotFoundError: [Errno 2] No such file or directory: 'x.txt'
`;
  assert.deepEqual(ids(out), ['py:FileNotFoundError']);
});

test('시그널: SIGSEGV → segfault, SIGKILL → killed', () => {
  assert.deepEqual(ids('', { signal: 'SIGSEGV' }), ['c:segfault']);
  assert.deepEqual(ids('', { signal: 'SIGKILL' }), ['sig:killed']);
  assert.deepEqual(ids('Segmentation fault (core dumped)', { signal: 'SIGSEGV' }), ['c:segfault']);
});

test('ANSI 색상 코드를 제거한 뒤 분석한다', () => {
  const colored = '\x1b[35mTraceback (most recent call last):\x1b[0m\n  File "a.py"\n\x1b[1;35mKeyError\x1b[0m: \x1b[35m\'x\'\x1b[0m\n';
  assert.equal(stripAnsi('\x1b[31mred\x1b[39m'), 'red');
  assert.deepEqual(ids(colored), ['py:KeyError']);
});

test('평범한 출력에서는 아무것도 잡지 않는다', () => {
  assert.deepEqual(ids('Compiled successfully in 1.2s\n✓ 42 tests passed\nWarning: deprecated option'), []);
  assert.deepEqual(ids(''), []);
});

test('명령어 이름으로 언어 추정', () => {
  assert.equal(langFromCommand(['python3.12', 'app.py']), 'py');
  assert.equal(langFromCommand(['/usr/bin/env', 'node', 'x.js']), 'js');
  assert.equal(langFromCommand(['FOO=1', 'npm', 'test']), 'js');
  assert.equal(langFromCommand(['cargo', 'run']), null);
});
