<p align="center"><img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/app/build/icon.png" alt="errdex" width="128"></p>

# 📕 errdex — 에러 도감

**한국어** | [English](README.en.md)

> 개발하면서 만나는 에러, 그냥 보내기 아깝지 않나요?
> **errdex**는 터미널에서 만난 에러를 포켓몬 도감처럼 수집하는 CLI입니다.

명령어를 `errdex run`으로 감싸기만 하면 출력에서 에러를 감지해 도감에 등록합니다.
처음 보는 에러면 화려하게 환영하고, 이미 아는 녀석이면 조용히 횟수만 올립니다.
Python, JavaScript/Node, TypeScript, Rust, Go, Java, git, npm, Docker 등 **90종**이 여러분을 기다립니다.

- 외부 의존성 0개 (Node.js 18 이상만 있으면 됩니다)
- 원래 명령의 출력과 종료 코드는 그대로 둡니다
- 기록은 내 컴퓨터(`~/.errdex/dex.json`)에만 남고, 어디에도 전송하지 않습니다

<p align="center"><img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/discover.png" alt="errdex 실행 화면: 새로운 에러 발견" width="760"></p>

## 설치

### 데스크톱 앱 (.dmg / .exe)

[**Releases**](https://github.com/UnderCruzer/errdex/releases/latest)에서 내려받으세요.

| OS | 파일 |
| --- | --- |
| macOS (Apple Silicon) | `errdex-버전-mac-arm64.dmg` |
| macOS (Intel) | `errdex-버전-mac-x64.dmg` |
| Windows | `errdex-버전-windows-setup.exe` |

- 창에서 도감을 보고, 메뉴바(트레이)에 수집률이 표시됩니다. 창을 닫아도 메뉴바에 남아 새 에러를 알려줍니다.
- 처음 실행하면 **터미널 명령 설치**를 물어봅니다. 설치하면 Node.js 없이도 `errdex run`을 쓸 수 있습니다.
  (macOS: `/usr/local/bin/errdex`, Windows: 사용자 PATH에 추가. 메뉴바 메뉴에서 언제든 다시 설치 가능)
- 메뉴바 메뉴에서 "새 에러 알림", "로그인 시 자동 실행"을 켜고 끌 수 있습니다.

> **처음 열 때 경고가 뜨나요?** 아직 유료 코드 서명을 하지 않은 앱이라 그렇습니다.
> - **macOS**: 처음 열면 차단됩니다. **시스템 설정 → 개인정보 보호 및 보안** 맨 아래의 **"그래도 열기"**를 누르세요.
>   또는 터미널에서 `xattr -dr com.apple.quarantine /Applications/errdex.app`
> - **Windows**: "Windows의 PC 보호" 창에서 **추가 정보 → 실행**을 누르세요.

### 터미널 명령만 (npm)

```bash
npm install -g errdex
```

## 실행 화면

| 전설의 에러 출현 | 상세 카드 |
| --- | --- |
| <img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/legendary.png" alt="전설의 에러" width="420"> | <img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/show.png" alt="상세 카드" width="420"> |

<details>
<summary><b>도감 목록</b> (<code>errdex</code>) · <b>통계</b> (<code>errdex stats</code>) 펼쳐보기</summary>

<p><img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/dex.png" alt="도감 목록" width="640"> <img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/stats.png" alt="통계" width="640"></p>
</details>

> 화면은 `node scripts/screenshots.mjs`로 실제 명령을 실행해 만듭니다 (도감 데이터 일부는 데모용 예시).

## 사용법

```bash
errdex run -- <명령...>       # 명령을 실행하며 stderr에서 에러 채집
<명령> 2>&1 | errdex scan     # 이미 나온 출력(표준입력)에서 에러 채집
errdex                        # 진행률 + 도감 목록
errdex show <번호|이름>       # 상세 카드 (예: errdex show 9, errdex show KeyError)
errdex stats                  # 통계
errdex ui                     # 브라우저로 도감 보기 (실시간 반영)
errdex reset                  # 도감 초기화 (확인 후, dex.json.bak 으로 백업)
```

### 처음 만난 에러

```text
$ errdex run -- python3 -c "1/0"
Traceback (most recent call last):
  File "<string>", line 1, in <module>
    1/0
    ~^~
ZeroDivisionError: division by zero

✨ 새로운 에러 발견! #009 ZeroDivisionError — 도감에 등록되었습니다 (1/90)
   ★★☆☆☆ 런타임 · Python
   “0으로 나누려는 오만함. 수학 선생님이 하지 말라던 바로 그것.”
```

### 이미 아는 에러

```text
$ errdex run -- python3 -c "1/0"
...
ZeroDivisionError: division by zero

📖 ZeroDivisionError ×2
```

### 전설의 에러와 미기록종

```text
$ git pull origin main 2>&1 | errdex scan
fatal: refusing to merge unrelated histories

🌟 전설의 에러 출현! #077 unrelated histories — 도감에 등록되었습니다 (6/90)
   ★★★★★ 버전관리 · git
   “refusing to merge unrelated histories. 서로 다른 우주의 두 역사가 마주쳤다. 전설로 기록된다.”

$ errdex run -- python3 app.py
...
BananaError: ripe

❓ 미기록종 발견! BananaError (Python) — 도감 외 기록에 남겨두었습니다
```

### 도감 목록 (`errdex`)

```text
  📕 ERRDEX · 에러 도감
  수집률 ███░░░░░░░░░░░░░░░░░░░░░ 10/90 (11%)  · 총 조우 12회

  ── Python 2/19 ───────────────────────────────────────────────────────
  #001 ???                      #002 ???
  #003 ???                      #004 ???
  #005 ???                      #006 ???
  #007 ???                      #008 ???
  #009 ZeroDivisionError ×2     #010 ???
  ...
  ── 도감 외 발견 1종 ──────────────────────────────────────────────────
  ? BananaError · Python ×1
```

아직 못 만난 에러는 `???` 실루엣으로 보입니다.

### 상세 카드 (`errdex show 9`)

```text
  #009  ZeroDivisionError  · Python
  ┃ ★★☆☆☆ 보통   [런타임]
  ┃ “0으로 나누려는 오만함. 수학 선생님이 하지 말라던 바로 그것.”
  ┃
  ┃ 첫 조우    2026-12-15 18:25 (3일 전)
  ┃ 최근 조우  2026-12-18 10:02 (방금 전)
  ┃ 조우 횟수  2회
  ┃ 명령어     python3 -c 1/0
  ┃ 위치       ~/projects/calc
  ┃ 표본       ZeroDivisionError: division by zero
```

### 통계 (`errdex stats`)

```text
  📊 errdex 통계
  총 조우 12회 · 발견 10/90종 (11%) · 미기록종 1종

  🏆 가장 많이 만난 에러 Top 5
  🥇 ZeroDivisionError (Python)  ×2     ▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇▇
  🥈 TypeError (JavaScript)      ×1     ▇▇▇▇▇▇▇▇▇▇
  ...

  🆕 최근 발견
  #041 TS2322                         방금 전
  ...

  🗺️  언어별 완성률
  Python      █░░░░░░░░░░░ 2/19  10%
  JavaScript  █░░░░░░░░░░░ 1/10  10%
  ...
```

## 🖥️ 웹 도감 (`errdex ui`)

```bash
errdex ui                # http://localhost:7979 이 브라우저로 열립니다
errdex ui --port 8080    # 포트 지정 (사용 중이면 남는 포트로 자동 변경)
errdex ui --no-open      # 브라우저는 열지 않고 주소만 출력
```

- 카드 그리드 도감: 못 만난 에러는 `???` 실루엣, 전설급은 반짝이는 테두리
- 언어 필터, 이름 검색, 정렬(번호·많이 만난 순·최근 발견·희귀도), "잡은 것만" 보기
- 카드를 누르면 상세 정보 (첫 조우 시각, 명령어, 위치, 에러 표본)
- 칭호 시스템: 에러 새내기 → 디버깅 견습생 → 스택트레이스 탐험가 → 버그 사냥꾼 → 에러 박사 → 에러 마스터
- **실시간 반영**: 켜둔 채로 다른 터미널에서 `errdex run`을 하면 새 카드가 NEW 배지와 함께 나타납니다
- `http://localhost:7979/#no-77` 처럼 번호를 붙이면 그 종의 상세 카드가 바로 열립니다
- 내 컴퓨터(127.0.0.1)에서만 열리고, 외부 사이트에서는 도감을 읽을 수 없습니다

<p align="center"><img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/web.png" alt="웹 도감" width="820"></p>
<p align="center"><img src="https://raw.githubusercontent.com/UnderCruzer/errdex/main/docs/screenshots/web-detail.png" alt="웹 도감 상세 카드" width="820"></p>

## 🔔 데스크톱 알림

새로운 에러를 잡으면 OS 알림이 뜹니다 (macOS 알림 센터, Linux `notify-send`, Windows 풍선 알림).
전설급이면 "🌟 전설의 에러 출현!"으로 바뀝니다.

- 터미널에서 직접 실행할 때만 뜨고, CI(`CI` 환경변수)에서는 뜨지 않습니다
- 끄기: `export ERRDEX_NOTIFY=0` · 항상 켜기: `ERRDEX_NOTIFY=1`
- macOS에서 알림이 안 보이면 시스템 설정 → 알림 → "스크립트 편집기"를 허용하세요

## 💡 alias 팁

매번 `errdex run`을 치기 귀찮다면 셸 설정(`~/.zshrc`, `~/.bashrc`)에 추가하세요.

```bash
alias e='errdex run'
```

이제 `e npm test`, `e python3 app.py`, `e cargo build` 만으로 채집이 시작됩니다.

## 동작 방식

### `errdex run`

- stdout은 그대로 터미널에 연결하고, **stderr만** 파이프로 받아 그대로 보여주면서 분석합니다.
- 원래 명령의 **종료 코드를 그대로** 돌려줍니다. CI나 `&&` 체인에 끼워도 안전합니다.
- `Ctrl-C`를 눌러도 errdex는 살아남아서 기록을 남깁니다 (자식 프로세스만 종료).
  덕분에 `KeyboardInterrupt`도 잡을 수 있습니다.
- 터미널이 TTY면 자식에게 `FORCE_COLOR=1`을 넘겨 색상을 유지합니다.
- 자식이 `SIGSEGV`로 죽으면 **segfault**, `SIGKILL`로 죽으면 **killed**로 기록합니다.
- 명령을 찾지 못하면 그것도 **command not found**로 기록합니다. 오타도 소중한 추억이니까요.
- stderr를 쓰지 않는 도구(일부 테스트 러너 등)는 `<명령> 2>&1 | errdex scan`을 쓰세요.

### 감지 규칙

- 분석 전에 ANSI 색상 코드를 제거하고, 한 번 실행에서 같은 종은 1회만 셉니다.
- 같은 `TypeError`라도 언어를 문맥으로 구분합니다.
  1. `Traceback (most recent call last)`가 있으면 Python
  2. `    at 파일:줄:열` 형태의 스택이나 `node:internal`이 있으면 JavaScript
  3. 둘 다 없으면 명령어 이름(`python`, `pip`, `node`, `npm`, `deno`, `bun` …)으로 판단
- 도감에 없는 에러(예: 직접 만든 `BananaError`, `E0599`)는 **미기록종**으로 따로 저장합니다.

| 분류 | 예시 |
| --- | --- |
| Python | SyntaxError, IndentationError, KeyError, ModuleNotFoundError, RecursionError, KeyboardInterrupt, JSONDecodeError … |
| JS/Node | TypeError, ReferenceError, MODULE_NOT_FOUND, ERR_REQUIRE_ESM, heap out of memory, UnhandledPromiseRejection … |
| 시스템 | ENOENT, EACCES, EADDRINUSE, ECONNREFUSED, ENOSPC, EMFILE, killed … |
| TypeScript | TS2304, TS2322, TS2339, TS2532, TS7006, **TS2589(전설)** … |
| Rust | E0382, E0499, E0502, E0308, E0277, panic! … |
| Go | nil pointer, index out of range, **deadlock(전설)**, concurrent map writes … |
| Java | NullPointerException, OutOfMemoryError, StackOverflowError, ConcurrentModificationException … |
| Shell / git | command not found, Permission denied, merge conflict, push rejected, **unrelated histories(전설)** … |
| npm / pip / Docker / C / curl | ERESOLVE, EINTEGRITY, externally-managed-environment, daemon not running, segfault, (6) Could not resolve host … |

희귀도는 ★1(흔함) ~ ★5(전설)입니다. 전체 목록은 [`src/species.js`](src/species.js)에 있습니다.

## 설정

| 환경변수 | 설명 |
| --- | --- |
| `NO_COLOR` | 설정되어 있으면 색상을 끕니다 (TTY가 아닐 때도 자동으로 꺼짐) |
| `ERRDEX_HOME` | 도감 저장 폴더 (기본값 `~/.errdex`) |
| `ERRDEX_NOTIFY` | `0`이면 데스크톱 알림 끄기, `1`이면 항상 켜기 |

도감 파일은 `~/.errdex/dex.json`이며, 종마다 첫 조우·최근 조우 시각, 횟수, 처음 만난 명령어와 위치, 예시 메시지를 담습니다.
처음 만난 명령어가 기록되므로, 명령줄에 비밀번호나 토큰을 넣는 습관이 있다면 주의하세요.

## 개발

```bash
git clone <repo> && cd errdex
npm test               # node:test 기반 단위 테스트
node scripts/screenshots.mjs   # README 실행 화면 다시 찍기 (macOS + Chrome)
npm link               # 로컬 코드로 errdex 명령 연결
ERRDEX_HOME=/tmp/dex node bin/errdex.js run -- node -e "null.x"   # 실제 도감을 건드리지 않고 실험
```

데스크톱 앱 (`app/`, Electron):

```bash
cd app && npm install
npm start            # 개발 모드 실행
npm run dist:mac     # dmg 빌드 (app/dist)
npm run icons        # 아이콘 다시 만들기 (app/scripts/make-icons.mjs)
```

`v*` 태그를 올리면 GitHub Actions가 macOS·Windows용 설치 파일을 빌드해 Release에 첨부합니다.

새 에러 종을 추가할 때는 기존 사용자의 도감 번호가 밀리지 않도록 `src/species.js`의 **배열 맨 끝**에 추가하고,
`src/detect.js`에 감지 규칙을, `test/detect.test.js`에 샘플을 넣어주세요.

## 라이선스

MIT
