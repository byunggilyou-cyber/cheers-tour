# cheers-tour

Flare Dive가 판매하고 Dive Shop cheers가 진행하는 기노완 보트 스노클링·체험다이빙 예약 사이트 (한국어·영어).

- 판매·결제·문의: Flare Dive / 진행·안전·보험: Dive Shop cheers
- 정적 사이트(GitHub Pages) + Square 결제 링크 + Google Apps Script(예약 기록·메일 자동 발송). 추가 유료 서비스 없음.

## 구조

| 경로 | 내용 |
| --- | --- |
| `src/ko`, `src/en` | 페이지 본문 조각. 문구는 여기서 고친다 |
| `ko/`, `en/` | `python3 build.py`로 만든 결과물 (직접 고치지 않는다) |
| `assets/config.js` | Apps Script URL, 문의 이메일, 가격·연령·인원·집합 시간 |
| `assets/app.js` | 예약 폼 검증, 동행자 공유 버튼 |
| `apps-script/` | Google Apps Script 코드 (예약 처리, Square, 메일 템플릿) |
| `tests/` | 가짜 시트·메일·결제로 돌리는 시험. 실제 예약은 만들어지지 않는다 |

문구를 고친 뒤에는 `python3 build.py`를 실행하고 커밋한다. 가격·나이·인원·시간·취소 수수료가 페이지, 메일, 서버 코드에서 서로 다르거나 한쪽 언어만 고치면 `검사 실패`가 나오고 멈춘다.

### 고칠 때 지킬 것 (플레어다이브 양식에서 실제로 생긴 문제)
- 폼이나 서버 코드를 고치면 `node tests/server.test.js`와 `node tests/form.test.js`를 돌린다. 한국어와 영어 폼으로 각각 예약해 보고, 메일이 그 언어로 가는지 확인한다.
- Apps Script는 저장만 하면 자동 실행(결제 확인, 안내 메일)만 새 코드로 돌고 예약 접수는 예전 코드로 돈다. 저장한 뒤 반드시 배포 > 배포 관리 > 수정 > 새 버전으로 배포한다. 웹 앱 주소 뒤에 `?action=version`을 붙여 열면 배포된 버전이 나온다. `Code.gs`의 `CODE_VERSION`과 같아야 한다.
- 참가 조건이나 취소 규정은 `src/<언어>/terms.html`에서 고친다. 예약 폼은 이 내용을 그대로 가져온다. 고친 날짜를 `TERMS_VERSION`에 적으면 예약마다 어떤 규정에 동의했는지 시트에 남는다.
- 건강 조건과 필요한 서류는 cheers 홈페이지(cheers.blue/menu.html)와 액티비티 재팬 상품 페이지(plan/27574, plan/27510)와 같게 유지한다. 나이는 미팅에서 정한 값(6~60세, 12~55세)을 쓴다. 원문의 "60세 이상 진단서"는 스노클링 상한에 맞춰 "60세"로 적는다. 보호자 동의서는 원문과 달리 서명만 받는다(12/29 유 결정). 임산부와 심한 지병이 있는 분은 참가할 수 없고, 목록에 적힌 질환은 예약 전 문의, 그 밖의 만성 질환·정기 복용 약은 의사 진단서가 필요하다(12/29에 두 곳의 원문을 다시 확인). 현장 면책 동의서는 cheers가 준비하므로 사이트에 적지 않는다.
- 요금과 조건을 다시 확인했으면 `build.py`의 `CHECKED` 날짜를 바꾼다.

## 오픈 전 설정

### 1. Square
1. Square 개발자 대시보드에서 애플리케이션을 만들고 Access Token과 Location ID를 확인한다. 테스트는 Sandbox 값으로 한다.

### 2. 구글 시트와 Apps Script
1. Flare Dive 구글 계정으로 새 구글 시트를 만든다.
2. 확장 프로그램 > Apps Script에서 `apps-script/` 의 `Code.gs`, `Mail.gs`, `TimeTree.gs`, `appsscript.json` 내용을 붙여 넣는다.
3. 프로젝트 설정 > 스크립트 속성에 아래 값을 넣는다.

| 속성 | 값 |
| --- | --- |
| `SHEET_ID` | 시트 URL의 `/d/` 와 `/edit` 사이 문자열 |
| `SQUARE_ACCESS_TOKEN` | Square Access Token |
| `SQUARE_LOCATION_ID` | Square Location ID |
| `SQUARE_ENV` | `sandbox` (테스트) 또는 `production` |
| `SITE_BASE_URL` | `https://tour.flaredive.com` (주소 연결 전에는 `https://byunggilyou-cyber.github.io/cheers-tour`) |
| `FLARE_EMAIL` | 알림과 손님 메일 사본을 받을 Flare Dive 이메일 |
| `CONTACT_EMAIL` | (선택) 손님에게 보여 주고 답장을 받을 이메일. 비우면 `FLARE_EMAIL`을 쓴다. `assets/config.js`의 `CONTACT_EMAIL`과 같게 한다 |
| `CHEERS_EMAIL` | (선택) 예약 알림 메일을 받을 cheers 이메일. 비우면 메일 없이 TimeTree로만 공유 |
| `MAIL_FROM` | (선택) 손님 메일을 보내는 주소: `marine-tour@flaredive.com`. Resend에서 도메인 인증을 마친 뒤에 넣는다. 비우면 스크립트를 실행하는 구글 계정에서 보낸다 |
| `RESEND_API_KEY` | (선택) [Resend](https://resend.com) API 키(권한은 Sending access). `MAIL_FROM`과 함께 있어야 쓴다. 저장소·채팅·메일에는 적지 않는다 |
| `SENDER_NAME` | cheers와 Flare에 가는 알림의 보내는 사람 이름 (기본값 Flare Dive). 손님 메일에는 `Mail.gs`의 `sender`(사이트 이름)를 쓴다 |
| `REVIEW_URL` | (선택) 후기 링크. 비우면 후기 요청 메일을 보내지 않는다 |
| `TIMETREE_EMAIL` / `TIMETREE_PASSWORD` | (선택) 연동 전용 TimeTree 계정. 아래 4번 참고 |
| `TIMETREE_CALENDAR_ID` | (선택) cheers 공유 TimeTree 캘린더 ID. `listTimeTreeCalendars`로 확인 |
| `CALENDAR_ID` | (선택) cheers와 공유할 구글 캘린더 ID. 비우면 캘린더에 일정을 만들지 않는다 |

4. 편집기에서 `checkSetup` 으로 빠진 설정이 없는지 보고, `setup` 을 한 번 실행한다(코드를 새로 붙여 넣은 뒤에도 다시 실행한다). 시트 머리글과 시간대, 정산 시트, 트리거(5분마다 결제 확인, 매일 9시 리마인드·후기, 상태 변경 알림)가 만들어진다.
5. `testMails` 를 실행해 FLARE_EMAIL로 확정 메일·리마인드·cheers 알림 견본을 받아 본다.
6. 배포 > 새 배포 > 웹 앱, 실행 계정은 나, 액세스는 모든 사용자로 배포하고 URL을 `assets/config.js` 의 `APPS_SCRIPT_URL` 에 넣는다.

### 3. cheers 공유 캘린더 (선택)
1. Flare Dive 구글 계정의 구글 캘린더에서 새 캘린더(예: cheers 예약)를 만든다.
2. 캘린더 설정 > 특정 사용자와 공유에 cheers 구글 계정을 '모든 일정 세부정보 보기'로 추가한다.
3. 같은 설정 화면의 '캘린더 ID'를 스크립트 속성 `CALENDAR_ID`에 넣는다.

확정되면 일정(상품·인원·집합 시간, 설명에 참가자 신장·체중·발 사이즈·안경)이 생기고, 상태를 변경으로 바꾸면 날짜·시간이 고쳐지고, 취소·기상중지로 바꾸면 일정이 지워진다. 확정된 예약의 날짜·집합 시간·인원·대표자·전화·참가자·요청 사항 칸을 고치면 일정에 바로 반영된다. cheers에 변경 메일까지 보내려면 고친 뒤 상태를 변경으로 바꾼다.

### 4. cheers 공유 TimeTree 자동 반영 (선택, 비공식)
TimeTree 공식 API는 2023년 12월에 끝났다. `TimeTree.gs`는 TimeTree 웹 버전의 내부 API를 쓰므로 예고 없이 멈출 수 있고, 계정이 정지될 위험이 있다. 원본은 시트와 구글 캘린더이며 TimeTree는 사본이다.

1. 연동 전용 TimeTree 계정을 **이메일로** 새로 만든다(구글·애플 로그인 계정은 쓸 수 없다). 이름은 예: Flare Dive 予約システム.
2. 그 계정으로 예약 공유 캘린더를 만들고, 초대 링크를 cheers 스태프에게 보낸다. (현재: 「cheers × Flare Dive」)
3. 스크립트 속성에 `TIMETREE_EMAIL`, `TIMETREE_PASSWORD`를 넣는다. 저장소·채팅·메일에는 적지 않는다.
4. 편집기에서 `listTimeTreeCalendars`를 실행해 로그에 나온 cheers 캘린더 ID를 `TIMETREE_CALENDAR_ID`에 넣는다.
5. `checkTimeTree`로 로그인·접근을 확인하고, `testTimeTree`로 테스트 일정 생성→1시간 이동→삭제를 확인한다(약 1분, cheers 캘린더에 잠깐 보인다).

확정·변경·취소·기상중지 때 TimeTree 일정이 함께 바뀐다. 실패하면 FLARE_EMAIL로 '[TimeTree 수동 입력 필요]' 메일이 가고 `TimeTree 상태` 칸에 오류가 남는다. 손으로 고친 뒤에는 `retryTimeTree`로 다시 맞출 수 있다. TimeTree 화면에서 직접 고친 내용은 다음 자동 수정 때 덮어써진다.

**휴무일 읽기**: cheers가 같은 캘린더에 제목에 「休み」「中止」(또는 休業·定休·欠航·催行なし·貸切)가 들어간 일정을 넣으면, 예약 폼에서 그 시간대가 '마감'으로 바뀌고 서버도 결제 전에 막는다. 하루 종일 일정은 그날 전체, 시간이 있는 일정은 투어 시간(집합~해산)과 겹치는 시간대만 닫는다. 30분마다(`refreshClosed` 트리거) 읽고, 폼은 10분 캐시를 쓴다. 이미 확정된 예약이 휴무 시간대에 걸리면 FLARE_EMAIL로 '[확인 필요]' 메일이 한 번 간다. 읽기에 실패하면 마지막으로 읽은 휴무일로 막고 '[TimeTree 휴무일 읽기 실패]' 메일을 보낸다(6시간에 한 번). 키워드는 스크립트 속성 `CLOSED_KEYWORDS`(쉼표 구분)로 바꿀 수 있다. 편집기에서 `showClosed`를 실행하면 지금 읽힌 휴무 시간대가 로그에 나온다. 반복 일정은 첫 회만 본다. `setup`을 다시 실행해야 `refreshClosed` 트리거가 생긴다.

### 5. GitHub Pages
저장소 Settings > Pages에서 Branch를 `main` / `(root)` 로 지정한다.

### 6. tour.flaredive.com 연결
1. flaredive.com의 DNS(Cloudflare)에 CNAME 레코드를 추가한다. 이름 `tour`, 대상 `byunggilyou-cyber.github.io`, 프록시는 끈다(DNS 전용).
2. 저장소 Settings > Pages > Custom domain에 `tour.flaredive.com`을 넣고 저장한다. 확인이 끝나면 Enforce HTTPS를 켠다. DNS보다 먼저 저장하면 사이트가 열리지 않는다.
3. 스크립트 속성 `SITE_BASE_URL`을 `https://tour.flaredive.com`으로 바꾼다.

### 7. 검색·AI 공개
`build.py`의 `PUBLIC`이 `False`인 동안에는 모든 페이지에 noindex가 들어간다. Square 실제 결제, 문의 이메일, 特商法 표기를 마친 뒤 `True`로 바꾸고 `python3 build.py`를 실행한다.
`robots.txt`, `sitemap.xml`(공개 뒤에만), `llms.txt`와 상품·FAQ 구조화 데이터도 `build.py`가 만든다. 특정상거래법 빈칸이나 예시 이메일이 남아 있으면 공개로 바꿔도 빌드가 멈춘다. 구글·네이버·Bing 소유 확인 값은 `VERIFY`에 넣는다. 가격·연령·인원·시간은 `assets/config.js`에서 읽는다.

## 운영

- 시트 `bookings` 의 `상태`: 결제대기 → 확정 → 진행완료. 변경·취소·기상중지로 바꾸면 cheers에 알림 메일이 가고, 공유 캘린더도 함께 바뀐다.
- 카드가 아닌 방법으로 요금을 받았으면 상태를 확정으로 바꾼다. 남은 결제 링크가 지워지고 확정 메일이 나간다.
- 확정 메일을 다시 보내려면 `확정 메일` 칸을 비운다. 5분 안에 다시 나간다. 손님에게 보낸 메일은 모두 FLARE_EMAIL에도 숨은 참조로 온다.
- `참가자` 칸은 한 줄에 한 명이고 `|`로 나뉜다. 값만 고치고 항목 이름(키, 몸무게, 신발 등)은 그대로 둔다. 메일과 일정은 이 칸을 읽어 만든다.
- 환불은 Square 대시보드에서 사람이 확인한 뒤 실행한다. 자동으로 돈이 나가지 않는다.
- 월말·연말 정산: `정산` 시트에 연도별, 월별, 월별·상품별 합계(예약 건수, 인원, 매출, cheers 지급액, Flare 몫)가 자동으로 나온다. 투어 날짜 기준이고, 투어 다음 날부터 자동으로 더한다. 취소와 기상중지는 빠지므로 투어가 없어졌으면 상태를 꼭 바꾼다. cheers 청구서는 월별·상품별 표와 비교한다. Flare 몫은 Square 수수료를 빼기 전 금액이고, 취소 수수료로 받은 금액은 들어 있지 않다.
- Square에서는 플레어다이브와 같은 지점을 쓴다. 투어 결제는 상품명이 Boat Snorkeling 또는 Boat Discover Scuba Diving으로 시작하고 CH로 시작하는 예약번호가 붙는다.
- 결제 기한은 접수 후 24시간이고, 투어 3일 전 밤 12시를 넘기지 않는다(마감 직전 접수는 30분 보장). 기한이 지나면 만료로 바뀌고 결제 링크가 삭제된다.
- 같은 이메일의 결제대기 예약은 3건까지 받는다.
