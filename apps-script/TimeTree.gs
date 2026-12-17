/**
 * TimeTree 연동 (비공식)
 *
 * TimeTree 공식 API는 2023년 12월에 종료되었다. 여기서는 TimeTree 웹 버전이 내부에서 쓰는
 * API(timetreeapp.com/api/v1)를 호출해 cheers 공유 캘린더에 예약 일정을 만들고, 고치고, 지운다.
 * TimeTree가 웹을 바꾸면 예고 없이 멈출 수 있다. 그래서 다음을 지킨다.
 *  - 원본은 구글 시트와 구글 캘린더다. TimeTree는 그 사본이다.
 *  - 연동 전용 TimeTree 계정(이메일 가입)을 쓴다. 개인 계정이나 cheers 계정을 쓰지 않는다.
 *  - 실패하면 FLARE_EMAIL로 '수동 입력 필요' 메일을 보내고, 시트 timetreeStatus 칸에 오류를 남긴다.
 *  - 호출은 예약 확정·변경·취소 때만 한다. 주기적으로 긁어 오지 않는다.
 *
 * 스크립트 속성 (저장소·채팅에 적지 않는다)
 *  TIMETREE_EMAIL, TIMETREE_PASSWORD : 연동 전용 TimeTree 계정
 *  TIMETREE_CALENDAR_ID              : cheers 공유 캘린더의 내부 ID (listTimeTreeCalendars로 확인)
 * 세 값 중 하나라도 비어 있으면 아무것도 하지 않는다.
 */

var TT_API = 'https://timetreeapp.com/api/v1';
var TT_WEB = 'https://timetreeapp.com';
var TT_AGENT = 'web/2.1.0/ja';

function ttEnabled_() {
  return !!(prop_('TIMETREE_EMAIL', '') && prop_('TIMETREE_PASSWORD', '') && prop_('TIMETREE_CALENDAR_ID', ''));
}

// ---------- 세션 ----------
function ttCookie_(resp) {
  var h = resp.getAllHeaders()['Set-Cookie'];
  var list = [].concat(h || []);
  for (var i = 0; i < list.length; i++) {
    var m = /(?:^|;\s*)_session_id=([^;]+)/.exec(list[i]);
    if (m) return m[1];
  }
  return '';
}

function ttLogin_() {
  var resp = UrlFetchApp.fetch(TT_API + '/auth/email/signin', {
    method: 'put', contentType: 'application/json', muteHttpExceptions: true, followRedirects: false,
    headers: { 'X-Timetreea': TT_AGENT },
    payload: JSON.stringify({ uid: prop_('TIMETREE_EMAIL'), password: prop_('TIMETREE_PASSWORD'),
                              uuid: Utilities.getUuid().replace(/-/g, '') })
  });
  if (resp.getResponseCode() !== 200) throw new Error('TimeTree 로그인 실패 (' + resp.getResponseCode() + ')');
  var sid = ttCookie_(resp);
  if (!sid) throw new Error('TimeTree 로그인 응답에 세션이 없다');
  var html = UrlFetchApp.fetch(TT_WEB + '/calendars', {
    muteHttpExceptions: true, headers: { 'X-Timetreea': TT_AGENT, Cookie: '_session_id=' + sid }
  }).getContentText();
  var m = /<meta[^>]+name="csrf-token"[^>]+content="([^"]+)"/.exec(html) ||
          /<meta[^>]+content="([^"]+)"[^>]+name="csrf-token"/.exec(html);
  if (!m) throw new Error('TimeTree CSRF 토큰을 찾지 못했다');
  var s = { sid: sid, csrf: m[1] };
  CacheService.getScriptCache().put('tt_session', JSON.stringify(s), 6 * 3600);
  return s;
}

function ttSession_(fresh) {
  if (!fresh) {
    var c = CacheService.getScriptCache().get('tt_session');
    if (c) return JSON.parse(c);
  }
  return ttLogin_();
}

function ttRequest_(method, path, body) {
  for (var attempt = 0; attempt < 2; attempt++) {
    var s = ttSession_(attempt > 0);
    var opt = { method: method, muteHttpExceptions: true,
                headers: { 'X-Timetreea': TT_AGENT, Cookie: '_session_id=' + s.sid, 'X-CSRF-Token': s.csrf } };
    if (body) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(body); }
    var resp = UrlFetchApp.fetch(TT_API + path, opt);
    var code = resp.getResponseCode();
    if ((code === 401 || code === 422) && attempt === 0) continue; // 세션·CSRF 갱신 후 한 번 더
    if (code < 200 || code >= 300) throw new Error('TimeTree ' + method.toUpperCase() + ' ' + path + ' → ' + code);
    var text = resp.getContentText();
    return text ? JSON.parse(text) : {};
  }
}

function ttUserId_() {
  var cache = CacheService.getScriptCache();
  var id = cache.get('tt_user_id');
  if (id) return Number(id);
  var u = ttRequest_('get', '/user').user || {};
  if (!u.id) throw new Error('TimeTree 사용자 ID를 읽지 못했다');
  cache.put('tt_user_id', String(u.id), 21600);
  return u.id;
}

// ---------- 예약과 동기화 ----------
function ttEventBody_(r) {
  var p = PRODUCTS[r.product];
  var start = new Date(r.date + 'T' + r.time + ':00+09:00').getTime();
  return {
    title: p.name.ja + ' ' + r.people + '名 ' + r.time + '集合 (' + r.bookingId + ')',
    all_day: false,
    start_at: start, start_timezone: TZ,
    end_at: start + TOUR_MINUTES * 60000, end_timezone: TZ,
    note: calendarDescription_(r) + '\n\n※Flare Diveの予約システムが自動で登録しています。変更はFlare Diveまでご連絡ください。',
    location: '宜野湾マリン支援センター 駐車場'
  };
}

// 예약 상태에 맞춰 TimeTree 일정을 만들고, 고치고, 지운다. 실패해도 예외를 밖으로 던지지 않는다.
function syncTimeTree_(r) {
  if (!ttEnabled_()) return;
  var cal = encodeURIComponent(prop_('TIMETREE_CALENDAR_ID'));
  var active = r.status === STATUS.CONFIRMED || r.status === STATUS.CHANGED || r.status === STATUS.DONE;
  try {
    if (!active) {
      if (r.timetreeEventId) ttRequest_('delete', '/calendar/' + cal + '/event/' + encodeURIComponent(r.timetreeEventId));
      setCell_(r._row, 'timetreeEventId', '');
      setCell_(r._row, 'timetreeStatus', '삭제 ' + now_());
      return;
    }
    var body = ttEventBody_(r);
    if (r.timetreeEventId) {
      ttRequest_('put', '/calendar/' + cal + '/event/' + encodeURIComponent(r.timetreeEventId), body);
      setCell_(r._row, 'timetreeStatus', '수정 ' + now_());
    } else {
      body.label_id = 1;
      body.category = 1;
      body.attendees = [ttUserId_()];
      body.recurrences = [];
      body.alerts = [];
      body.attachment = { virtual_user_attendees: [] };
      var res = ttRequest_('post', '/calendar/' + cal + '/event', body);
      var ev = res.event || res;
      if (!ev || !ev.id) throw new Error('TimeTree 응답에 일정 ID가 없다');
      setCell_(r._row, 'timetreeEventId', String(ev.id));
      setCell_(r._row, 'timetreeStatus', '등록 ' + now_());
    }
  } catch (err) {
    console.error('TimeTree 동기화 실패 ' + r.bookingId + ': ' + err);
    setCell_(r._row, 'timetreeStatus', '오류 ' + now_() + ': ' + String(err.message || err).slice(0, 200));
    ttAlert_(r, err);
  }
}

function ttAlert_(r, err) {
  var what = { '확정': '새 일정 등록', '변경': '일정 수정', '진행완료': '일정 수정' }[r.status] || '일정 삭제';
  var body = [
    'TimeTree 자동 반영에 실패했습니다. cheers 공유 TimeTree에 직접 ' + what + '해 주십시오.',
    '구글 시트와 구글 캘린더에는 정상 반영되어 있습니다.',
    '',
    '예약번호: ' + r.bookingId,
    '상태: ' + r.status,
    '상품: ' + PRODUCTS[r.product].name.ko,
    '날짜·시간: ' + r.date + ' ' + r.time + ' 집합',
    '인원: ' + r.people + '명',
    '',
    '오류: ' + String(err.message || err),
    '',
    '같은 오류가 반복되면 TimeTree 웹 변경이나 계정 문제일 수 있습니다. 편집기에서 checkTimeTree를 실행해 확인해 주십시오.',
    '직접 입력한 뒤 다시 자동으로 맞추려면 해당 행의 timetreeStatus 칸을 비우고 retryTimeTree를 실행하십시오.'
  ].join('\n');
  MailApp.sendEmail({ to: prop_('FLARE_EMAIL'), subject: '[TimeTree 수동 입력 필요] ' + r.bookingId + ' ' + r.date + ' ' + r.time,
                      body: body, name: prop_('SENDER_NAME', 'Flare Dive') });
}

// ---------- 편집기에서 직접 실행하는 함수 ----------

// 연동 계정이 볼 수 있는 TimeTree 캘린더 이름과 ID를 로그로 보여 준다.
// cheers 공유 캘린더의 ID를 TIMETREE_CALENDAR_ID에 넣는다.
function listTimeTreeCalendars() {
  var data = ttRequest_('get', '/calendars?since=0');
  (data.calendars || []).forEach(function (c) {
    if (!c.deactivated_at) console.log(c.name + '  →  ' + c.id);
  });
}

// 로그인과 캘린더 접근만 확인한다. 일정은 만들지 않는다.
function checkTimeTree() {
  ttSession_(true);
  var id = prop_('TIMETREE_CALENDAR_ID');
  var found = (ttRequest_('get', '/calendars?since=0').calendars || []).filter(function (c) { return String(c.id) === String(id); })[0];
  console.log(found ? '정상: 로그인 성공, 캘린더 「' + found.name + '」에 접근 가능' : '로그인은 됐지만 TIMETREE_CALENDAR_ID 캘린더가 목록에 없다');
}

// 테스트 일정을 만들고 30초 뒤 시간을 바꾼 다음 지운다. 공유 캘린더에 잠깐 보인다.
function testTimeTree() {
  var cal = encodeURIComponent(prop_('TIMETREE_CALENDAR_ID'));
  var r = { bookingId: 'TEST', product: 'snorkel', date: addDays_(jstToday_(), 7), time: '10:00', people: 2,
            leadName: 'テスト', phone: '-', lang: 'ko', participants: [], note: '' };
  var body = ttEventBody_(r);
  body.title = '【テスト・すぐ削除されます】' + body.title;
  body.label_id = 1; body.category = 1; body.attendees = [ttUserId_()]; body.recurrences = []; body.alerts = [];
  body.attachment = { virtual_user_attendees: [] };
  var ev = ttRequest_('post', '/calendar/' + cal + '/event', body);
  ev = ev.event || ev;
  console.log('생성: ' + ev.id);
  Utilities.sleep(30000);
  ttRequest_('put', '/calendar/' + cal + '/event/' + encodeURIComponent(ev.id), { start_at: body.start_at + 3600000, end_at: body.end_at + 3600000, start_timezone: TZ, end_timezone: TZ });
  console.log('수정: 1시간 뒤로 이동');
  Utilities.sleep(30000);
  ttRequest_('delete', '/calendar/' + cal + '/event/' + encodeURIComponent(ev.id));
  console.log('삭제 완료');
}

// timetreeStatus가 비어 있거나 '오류'인 활성 예약을 다시 맞춘다.
function retryTimeTree() {
  rows_().forEach(function (r) {
    var st = String(r.timetreeStatus || '');
    var active = r.status === STATUS.CONFIRMED || r.status === STATUS.CHANGED;
    if (active && (st === '' || st.indexOf('오류') === 0)) syncTimeTree_(r);
  });
}
