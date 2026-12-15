// 터미널 출력. 색상은 ANSI 코드를 직접 쓴다.
import { homedir } from 'node:os';
import { SPECIES, TOTAL, LANG_ORDER, byId, byNo, formatNo } from './species.js';
import { stripAnsi } from './detect.js';
import { totalEncounters } from './store.js';

// ── 색상 ─────────────────────────────────────────────────
export const colorEnabled = (stream) => !('NO_COLOR' in process.env) && Boolean(stream?.isTTY);

const CODES = {
  bold: [1, 22], dim: [2, 22], italic: [3, 23],
  red: [31, 39], green: [32, 39], yellow: [33, 39], blue: [34, 39],
  magenta: [35, 39], cyan: [36, 39], white: [37, 39], gray: [90, 39],
};

export function palette(enabled) {
  const c = {};
  for (const [name, [open, close]] of Object.entries(CODES)) {
    c[name] = enabled ? (s) => `\x1b[${open}m${s}\x1b[${close}m` : (s) => String(s);
  }
  return c;
}

const TYPE_COLOR = {
  문법: 'yellow', 타입: 'blue', 런타임: 'red', 메모리: 'magenta', 의존성: 'cyan', 파일: 'green',
  권한: 'red', 네트워크: 'cyan', 동시성: 'magenta', 버전관리: 'yellow', 시스템: 'gray', 인내심: 'green',
};
const RARITY_COLOR = { 1: 'white', 2: 'green', 3: 'cyan', 4: 'magenta', 5: 'yellow' };
const RARITY_LABEL = { 1: '흔함', 2: '보통', 3: '희귀', 4: '매우 희귀', 5: '전설' };

// ── 문자열 폭 (한글은 2칸) ───────────────────────────────
const WIDE = /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/;
export function width(s) {
  let w = 0;
  for (const ch of stripAnsi(String(s))) w += WIDE.test(ch) ? 2 : 1;
  return w;
}
const pad = (s, n) => s + ' '.repeat(Math.max(0, n - width(s)));

// ── 공통 조각 ────────────────────────────────────────────
export const stars = (r) => '★'.repeat(r) + '☆'.repeat(5 - r);

function bar(ratio, len, c) {
  const full = Math.round(ratio * len);
  return c.green('█'.repeat(full)) + c.gray('░'.repeat(len - full));
}

const pct = (a, b) => (b ? Math.floor((a / b) * 100) : 0);

export function ago(iso, now = Date.now()) {
  const sec = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (sec < 60) return '방금 전';
  if (sec < 3600) return `${Math.floor(sec / 60)}분 전`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}시간 전`;
  if (sec < 86400 * 30) return `${Math.floor(sec / 86400)}일 전`;
  if (sec < 86400 * 365) return `${Math.floor(sec / 86400 / 30)}개월 전`;
  return `${Math.floor(sec / 86400 / 365)}년 전`;
}

export function fmtDate(iso) {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

const tildify = (p) => {
  const home = homedir();
  return p && p.startsWith(home) ? '~' + p.slice(home.length) : p;
};

const caughtKnown = (dex) => SPECIES.filter((s) => dex.caught[s.id]).length;

// ── run / scan 결과 ──────────────────────────────────────
export function renderFindings(results, dex, c) {
  const lines = [];
  const caught = caughtKnown(dex);
  for (const { finding: f, isNew, entry } of results) {
    if (!f.known) {
      lines.push(
        isNew
          ? `${c.bold(c.yellow('❓ 미기록종 발견!'))} ${c.bold(f.name)} ${c.gray(`(${f.lang})`)} — 도감 외 기록에 남겨두었습니다`
          : `📖 ${f.name} ${c.gray(`×${entry.count} · 미기록종`)}`,
      );
      continue;
    }
    const sp = byId.get(f.id);
    if (!isNew) {
      lines.push(`📖 ${sp.name} ${c.gray(`×${entry.count}`)}`);
      continue;
    }
    const head = sp.rarity === 5 ? c.bold(c.yellow('🌟 전설의 에러 출현!')) : c.bold(c.yellow('✨ 새로운 에러 발견!'));
    lines.push(
      `${head} ${c.bold(formatNo(sp.no))} ${c.bold(sp.name)} — 도감에 등록되었습니다 ${c.gray(`(${caught}/${TOTAL})`)}`,
      `   ${c[RARITY_COLOR[sp.rarity]](stars(sp.rarity))} ${c[TYPE_COLOR[sp.type]](sp.type)}${sp.lang === sp.type ? '' : ` ${c.gray('·')} ${sp.lang}`}`,
      `   ${c.dim(c.italic(`“${sp.desc}”`))}`,
    );
  }
  if (results.some((r) => r.isNew && r.finding.known) && caught === TOTAL) {
    lines.push(c.bold(c.yellow(`🏆 도감 완성! ${TOTAL}종을 모두 만났습니다. 이제 쉬셔도 됩니다. 제발.`)));
  }
  return lines.join('\n');
}

export function renderNothing(code, c) {
  return c.dim(`👀 종료 코드 ${code} — 에러의 기척은 느꼈지만 정체를 파악하지 못했습니다.`);
}

// ── 도감 목록 ────────────────────────────────────────────
export function renderDex(dex, c, columns = 80) {
  const caught = caughtKnown(dex);
  const out = [];
  out.push('');
  out.push(`  ${c.bold('📕 ERRDEX')} ${c.gray('· 에러 도감')}`);
  out.push(
    `  수집률 ${bar(caught / TOTAL, 24, c)} ${c.bold(`${caught}/${TOTAL}`)} ${c.gray(`(${pct(caught, TOTAL)}%)`)}` +
      c.gray(`  · 총 조우 ${totalEncounters(dex)}회`),
  );
  if (caught === 0 && !Object.keys(dex.unknown).length) {
    out.push('');
    out.push(c.dim('  아직 텅 빈 도감입니다. 에러를 만나러 떠나볼까요?'));
    out.push(c.dim('  예) errdex run -- python3 -c "1/0"'));
  }

  for (const lang of LANG_ORDER) {
    const group = SPECIES.filter((s) => s.lang === lang);
    const got = group.filter((s) => dex.caught[s.id]).length;
    out.push('');
    const title = `── ${lang} ${got}/${group.length} `;
    out.push('  ' + c.bold(title) + c.gray('─'.repeat(Math.max(2, Math.min(columns, 72) - 2 - width(title)))));

    // 모든 그룹이 같은 격자를 쓰도록 칸 너비를 고정하고, 긴 이름은 말줄임한다.
    const cellW = 30;
    const cells = group.map((s) => {
      const e = dex.caught[s.id];
      const no = c.gray(formatNo(s.no));
      if (!e) return { text: `${no} ${c.gray('???')}`, w: 4 + 1 + 3 };
      const count = `×${e.count}`;
      const budget = cellW - 2 - 5 - (count.length + 1);
      const shown = s.name.length > budget ? s.name.slice(0, budget - 1) + '…' : s.name;
      const name = s.rarity >= 4 ? c[RARITY_COLOR[s.rarity]](shown) : shown;
      return { text: `${no} ${name} ${c.gray(count)}`, w: 5 + width(shown) + 1 + count.length };
    });
    const perRow = Math.max(1, Math.floor((columns - 2) / cellW));
    for (let i = 0; i < cells.length; i += perRow) {
      const row = cells.slice(i, i + perRow);
      out.push('  ' + row.map((cell, j) => (j < row.length - 1 ? cell.text + ' '.repeat(cellW - cell.w) : cell.text)).join(''));
    }
  }

  const unknown = Object.entries(dex.unknown).sort((a, b) => b[1].count - a[1].count);
  if (unknown.length) {
    out.push('');
    const title = `── 도감 외 발견 ${unknown.length}종 `;
    out.push('  ' + c.bold(title) + c.gray('─'.repeat(Math.max(2, Math.min(columns, 72) - 2 - width(title)))));
    for (const [, e] of unknown) {
      out.push(`  ${c.yellow('?')} ${e.name} ${c.gray(`· ${e.lang} ×${e.count}`)}`);
    }
  }
  out.push('');
  out.push(c.gray('  자세히 보기: errdex show <번호|이름>   통계: errdex stats'));
  out.push('');
  return out.join('\n');
}

// ── 상세 카드 ────────────────────────────────────────────
export function findSpecies(query, dex) {
  const q = String(query).trim();
  const num = q.match(/^#?0*(\d+)$/);
  if (num) {
    const sp = byNo.get(Number(num[1]));
    return sp ? [{ sp }] : [];
  }
  const lower = q.toLowerCase();
  const hits = SPECIES.filter(
    (s) => s.name.toLowerCase() === lower || s.id.toLowerCase() === lower || s.id.split(':')[1].toLowerCase() === lower,
  ).map((sp) => ({ sp }));
  for (const [id, e] of Object.entries(dex.unknown)) {
    if (e.name.toLowerCase() === lower || id.toLowerCase() === lower) hits.push({ unknownId: id, entry: e });
  }
  return hits;
}

function encounterLines(e, c) {
  const L = (k, v) => `  ${c.gray('┃')} ${c.gray(pad(k, 10))} ${v}`;
  return [
    L('첫 조우', `${fmtDate(e.firstSeen)} ${c.gray(`(${ago(e.firstSeen)})`)}`),
    L('최근 조우', `${fmtDate(e.lastSeen)} ${c.gray(`(${ago(e.lastSeen)})`)}`),
    L('조우 횟수', c.bold(`${e.count}회`)),
    L('명령어', e.firstCommand || c.gray('(알 수 없음)')),
    L('위치', tildify(e.cwd) || c.gray('(알 수 없음)')),
    L('표본', c.dim(e.example || '')),
  ];
}

export function renderCard(hit, dex, c) {
  const bar_ = c.gray('┃');
  if (hit.unknownId) {
    const e = hit.entry;
    return [
      '',
      `  ${c.yellow('#???')}  ${c.bold(e.name)}  ${c.gray(`· ${e.lang} · 미기록종`)}`,
      `  ${bar_} ${c.dim('도감에 아직 실리지 않은 종입니다. 학계에 보고할 가치가 있을지도…?')}`,
      `  ${bar_}`,
      ...encounterLines(e, c),
      '',
    ].join('\n');
  }
  const sp = hit.sp;
  const e = dex.caught[sp.id];
  if (!e) {
    return [
      '',
      `  ${c.gray(formatNo(sp.no))}  ${c.bold('???')}`,
      `  ${bar_} ${c.gray('?????  [???]  ' + sp.lang)}`,
      `  ${bar_} ${c.dim('아직 만나지 못한 에러입니다. 언젠가 만나게 되겠죠… 아마 금요일 오후 6시쯤.')}`,
      '',
    ].join('\n');
  }
  return [
    '',
    `  ${c.bold(formatNo(sp.no))}  ${c.bold(sp.name)}  ${c.gray('· ' + sp.lang)}`,
    `  ${bar_} ${c[RARITY_COLOR[sp.rarity]](stars(sp.rarity))} ${c.gray(RARITY_LABEL[sp.rarity])}   ${c[TYPE_COLOR[sp.type]](`[${sp.type}]`)}`,
    `  ${bar_} ${c.italic(`“${sp.desc}”`)}`,
    `  ${bar_}`,
    ...encounterLines(e, c),
    '',
  ].join('\n');
}

// ── 통계 ─────────────────────────────────────────────────
export function renderStats(dex, c) {
  const caught = caughtKnown(dex);
  const total = totalEncounters(dex);
  const unknownN = Object.keys(dex.unknown).length;
  const out = [''];
  out.push(`  ${c.bold('📊 errdex 통계')}`);
  out.push(
    `  총 조우 ${c.bold(`${total}회`)} ${c.gray('·')} 발견 ${c.bold(`${caught}/${TOTAL}종`)} ${c.gray(`(${pct(caught, TOTAL)}%)`)} ${c.gray('·')} 미기록종 ${unknownN}종`,
  );
  if (!total) {
    out.push('', c.dim('  아직 기록이 없습니다. 평화로운 하루였군요. 수상할 정도로.'), '');
    return out.join('\n');
  }

  const all = [
    ...Object.entries(dex.caught)
      .filter(([id]) => byId.has(id))
      .map(([id, e]) => ({ name: byId.get(id).name, lang: byId.get(id).lang, ...e, count: e.count })),
    ...Object.values(dex.unknown).map((e) => ({ ...e, name: `${e.name}?` })),
  ];

  out.push('', `  ${c.bold('🏆 가장 많이 만난 에러 Top 5')}`);
  const top = [...all].sort((a, b) => b.count - a.count).slice(0, 5);
  const maxCount = top[0]?.count || 1;
  const nameW = Math.max(...top.map((t) => width(`${t.name} (${t.lang})`)));
  top.forEach((t, i) => {
    const medal = ['🥇', '🥈', '🥉', ' 4', ' 5'][i];
    out.push(
      `  ${medal} ${pad(`${t.name} ${c.gray(`(${t.lang})`)}`, nameW)}  ${pad(c.bold(`×${t.count}`), 6)} ${c.cyan('▇'.repeat(Math.max(1, Math.round((t.count / maxCount) * 20))))}`,
    );
  });

  out.push('', `  ${c.bold('🆕 최근 발견')}`);
  const recent = Object.entries(dex.caught)
    .filter(([id]) => byId.has(id))
    .map(([id, e]) => ({ sp: byId.get(id), e }))
    .sort((a, b) => b.e.firstSeen.localeCompare(a.e.firstSeen))
    .slice(0, 5);
  for (const { sp, e } of recent) {
    out.push(`  ${c.gray(formatNo(sp.no))} ${pad(sp.name, 30)} ${c.gray(ago(e.firstSeen))}`);
  }
  if (!recent.length) out.push(c.dim('  (도감에 실린 종은 아직 없습니다)'));

  out.push('', `  ${c.bold('🗺️  언어별 완성률')}`);
  for (const lang of LANG_ORDER) {
    const group = SPECIES.filter((s) => s.lang === lang);
    const got = group.filter((s) => dex.caught[s.id]).length;
    const done = got === group.length ? c.yellow(' 👑') : '';
    out.push(`  ${pad(lang, 11)} ${bar(got / group.length, 12, c)} ${pad(`${got}/${group.length}`, 6)}${c.gray(`${pct(got, group.length)}%`)}${done}`);
  }
  out.push('');
  return out.join('\n');
}

// ── 도움말 ───────────────────────────────────────────────
export function renderHelp(c, version) {
  return `
  ${c.bold('📕 errdex')} ${c.gray(`v${version}`)} — 개발하며 만난 에러를 수집하는 에러 도감

  ${c.bold('사용법')}
    errdex                     진행률과 도감 목록 보기
    errdex run -- <명령...>    명령을 실행하고 stderr에서 에러를 채집
    <명령> 2>&1 | errdex scan  표준입력에서 에러를 채집
    errdex show <번호|이름>    상세 카드 보기 (예: errdex show 25, errdex show KeyError)
    errdex stats               통계 보기
    errdex ui [--port N]       브라우저로 도감 보기 (실시간 반영, --no-open)
    errdex reset [--yes]       도감 초기화 (확인 후)

  ${c.bold('팁')}
    alias e='errdex run'       이제 ${c.cyan('e npm test')} 만으로 채집 시작
    도감 위치: ~/.errdex/dex.json ${c.gray('(ERRDEX_HOME 으로 변경 가능)')}
    새 에러를 잡으면 데스크톱 알림이 뜹니다 ${c.gray('(끄기: ERRDEX_NOTIFY=0)')}
`;
}
