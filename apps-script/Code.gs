/**
 * Flare Dive × Dive Shop cheers 예약 처리 (Google Apps Script)
 *
 * 흐름
 *  1. 사이트 예약 폼 → doPost: 검증 → Square 결제 링크 생성 → 시트에 '결제대기'로 기록 → 결제 URL 반환
 *  2. checkPayments (5분마다): Square 주문을 확인해 결제가 끝난 건을 '확정'으로 바꾸고
 *     손님 확정 메일 + cheers 알림 메일을 보낸다
 *  3. dailyJobs (매일 오전): 2일 전 리마인드, 다음 날 후기 요청
 *  4. onStatusEdit (시트 편집): 상태를 '변경'·'취소'·'기상중지'로 바꾸면 cheers에 다시 알린다
 *  6. TimeTree (TIMETREE_EMAIL 등을 넣은 경우): 같은 시점에 cheers 공유 TimeTree에도
 *     일정을 만들고 고치고 지운다. 실패하면 FLARE_EMAIL로 '수동 입력 필요' 메일을 보낸다 (TimeTree.gs)
 *  5. 공유 캘린더 (CALENDAR_ID를 넣은 경우): 확정되면 일정을 만들고, 변경되면 고치고,
 *     취소·기상중지되면 지운다. cheers는 이 캘린더를 구독해 날짜별 예약을 본다
 *
 * 설정값은 [프로젝트 설정 > 스크립트 속성]에 넣는다. README.md 참고.
 */

var PRODUCTS = {
  snorkel: { price: 6800, cheers: 4760, minAge: 6, maxAge: 60, maxPeople: 9, guide: 'guide-snorkeling.html',
             name: { ko: '보트 스노클링', en: 'Boat Snorkeling', ja: 'ボートシュノーケル' } },
  diving:  { price: 11800, cheers: 8260, minAge: 12, maxAge: 55, maxPeople: 5, guide: 'guide-diving.html',
             name: { ko: '보트 체험다이빙', en: 'Boat Discover Scuba Diving', ja: 'ボート体験ダイビング' } }
};
var TIMES = ['08:00', '10:00', '12:00', '14:00'];
var MIN_PEOPLE = 2, LEAD_DAYS = 3; // 최대 인원은 상품별 maxPeople
var MAX_PENDING = 3;  // 같은 이메일로 동시에 둘 수 있는 결제대기 건수
var PAY_HOURS = 24;   // 결제 기한
var PAY_MIN_MINUTES = 30; // 예약 마감 직전에 접수해도 보장하는 결제 시간
var TZ = 'Asia/Tokyo';
var SHEET_NAME = 'bookings';
var SQUARE_VERSION = '2025-10-16';

var STATUS = { PENDING: '결제대기', CONFIRMED: '확정', CHANGED: '변경', CANCELLED: '취소',
               DONE: '진행완료', WEATHER: '기상중지', EXPIRED: '만료' };

var COLUMNS = [
  'bookingId', 'createdAt', 'status', 'lang', 'product', 'date', 'time', 'people',
  'unitPrice', 'total', 'cheersUnit', 'cheersTotal', 'leadName', 'email', 'phone', 'messenger',
  'participants', 'note', 'paymentLinkId', 'orderId', 'checkoutUrl', 'paidAt',
  'confirmMailAt', 'cheersNotifiedAt', 'reminderAt', 'reviewAt', 'memo', 'calendarEventId', 'timetreeEventId', 'timetreeStatus'
];
var TOUR_MINUTES = 165; // 집합부터 해산까지 약 2시간 45분

// ---------- 설정 ----------
function prop_(key, fallback) {
  var v = PropertiesService.getScriptProperties().getProperty(key);
  if (v === null || v === '') {
    if (fallback !== undefined) return fallback;
    throw new Error('스크립트 속성 ' + key + ' 이(가) 비어 있다');
  }
  return v;
}

function sheet_() {
  var ss = SpreadsheetApp.openById(prop_('SHEET_ID'));
  return ss.getSheetByName(SHEET_NAME);
}

// ---------- 최초 1회 실행 ----------
function setup() {
  var ss = SpreadsheetApp.openById(prop_('SHEET_ID'));
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  sh.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]).setFontWeight('bold');
  sh.setFrozenRows(1);
  var statusCol = COLUMNS.indexOf('status') + 1;
  var rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(Object.keys(STATUS).map(function (k) { return STATUS[k]; }), true).build();
  sh.getRange(2, statusCol, 1000, 1).setDataValidation(rule);

  // 월별 정산 시트: 진행완료 인원 × cheers 지급액
  var st = ss.getSheetByName('settlement') || ss.insertSheet('settlement');
  st.clear();
  st.getRange('A1').setValue('월별 정산 (상태가 진행완료인 예약만 집계)');
  st.getRange('A2').setFormula(
    '=QUERY(bookings!A:AD,"select year(F)*100+month(F)+1, E, sum(H), sum(L) where C = \'' + STATUS.DONE +
    '\' group by year(F)*100+month(F)+1, E label year(F)*100+month(F)+1 \'연월(YYYYMM)\', sum(H) \'인원\', sum(L) \'cheers 지급액(엔)\'",1)');

  // 트리거
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('checkPayments').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('dailyJobs').timeBased().atHour(9).everyDays(1).inTimezone(TZ).create();
  ScriptApp.newTrigger('refreshClosed').timeBased().everyMinutes(30).create();
  ScriptApp.newTrigger('onStatusEdit').forSpreadsheet(ss).onEdit().create();
}

// ---------- 웹 앱 ----------
function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var b = validate_(data);
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (pendingCount_(b.email) >= MAX_PENDING) throw new Error('too many pending');
      b.bookingId = newId_();
      var link = createPaymentLink_(b);
      b.paymentLinkId = link.id;
      b.orderId = link.order_id;
      b.checkoutUrl = link.url;
      appendBooking_(b);
    } finally {
      lock.releaseLock();
    }
    return json_({ ok: true, bookingId: b.bookingId, checkoutUrl: b.checkoutUrl });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: String(err.message || err) });
  }
}

// 결제 후 감사 페이지에서 즉시 확인할 때 쓴다: ?action=check&b=예약번호
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'check' && p.b) {
    var status = checkOne_(String(p.b));
    return json_({ ok: true, status: status });
  }
  // 예약 폼이 휴무 시간대를 받아 간다: ?action=closed
  if (p.action === 'closed') {
    var closed = {};
    try { closed = closedSlots_(); } catch (err) { closed = closedStored_(); }
    return json_({ ok: true, closed: closed });
  }
  return json_({ ok: true });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- 검증 ----------
function jstToday_() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
}
function addDays_(isoDate, n) {
  var d = new Date(isoDate + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function validate_(d) {
  var lang = d.lang === 'en' ? 'en' : 'ko';
  var p = PRODUCTS[d.product];
  if (!p) throw new Error('invalid product');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) throw new Error('invalid date');
  if (d.date < addDays_(jstToday_(), LEAD_DAYS)) throw new Error('booking closes ' + LEAD_DAYS + ' days before the tour');
  if (TIMES.indexOf(d.time) < 0) throw new Error('invalid time');
  if (isClosed_(d.date, d.time)) throw new Error('closed');
  var n = Number(d.people);
  if (!(n >= MIN_PEOPLE && n <= p.maxPeople)) throw new Error('people must be ' + MIN_PEOPLE + '-' + p.maxPeople);
  if (!d.participants || d.participants.length !== n) throw new Error('participants mismatch');
  d.participants.forEach(function (x, i) {
    if (!x.name) throw new Error('participant ' + (i + 1) + ': name');
    if (!(x.age >= p.minAge && x.age <= p.maxAge)) throw new Error('participant ' + (i + 1) + ': age ' + p.minAge + '-' + p.maxAge);
    ['height', 'weight', 'foot'].forEach(function (k) { if (!(x[k] > 0)) throw new Error('participant ' + (i + 1) + ': ' + k); });
    if (['yes', 'no'].indexOf(x.glasses) < 0 || ['yes', 'no'].indexOf(x.mask) < 0) throw new Error('participant ' + (i + 1) + ': glasses/mask');
  });
  if (!d.leadName || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || '') || !d.phone) throw new Error('contact');
  var c = d.consents || {};
  if (!(c.health && c.noRefund && c.terms)) throw new Error('consent required');

  return {
    lang: lang, product: d.product, date: d.date, time: d.time, people: n,
    unitPrice: p.price, total: p.price * n, cheersUnit: p.cheers, cheersTotal: p.cheers * n,
    leadName: String(d.leadName).slice(0, 100), email: String(d.email).slice(0, 200),
    phone: String(d.phone).slice(0, 50), messenger: String(d.messenger || '').slice(0, 100),
    participants: d.participants.map(function (x) {
      return { name: String(x.name).slice(0, 100), age: Number(x.age), height: Number(x.height),
               weight: Number(x.weight), foot: Number(x.foot), glasses: x.glasses, mask: x.mask };
    }),
    note: String(d.note || '').slice(0, 1000)
  };
}

function newId_() {
  var stamp = Utilities.formatDate(new Date(), TZ, 'yyMMdd');
  var rand = Math.floor(Math.random() * 1679616).toString(36).toUpperCase();
  return 'CH' + stamp + ('0000' + rand).slice(-4);
}

// ---------- Square ----------
function squareBase_() {
  return prop_('SQUARE_ENV', 'sandbox') === 'production'
    ? 'https://connect.squareup.com' : 'https://connect.squareupsandbox.com';
}

function square_(method, path, body) {
  var res = UrlFetchApp.fetch(squareBase_() + path, {
    method: method,
    contentType: 'application/json',
    headers: { 'Authorization': 'Bearer ' + prop_('SQUARE_ACCESS_TOKEN'), 'Square-Version': SQUARE_VERSION },
    payload: body ? JSON.stringify(body) : undefined,
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  var out = JSON.parse(res.getContentText() || '{}');
  if (code >= 300) throw new Error('Square ' + code + ': ' + JSON.stringify(out.errors || out));
  return out;
}

function createPaymentLink_(b) {
  var p = PRODUCTS[b.product];
  var site = prop_('SITE_BASE_URL').replace(/\/$/, '');
  var out = square_('post', '/v2/online-checkout/payment-links', {
    idempotency_key: Utilities.getUuid(),
    description: b.bookingId,
    order: {
      location_id: prop_('SQUARE_LOCATION_ID'),
      reference_id: b.bookingId,
      line_items: [{
        name: p.name[b.lang] + ' ' + b.date + ' ' + b.time,
        quantity: String(b.people),
        base_price_money: { amount: p.price, currency: 'JPY' },
        note: b.bookingId
      }]
    },
    checkout_options: {
      redirect_url: site + '/' + b.lang + '/thanks.html?b=' + encodeURIComponent(b.bookingId),
      ask_for_shipping_address: false,
      merchant_support_email: prop_('FLARE_EMAIL')
    },
    pre_populated_data: { buyer_email: b.email },
    payment_note: b.bookingId
  });
  return out.payment_link;
}

function isOrderPaid_(orderId) {
  var order = square_('get', '/v2/orders/' + encodeURIComponent(orderId)).order;
  if (!order) return false;
  if (order.state === 'COMPLETED') return true;
  var due = order.net_amount_due_money ? Number(order.net_amount_due_money.amount) : null;
  return (order.tenders && order.tenders.length > 0) && due === 0;
}

// ---------- 시트 ----------
function appendBooking_(b) {
  var row = COLUMNS.map(function (c) {
    if (c === 'createdAt') return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
    if (c === 'status') return STATUS.PENDING;
    if (c === 'participants') return JSON.stringify(b.participants);
    return b[c] !== undefined ? b[c] : '';
  });
  sheet_().appendRow(row);
}

function rows_() {
  var sh = sheet_();
  var values = sh.getDataRange().getValues();
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var o = { _row: i + 1 };
    COLUMNS.forEach(function (c, j) { o[c] = values[i][j]; });
    if (o.date instanceof Date) o.date = Utilities.formatDate(o.date, TZ, 'yyyy-MM-dd');
    if (o.time instanceof Date) o.time = Utilities.formatDate(o.time, TZ, 'HH:mm');
    try { o.participants = JSON.parse(o.participants || '[]'); } catch (e) { o.participants = []; }
    out.push(o);
  }
  return out;
}

function setCell_(rowNum, col, value) {
  sheet_().getRange(rowNum, COLUMNS.indexOf(col) + 1).setValue(value);
}
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }

// ---------- 결제 확인 ----------
function checkPayments() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    rows_().forEach(function (r) { if (r.status === STATUS.PENDING) processPending_(r); });
  } finally {
    lock.releaseLock();
  }
}

function checkOne_(bookingId) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return 'busy';
  try {
    var r = rows_().filter(function (x) { return x.bookingId === bookingId; })[0];
    if (!r) return 'not_found';
    if (r.status === STATUS.PENDING) processPending_(r);
    return r.status;
  } finally {
    lock.releaseLock();
  }
}

function processPending_(r) {
  if (!r.orderId) return;
  if (isOrderPaid_(r.orderId)) {
    r.status = STATUS.CONFIRMED;
    setCell_(r._row, 'status', STATUS.CONFIRMED);
    setCell_(r._row, 'paidAt', now_());
    sendConfirmation_(r);
    setCell_(r._row, 'confirmMailAt', now_());
    try {
      sendCheersNotice_(r, 'new');
      setCell_(r._row, 'cheersNotifiedAt', now_());
    } catch (e) { console.error('cheers 알림 메일 실패 ' + r.bookingId + ': ' + e); }
    syncCalendar_(r);
    syncTimeTree_(r);
    return;
  }
  // 결제 기한이 지나면 만료 처리 (결제 링크는 Square에서 삭제)
  var created = new Date(String(r.createdAt).replace(' ', 'T') + '+09:00');
  if (Date.now() > payDeadline_(created.getTime(), r.date)) {
    try { square_('delete', '/v2/online-checkout/payment-links/' + encodeURIComponent(r.paymentLinkId)); } catch (e) { console.warn(e); }
    if (isOrderPaid_(r.orderId)) return; // 링크를 지우는 사이에 결제됨 → 다음 확인 때 확정한다
    setCell_(r._row, 'status', STATUS.EXPIRED);
  }
}

// 결제 기한: 접수 후 24시간. 단, 예약 마감일(투어 3일 전)의 밤 12시를 넘기지 않는다.
// 마감 직전에 접수한 예약에는 30분을 준다.
function payDeadline_(createdMs, tourDate) {
  var cutoff = new Date(addDays_(tourDate, 1 - LEAD_DAYS) + 'T00:00:00+09:00').getTime();
  return Math.max(Math.min(createdMs + PAY_HOURS * 3600000, cutoff), createdMs + PAY_MIN_MINUTES * 60000);
}

function pendingCount_(email) {
  var key = String(email).trim().toLowerCase();
  return rows_().filter(function (r) {
    return r.status === STATUS.PENDING && String(r.email).trim().toLowerCase() === key;
  }).length;
}

// ---------- 매일 ----------
function dailyJobs() {
  var today = jstToday_();
  var inTwo = addDays_(today, 2);
  var yesterday = addDays_(today, -1);
  rows_().forEach(function (r) {
    if (r.status === STATUS.CONFIRMED && r.date === inTwo && !r.reminderAt) {
      sendReminder_(r);
      setCell_(r._row, 'reminderAt', now_());
    }
    if ((r.status === STATUS.CONFIRMED || r.status === STATUS.DONE) && r.date === yesterday && !r.reviewAt) {
      if (prop_('REVIEW_URL', '')) {
        sendReviewRequest_(r);
        setCell_(r._row, 'reviewAt', now_());
      }
    }
  });
}

// ---------- 상태 변경 ----------
function onStatusEdit(e) {
  if (!e || !e.range) return;
  var sh = e.range.getSheet();
  if (sh.getName() !== SHEET_NAME) return;
  if (e.range.getColumn() !== COLUMNS.indexOf('status') + 1 || e.range.getRow() < 2) return;
  var v = e.range.getValue();
  if (v !== STATUS.CHANGED && v !== STATUS.CANCELLED && v !== STATUS.WEATHER) return;
  var r = rows_().filter(function (x) { return x._row === e.range.getRow(); })[0];
  if (!r) return;
  r.status = v;
  sendCheersNotice_(r, v === STATUS.CHANGED ? 'changed' : 'cancelled');
  setCell_(r._row, 'cheersNotifiedAt', now_());
  syncCalendar_(r);
  syncTimeTree_(r);
}

// ---------- 공유 캘린더 ----------
// CALENDAR_ID가 비어 있으면 아무것도 하지 않는다.
function syncCalendar_(r) {
  var calId = prop_('CALENDAR_ID', '');
  if (!calId) return;
  try {
    var cal = CalendarApp.getCalendarById(calId);
    if (!cal) throw new Error('캘린더를 찾을 수 없다: ' + calId);
    var ev = r.calendarEventId ? cal.getEventById(r.calendarEventId) : null;
    var active = r.status === STATUS.CONFIRMED || r.status === STATUS.CHANGED || r.status === STATUS.DONE;
    if (!active) {
      if (ev) ev.deleteEvent();
      setCell_(r._row, 'calendarEventId', '');
      return;
    }
    var p = PRODUCTS[r.product];
    var start = new Date(r.date + 'T' + r.time + ':00+09:00');
    var end = new Date(start.getTime() + TOUR_MINUTES * 60000);
    var title = p.name.ja + ' ' + r.people + '名 ' + r.time + '集合 (' + r.bookingId + ')';
    var desc = calendarDescription_(r);
    if (ev) {
      ev.setTitle(title);
      ev.setTime(start, end);
      ev.setDescription(desc);
    } else {
      ev = cal.createEvent(title, start, end, { description: desc, location: '宜野湾マリン支援センター 駐車場' });
      setCell_(r._row, 'calendarEventId', ev.getId());
    }
  } catch (err) {
    console.error('캘린더 동기화 실패 ' + r.bookingId + ': ' + err);
  }
}

function calendarDescription_(r) {
  var lines = [
    '予約番号: ' + r.bookingId,
    '人数: ' + r.people + '名',
    '代表者: ' + r.leadName + ' / ' + r.phone,
    '言語: ' + (r.lang === 'en' ? '英語' : '韓国語'),
    '', '■ 参加者'
  ];
  (r.participants || []).forEach(function (x, i) {
    lines.push((i + 1) + '. ' + x.name + ' / ' + x.age + '歳 / 身長' + x.height + 'cm / 体重' + x.weight + 'kg / 足' + x.foot +
      'cm / メガネ: ' + (x.glasses === 'yes' ? 'あり' : 'なし') + ' / 度付きマスク: ' + (x.mask === 'yes' ? '希望' : 'なし'));
  });
  if (r.note) lines.push('', '■ 要望', r.note);
  return lines.join('\n');
}

// ---------- 테스트 ----------
// 편집기에서 실행해 확정 메일·cheers 알림 모양을 FLARE_EMAIL로 받아 본다.
function testMails() {
  var sample = {
    bookingId: 'CHTEST0001', lang: 'ko', product: 'snorkel', date: addDays_(jstToday_(), 5), time: '10:00',
    people: 2, unitPrice: 6800, total: 13600, cheersUnit: 4760, cheersTotal: 9520,
    leadName: '홍길동', email: prop_('FLARE_EMAIL'), phone: '+82 10-0000-0000', messenger: '',
    participants: [
      { name: 'HONG GILDONG', age: 30, height: 175, weight: 70, foot: 27, glasses: 'no', mask: 'no' },
      { name: 'KIM YOUNGHEE', age: 28, height: 162, weight: 52, foot: 24, glasses: 'yes', mask: 'yes' }
    ],
    note: ''
  };
  ['ko', 'en'].forEach(function (lang) {
    sample.lang = lang;
    sendConfirmation_(sample);
    sendReminder_(sample);
  });
  sendCheersNotice_(sample, 'new');
}
