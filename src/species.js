// errdex 도감 데이터.
// 번호(no)는 배열 순서대로 자동 부여된다. 기존 사용자의 도감 번호가 바뀌지 않도록
// 새 종은 반드시 각 언어 그룹이 아니라 "배열 맨 끝"에 추가할 것.

export const TYPES = [
  '문법', '타입', '런타임', '메모리', '의존성', '파일',
  '권한', '네트워크', '동시성', '버전관리', '시스템', '인내심',
];

// id 접두사 → 언어(분류) 이름
export const PREFIX_LANG = {
  py: 'Python',
  js: 'JavaScript',
  errno: '시스템',
  ts: 'TypeScript',
  rust: 'Rust',
  go: 'Go',
  java: 'Java',
  sh: 'Shell',
  git: 'git',
  npm: 'npm',
  pip: 'pip',
  docker: 'Docker',
  c: 'C',
  sig: '시스템',
  curl: 'curl',
  etc: '기타',
};

export const langOf = (id) => PREFIX_LANG[id.split(':')[0]] ?? '기타';

// [id, name, type, rarity, desc]
const RAW = [
  // ── Python ───────────────────────────────────────────────
  ['py:SyntaxError', 'SyntaxError', '문법', 1, '괄호 하나가 가출했다. 파이썬은 끝까지 읽어보지도 않고 화부터 낸다.'],
  ['py:IndentationError', 'IndentationError', '문법', 1, '스페이스 네 칸의 신앙을 저버린 자에게 내려지는 벌. 눈에 보이지 않아 더 무섭다.'],
  ['py:NameError', 'NameError', '런타임', 1, '분명 선언했다고 믿었던 변수. 오타 한 글자가 존재 자체를 지워버렸다.'],
  ['py:TypeError', 'TypeError', '타입', 1, "'str'과 'int'를 더하려는 순간 나타난다. 동적 타이핑의 자유에는 대가가 따른다."],
  ['py:ValueError', 'ValueError', '런타임', 1, "타입은 맞는데 값이 틀렸다. int('열둘')은 파이썬도 못 읽는다."],
  ['py:AttributeError', 'AttributeError', '타입', 1, "'NoneType' object has no attribute… 함수가 return을 잊은 그날부터 시작된다."],
  ['py:KeyError', 'KeyError', '런타임', 1, '딕셔너리에 없는 열쇠로 문을 두드렸다. .get()을 쓰라던 선배의 말이 떠오른다.'],
  ['py:IndexError', 'IndexError', '런타임', 1, '리스트 끝을 한 칸 넘어갔다. off-by-one은 프로그래머의 영원한 동반자다.'],
  ['py:ZeroDivisionError', 'ZeroDivisionError', '런타임', 2, '0으로 나누려는 오만함. 수학 선생님이 하지 말라던 바로 그것.'],
  ['py:ModuleNotFoundError', 'ModuleNotFoundError', '의존성', 1, 'pip install은 했다. 다만 다른 파이썬에. 가상환경의 미로에서 자주 출몰한다.'],
  ['py:ImportError', 'ImportError', '의존성', 2, '모듈은 찾았는데 원하는 이름이 없다. 순환 import의 소용돌이 속에 산다.'],
  ['py:FileNotFoundError', 'FileNotFoundError', '파일', 1, '상대 경로를 믿은 대가. 스크립트를 어디서 실행했는지가 운명을 가른다.'],
  ['py:PermissionError', 'PermissionError', '권한', 2, '파일은 분명 거기 있다. 다만 당신의 것이 아닐 뿐.'],
  ['py:RecursionError', 'RecursionError', '메모리', 3, '자기 자신을 1000번 부르면 파이썬이 뜯어말린다. 종료 조건은 어디로 갔는가.'],
  ['py:MemoryError', 'MemoryError', '메모리', 4, 'RAM을 남김없이 먹어치운 탐욕의 결정체. 노트북 팬 소리가 전조 증상이다.'],
  ['py:KeyboardInterrupt', 'KeyboardInterrupt', '인내심', 2, '기다림의 한계에서 태어난다. 이 에러의 진짜 원인은 코드가 아니라 당신이다.'],
  ['py:JSONDecodeError', 'JSONDecodeError', '런타임', 2, 'Expecting value: line 1 column 1. 대개 JSON 대신 HTML 에러 페이지가 도착했다.'],
  ['py:UnicodeDecodeError', 'UnicodeDecodeError', '런타임', 3, "'utf-8' codec can't decode… 어느 윈도우 PC에서 만든 CSV가 보낸 선물."],
  ['py:AssertionError', 'AssertionError', '런타임', 2, "'절대 일어날 리 없다'고 적어둔 일이 일어났다."],

  // ── JavaScript / Node ────────────────────────────────────
  ['js:TypeError', 'TypeError', '타입', 1, 'Cannot read properties of undefined. 자바스크립트 개발자의 아침 인사.'],
  ['js:ReferenceError', 'ReferenceError', '런타임', 1, 'is not defined. 선언 전에 불렀거나, 애초에 없는 걸 불렀거나.'],
  ['js:SyntaxError', 'SyntaxError', '문법', 1, 'Unexpected token. 괄호가 모자라거나 JSON.parse에 HTML을 먹였다.'],
  ['js:RangeError', 'RangeError', '런타임', 3, 'Invalid array length. 허용 범위 밖의 값을 다루려다 만나는 드문 녀석.'],
  ['js:MaxCallStack', 'Maximum call stack', '메모리', 3, '콜 스택이 하늘 끝까지 쌓였다. 재귀의 바벨탑은 결국 무너진다.'],
  ['js:MODULE_NOT_FOUND', 'MODULE_NOT_FOUND', '의존성', 1, "Cannot find module. 'node_modules 지우고 다시 설치'라는 고대의 주문이 통할 때가 있다."],
  ['js:ERR_MODULE_NOT_FOUND', 'ERR_MODULE_NOT_FOUND', '의존성', 2, 'ESM 세계의 MODULE_NOT_FOUND. import 경로에서 .js를 빼먹으면 어김없이 나타난다.'],
  ['js:ERR_REQUIRE_ESM', 'ERR_REQUIRE_ESM', '의존성', 3, 'require()로 ESM을 부른 죄. CommonJS와 ESM 사이 냉전의 희생자.'],
  ['js:HeapOOM', 'heap out of memory', '메모리', 4, 'JavaScript heap out of memory. --max-old-space-size는 진통제일 뿐 치료제가 아니다.'],
  ['js:UnhandledPromiseRejection', 'UnhandledPromiseRejection', '런타임', 2, 'catch 없는 약속은 결국 깨진다. await를 잊은 그 한 줄을 찾아라.'],

  // ── 시스템 errno ─────────────────────────────────────────
  ['errno:ENOENT', 'ENOENT', '파일', 1, 'No such file or directory. 모든 파일 에러의 조상이자 가장 흔한 개체.'],
  ['errno:EACCES', 'EACCES', '권한', 2, '권한 부족. sudo를 치고 싶은 충동을 이겨내야 진정한 개발자다.'],
  ['errno:EPERM', 'EPERM', '권한', 3, "EACCES보다 단호한 거절. 운영체제가 '안 돼'라고 했으면 안 되는 거다."],
  ['errno:EADDRINUSE', 'EADDRINUSE', '네트워크', 2, '포트는 이미 누가 쓰고 있다. 범인은 대개 어제 끈 줄 알았던 내 서버.'],
  ['errno:ECONNREFUSED', 'ECONNREFUSED', '네트워크', 2, '문을 두드렸지만 아무도 없다. 서버 켜는 걸 잊지 않았는가?'],
  ['errno:ECONNRESET', 'ECONNRESET', '네트워크', 3, "통화 중에 상대가 전화를 끊었다. 사유는 언제나 '네트워크 사정'."],
  ['errno:ETIMEDOUT', 'ETIMEDOUT', '네트워크', 2, '기다리다 지쳤다. 방화벽 뒤 어딘가에서 패킷이 길을 잃었다.'],
  ['errno:ENOSPC', 'ENOSPC', '시스템', 4, '디스크가 가득 찼다. 범인은 Docker 이미지 아니면 node_modules다.'],
  ['errno:EMFILE', 'EMFILE', '시스템', 4, '열린 파일이 너무 많다. ulimit -n이 비명을 지른다.'],

  // ── TypeScript ───────────────────────────────────────────
  ['ts:TS2304', 'TS2304', '타입', 1, 'Cannot find name. import 한 줄이 그리워지는 순간.'],
  ['ts:TS2307', 'TS2307', '의존성', 2, 'Cannot find module or its type declarations. @types를 찾아 떠나는 여정의 시작.'],
  ['ts:TS2322', 'TS2322', '타입', 1, "Type 'A' is not assignable to type 'B'. 타입스크립트와의 대화는 대부분 이 문장으로 시작된다."],
  ['ts:TS2339', 'TS2339', '타입', 1, 'Property does not exist on type. 런타임엔 분명 있는데 컴파일러가 믿어주지 않는다.'],
  ['ts:TS2345', 'TS2345', '타입', 1, 'Argument is not assignable to parameter. 함수와 호출자의 동상이몽.'],
  ['ts:TS2532', 'TS2532', '타입', 2, "Object is possibly 'undefined'. strict 모드가 보내는 걱정 어린 잔소리."],
  ['ts:TS7006', 'TS7006', '타입', 1, "Parameter implicitly has an 'any' type. any를 쓰려면 적어도 솔직하게 써라."],
  ['ts:TS2589', 'TS2589', '타입', 5, 'Type instantiation is excessively deep and possibly infinite. 타입 체조의 끝에서만 만날 수 있는 전설.'],

  // ── Rust ─────────────────────────────────────────────────
  ['rust:E0382', 'E0382', '메모리', 2, 'borrow of moved value. 이미 줘버린 걸 다시 쓰려 했다. 소유권은 냉정하다.'],
  ['rust:E0499', 'E0499', '메모리', 3, '가변 대여는 한 번에 하나만. 두 손으로 동시에 고치려는 욕심이 부른 화.'],
  ['rust:E0502', 'E0502', '메모리', 3, '불변으로 빌려준 걸 가변으로 또 빌릴 순 없다. borrow checker의 대표 기술.'],
  ['rust:E0308', 'E0308', '타입', 1, 'mismatched types. 세미콜론 하나 때문에 ()가 반환되고 있을지도 모른다.'],
  ['rust:E0277', 'E0277', '타입', 2, 'trait bound가 충족되지 않았다. 컴파일러의 제안이 긴 만큼 문제도 깊다.'],
  ['rust:E0433', 'E0433', '의존성', 2, 'failed to resolve. use 문이나 Cargo.toml 어딘가가 비어 있다.'],
  ['rust:E0106', 'E0106', '메모리', 4, "missing lifetime specifier. 'a를 붙이는 순간 새로운 세계가 열린다."],
  ['rust:E0597', 'E0597', '메모리', 4, 'borrowed value does not live long enough. 빌린 것이 주인보다 오래 살 수는 없다.'],
  ['rust:panic', 'panic!', '런타임', 2, "thread 'main' panicked. unwrap()을 믿은 대가는 생각보다 크다."],

  // ── Go ───────────────────────────────────────────────────
  ['go:nil-pointer', 'nil pointer', '메모리', 2, 'nil pointer dereference. if err != nil 한 번 빼먹었을 뿐인데.'],
  ['go:index-out-of-range', 'index out of range', '런타임', 2, '슬라이스 범위를 넘었다. Go는 친절하게 길이까지 알려준다.'],
  ['go:deadlock', 'deadlock', '동시성', 5, 'all goroutines are asleep - deadlock! 모두가 서로를 기다리다 잠들었다. 고요하고 아름다운 전설.'],
  ['go:concurrent-map-writes', 'concurrent map writes', '동시성', 4, '두 고루틴이 맵에 동시에 썼다. 런타임이 즉결 처형한다. sync.Mutex를 잊지 말 것.'],
  ['go:declared-not-used', 'declared and not used', '문법', 1, '선언만 하고 안 썼다. Go 컴파일러는 철저한 미니멀리스트다.'],
  ['go:imported-not-used', 'imported and not used', '문법', 1, '디버깅하려고 넣은 fmt, 지우는 걸 잊었다.'],

  // ── Java ─────────────────────────────────────────────────
  ['java:NullPointerException', 'NullPointerException', '런타임', 1, '10억 달러짜리 실수의 후손. 자바 개발자라면 누구나 한 마리씩 키운다.'],
  ['java:ArrayIndexOutOfBoundsException', 'ArrayIndexOutOfBoundsException', '런타임', 2, '배열 끝 너머를 엿본 자. 이름이 길어서 더 아프다.'],
  ['java:NumberFormatException', 'NumberFormatException', '타입', 1, 'Integer.parseInt("")의 결말. 빈 문자열은 숫자가 아니다.'],
  ['java:ClassNotFoundException', 'ClassNotFoundException', '의존성', 2, '클래스패스 어딘가에서 길을 잃었다. 빌드 설정을 의심하라.'],
  ['java:ConcurrentModificationException', 'ConcurrentModificationException', '동시성', 3, 'for-each로 돌면서 remove를 했다. Iterator가 배신감에 몸을 떤다.'],
  ['java:StackOverflowError', 'StackOverflowError', '메모리', 3, '그 유명한 사이트 이름의 유래. 질문하러 가기 전에 재귀부터 확인하자.'],
  ['java:OutOfMemoryError', 'OutOfMemoryError', '메모리', 4, 'Java heap space. -Xmx를 늘리기 전에 그 캐시부터 의심하라.'],

  // ── Shell ────────────────────────────────────────────────
  ['sh:command-not-found', 'command not found', '시스템', 1, '오타 아니면 PATH 문제. 아니면 아직 설치를 안 했거나.'],
  ['sh:permission-denied', 'Permission denied', '권한', 1, 'chmod +x를 잊은 스크립트의 울음소리.'],
  ['sh:no-such-file', 'No such file or directory', '파일', 1, '탭 자동완성을 믿지 않은 대가.'],

  // ── git ──────────────────────────────────────────────────
  ['git:not-a-repo', 'not a git repository', '버전관리', 1, '엉뚱한 폴더에서 git status를 친 당신. cd부터 하자.'],
  ['git:pathspec', 'pathspec did not match', '버전관리', 1, '그런 파일도 브랜치도 없다. 브랜치 이름 오타는 git이 용서하지 않는다.'],
  ['git:merge-conflict', 'merge conflict', '버전관리', 2, '<<<<<<< HEAD. 두 사람의 진심이 같은 줄에서 충돌했다.'],
  ['git:push-rejected', 'push rejected', '버전관리', 2, '원격이 앞서 있다. --force의 유혹을 이겨내고 pull부터 하자.'],
  ['git:publickey', 'Permission denied (publickey)', '권한', 3, 'SSH 키가 등록되지 않았다. ~/.ssh를 처음 열어보게 되는 계기.'],
  ['git:unrelated-histories', 'unrelated histories', '버전관리', 5, 'refusing to merge unrelated histories. 서로 다른 우주의 두 역사가 마주쳤다. 전설로 기록된다.'],

  // ── npm ──────────────────────────────────────────────────
  ['npm:ERESOLVE', 'ERESOLVE', '의존성', 3, 'peer dependency 지옥의 문지기. --legacy-peer-deps는 문을 부수는 방법일 뿐.'],
  ['npm:E404', 'E404', '의존성', 2, '그런 패키지는 없다. 이름 오타이거나, 누군가 unpublish했거나.'],
  ['npm:ELIFECYCLE', 'ELIFECYCLE', '런타임', 1, 'npm 스크립트가 실패했다. 진짜 범인은 이 메시지 위쪽에 숨어 있다.'],
  ['npm:EINTEGRITY', 'EINTEGRITY', '의존성', 4, '체크섬이 맞지 않는다. npm cache clean --force가 출동할 차례.'],

  // ── pip ──────────────────────────────────────────────────
  ['pip:externally-managed', 'externally-managed-environment', '의존성', 3, '시스템 파이썬은 건드리지 말라는 OS의 경고장. venv를 만들 시간이다.'],
  ['pip:no-matching-distribution', 'No matching distribution', '의존성', 2, '맞는 버전이 없다. 파이썬이 너무 새것이거나 너무 낡았다.'],

  // ── Docker ───────────────────────────────────────────────
  ['docker:daemon-not-running', 'daemon not running', '시스템', 2, 'Cannot connect to the Docker daemon. 고래가 아직 잠에서 깨지 않았다.'],
  ['docker:port-allocated', 'port already allocated', '네트워크', 2, '포트가 이미 할당됐다. docker ps 속 잊혀진 컨테이너가 범인.'],

  // ── C / 시그널 ───────────────────────────────────────────
  ['c:undefined-reference', 'undefined reference', '의존성', 2, '선언은 있는데 정의가 없다. 링커는 -l 옵션 하나를 기다리고 있다.'],
  ['c:segfault', 'segfault', '메모리', 3, 'Segmentation fault (core dumped). 포인터가 허락받지 않은 땅을 밟았다.'],
  ['sig:killed', 'killed', '시스템', 4, 'SIGKILL. 유언도 없이 사라졌다. OOM killer의 짓일 가능성이 높다.'],

  // ── curl ─────────────────────────────────────────────────
  ['curl:6', '(6) Could not resolve host', '네트워크', 2, 'DNS가 그런 주소는 모른단다. URL 오타 아니면 와이파이.'],
  ['curl:7', '(7) Failed to connect', '네트워크', 2, '호스트는 찾았지만 문이 닫혀 있다. 포트 번호를 다시 확인하자.'],
];

export const SPECIES = RAW.map(([id, name, type, rarity, desc], i) => ({
  no: i + 1,
  id,
  name,
  lang: langOf(id),
  type,
  rarity,
  desc,
}));

export const TOTAL = SPECIES.length;
export const byId = new Map(SPECIES.map((s) => [s.id, s]));
export const byNo = new Map(SPECIES.map((s) => [s.no, s]));

// 도감 목록에 보여줄 언어 순서
export const LANG_ORDER = [...new Set(SPECIES.map((s) => s.lang))];

export const ERRNO_CODES = SPECIES.filter((s) => s.id.startsWith('errno:')).map((s) => s.name);

export const formatNo = (no) => '#' + String(no).padStart(3, '0');
