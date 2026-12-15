#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { constants as osConstants } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { detect } from '../src/detect.js';
import { load, save, record, reset, dexPath, totalEncounters } from '../src/store.js';
import { notify, notifyEnabled, buildNotification, appRunning } from '../src/notify.js';
import { TOTAL, SPECIES } from '../src/species.js';
import {
  palette, colorEnabled, renderFindings, renderNothing, renderDex, findSpecies, renderCard, renderStats, renderHelp,
} from '../src/ui.js';

const VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const out = palette(colorEnabled(process.stdout));
const err = palette(colorEnabled(process.stderr));
const MAX_BUFFER = 4 * 1024 * 1024; // 분석용으로 보관하는 stderr 최대 크기(뒤쪽 기준)

const shellQuote = (a) => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`);

/** 감지 → 기록 → 출력. errdex 자체 문제로 원래 명령의 결과가 바뀌지 않도록 예외는 삼킨다. */
function collect(text, { cmd, signal, label, exitCode }) {
  try {
    const findings = detect(text, { cmd, signal });
    if (!findings.length) {
      if (exitCode) process.stderr.write('\n' + renderNothing(exitCode, err) + '\n');
      return;
    }
    const dex = load();
    const results = record(dex, findings, { command: label.slice(0, 300), cwd: process.cwd() });
    save(dex);
    process.stderr.write('\n' + renderFindings(results, dex, err) + '\n');
    if (notifyEnabled() && !appRunning()) {
      notify(buildNotification(results, SPECIES.filter((s) => dex.caught[s.id]).length, TOTAL));
    }
  } catch (e) {
    process.stderr.write(err.gray(`errdex: 기록 중 문제가 생겼습니다 (${e.message})`) + '\n');
  }
}

async function run(argv) {
  if (argv[0] === '--') argv = argv.slice(1);
  if (!argv.length) {
    process.stderr.write('사용법: errdex run -- <명령...>\n');
    return 2;
  }
  const env = { ...process.env };
  // 데스크톱 앱에 내장된 런타임(Electron)으로 실행될 때 쓰는 변수가 자식에게 새지 않게 한다
  delete env.ELECTRON_RUN_AS_NODE;
  if ((process.stderr.isTTY || process.stdout.isTTY) && !('NO_COLOR' in env) && env.FORCE_COLOR === undefined) {
    env.FORCE_COLOR = '1';
  }

  // Ctrl-C는 같은 프로세스 그룹의 자식에게도 전달된다. 부모는 버티고 살아남아 기록을 남긴다.
  process.on('SIGINT', () => {});

  const child = spawn(argv[0], argv.slice(1), { stdio: ['inherit', 'inherit', 'pipe'], env });
  for (const sig of ['SIGTERM', 'SIGHUP']) {
    process.on(sig, () => child.kill(sig));
  }

  const chunks = [];
  let size = 0;
  child.stderr.on('data', (chunk) => {
    process.stderr.write(chunk);
    chunks.push(chunk);
    size += chunk.length;
    while (size > MAX_BUFFER && chunks.length > 1) size -= chunks.shift().length;
  });

  const result = await new Promise((resolve) => {
    child.once('error', (error) => resolve({ error }));
    child.once('close', (code, signal) => resolve({ code, signal }));
  });
  const label = argv.map(shellQuote).join(' ');

  if (result.error) {
    const { code } = result.error;
    const notFound = code === 'ENOENT';
    const msg = notFound
      ? `errdex: ${argv[0]}: command not found`
      : `errdex: ${argv[0]}: Permission denied`;
    process.stderr.write(
      (notFound
        ? `errdex: '${argv[0]}' 명령을 찾을 수 없습니다. 오타일까요, PATH일까요?`
        : `errdex: '${argv[0]}' 을(를) 실행할 수 없습니다 (${code}).`) + '\n',
    );
    collect(msg, { cmd: argv, label, exitCode: notFound ? 127 : 126 });
    return notFound ? 127 : 126;
  }

  const { code, signal } = result;
  const exitCode = code ?? (signal ? 128 + (osConstants.signals[signal] ?? 0) : 1);
  collect(Buffer.concat(chunks).toString('utf8'), { cmd: argv, signal, label, exitCode });
  return exitCode;
}

async function scan() {
  if (process.stdin.isTTY) {
    process.stderr.write('errdex scan 은 파이프와 함께 써주세요.  예) npm test 2>&1 | errdex scan\n');
    return 2;
  }
  process.on('SIGINT', () => {}); // 앞쪽 명령이 Ctrl-C로 끝나도 읽은 만큼은 기록한다
  process.stdout.on('error', () => {}); // | head 등으로 출력이 끊겨도 채집은 계속
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    process.stdout.write(chunk);
    chunks.push(chunk);
    size += chunk.length;
    while (size > MAX_BUFFER && chunks.length > 1) size -= chunks.shift().length;
  }
  collect(Buffer.concat(chunks).toString('utf8'), { cmd: null, label: '(stdin)', exitCode: 0 });
  return 0;
}

function list() {
  process.stdout.write(renderDex(load(), out, process.stdout.columns || 80) + '\n');
  return 0;
}

function show(args) {
  const query = args.join(' ');
  if (!query) {
    process.stderr.write('사용법: errdex show <번호|이름>   예) errdex show 25, errdex show KeyError\n');
    return 2;
  }
  const dex = load();
  const hits = findSpecies(query, dex);
  if (!hits.length) {
    process.stderr.write(`도감에 '${query}' 같은 종은 없습니다. 오타가 아니라면… 신종일지도?\n`);
    return 1;
  }
  process.stdout.write(hits.map((h) => renderCard(h, dex, out)).join('') + '\n');
  return 0;
}

async function ui(args) {
  const { createDexServer, listen, openBrowser } = await import('../src/web.js');
  const portArg = args.find((a) => a.startsWith('--port='))?.split('=')[1] ?? (args.includes('--port') ? args[args.indexOf('--port') + 1] : undefined);
  const port = portArg === undefined ? 7979 : Number(portArg);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    process.stderr.write(`포트 번호가 이상합니다: ${portArg}\n`);
    return 2;
  }
  const server = createDexServer();
  let actual;
  try {
    actual = await listen(server, port);
  } catch (e) {
    process.stderr.write(`errdex ui 를 열 수 없습니다: ${e.message}\n`);
    return 1;
  }
  const url = `http://localhost:${actual}/`;
  process.stdout.write(
    `\n  ${out.bold('📕 errdex ui')} 가 열렸습니다 → ${out.cyan(url)}\n` +
      (actual !== port && port !== 0 ? out.gray(`  (포트 ${port} 는 사용 중이라 ${actual} 로 열었습니다)\n`) : '') +
      out.gray('  다른 터미널에서 errdex run 으로 채집하면 화면에 바로 반영됩니다. 끝내려면 Ctrl-C\n\n'),
  );
  if (!args.includes('--no-open')) openBrowser(url);
  await new Promise((resolve) => {
    const stop = () => server.close(() => resolve());
    process.once('SIGINT', () => { process.stdout.write(out.gray('\n  도감을 덮었습니다. 또 만나요!\n')); stop(); server.closeAllConnections?.(); });
    process.once('SIGTERM', () => { stop(); server.closeAllConnections?.(); });
  });
  return 0;
}

function stats() {
  process.stdout.write(renderStats(load(), out) + '\n');
  return 0;
}

async function resetCmd(args) {
  const dex = load();
  const species = Object.keys(dex.caught).length + Object.keys(dex.unknown).length;
  if (!species) {
    process.stdout.write('이미 텅 빈 도감입니다. 지울 추억이 없네요.\n');
    return 0;
  }
  if (!args.includes('--yes') && !args.includes('-y')) {
    if (!process.stdin.isTTY) {
      process.stderr.write('확인을 받을 수 없는 환경입니다. 정말 지우려면 errdex reset --yes\n');
      return 1;
    }
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    let answer = '';
    try {
      // Ctrl-C / Ctrl-D(EOF) 로 프롬프트를 빠져나가면 '아니오'로 취급한다
      rl.on('SIGINT', () => rl.close());
      answer = await rl.question(
        `${out.red('⚠️  정말 도감을 초기화할까요?')} ${species}종, 총 ${totalEncounters(dex)}회의 조우 기록이 사라집니다.\n` +
          `   계속하려면 ${out.bold('yes')} 를 입력하세요: `,
      );
    } catch {
      process.stdout.write('\n');
    } finally {
      rl.close();
    }
    if (!['yes', 'y', '네', '예'].includes(answer.trim().toLowerCase())) {
      process.stdout.write('휴, 다행이다. 도감은 무사합니다.\n');
      return 0;
    }
  }
  const bak = reset();
  process.stdout.write(`🧹 도감을 초기화했습니다. 백업: ${bak}\n   다시 처음부터, 모험을 떠나볼까요?\n`);
  return 0;
}

async function main() {
  const [sub, ...rest] = process.argv.slice(2);
  switch (sub) {
    case undefined:
    case 'list':
    case 'ls':
      return list();
    case 'run':
      return run(rest);
    case 'scan':
      return scan();
    case 'show':
      return show(rest);
    case 'stats':
      return stats();
    case 'ui':
    case 'web':
      return ui(rest);
    case 'reset':
      return resetCmd(rest);
    case 'path':
      process.stdout.write(dexPath() + '\n');
      return 0;
    case 'help':
    case '-h':
    case '--help':
      process.stdout.write(renderHelp(out, VERSION) + '\n');
      return 0;
    case '-v':
    case '--version':
      process.stdout.write(VERSION + '\n');
      return 0;
    default:
      process.stderr.write(`알 수 없는 명령: ${sub}\n혹시 'errdex run -- ${[sub, ...rest].join(' ')}' 를 하려던 건가요?\n`);
      process.stderr.write(renderHelp(err, VERSION) + '\n');
      return 2;
  }
}

process.exitCode = await main();
