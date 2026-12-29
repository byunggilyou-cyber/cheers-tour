/**
 * Flare Dive × Dive Shop cheers 예약 처리 (Google Apps Script)
 *
 * 흐름
 *  1. 사이트 예약 폼 → doPost: 검증 → Square 결제 링크 생성 → 시트에 '결제대기'로 기록 → 결제 URL 반환
 *  2. checkPayments (5분마다): Square 주문을 확인해 결제가 끝난 건을 '확정'으로 바꾸고
 *     손님 확정 메일 + cheers 알림 메일을 보낸다
 *  3. dailyJobs (매일 오전): 2일 전 리마인드, 다음 날 후기 요청
 *  4. onStatusEdit (시트 편집): 상태를 '변경'·'취소'·'기상중지'로 바꾸면 cheers에 다시 알린다
 *     날짜·시간·인원·참가자 칸을 고치면 공유 일정에 바로 반영한다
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
var GUARDIAN_AGE = 15; // 이 나이 이하는 보호자(성인)와 함께 참가한다
var ADULT_AGE = 18;
var CERT_AGE = 60;     // 이 나이부터 병력 진단서가 필요하다
var CODE_VERSION = '2026-12-29b'; // 코드를 고칠 때마다 바꾼다. 웹 앱 주소 뒤에 ?action=version을 붙이면 지금 배포된 버전이 나온다
var TERMS_VERSION = '2026-12-29'; // 참가 조건·취소 규정·동의 문구를 고치면 날짜를 바꾼다. 예약마다 기록한다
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
  'confirmMailAt', 'cheersNotifiedAt', 'reminderAt', 'reviewAt', 'memo', 'calendarEventId', 'timetreeEventId', 'timetreeStatus',
  'consentAt', 'termsVersion', 'requestKey'
];
// 글자로 저장하는 칸. 그냥 넣으면 시트가 전화번호를 숫자나 수식으로, 접수 시각을 날짜로 바꾼다.
var TEXT_COLUMNS = ['createdAt', 'leadName', 'email', 'phone', 'messenger', 'participants', 'note'];
// 시트 첫 줄에 보이는 이름. 코드는 순서로 읽으므로 열을 옮기거나 지우지 않는다.
var LABELS = {
  bookingId: '예약번호', createdAt: '접수 시각', status: '상태', lang: '언어', product: '상품', date: '날짜', time: '집합 시간', people: '인원',
  unitPrice: '1인 요금(엔)', total: '결제 금액(엔)', cheersUnit: 'cheers 1인(엔)', cheersTotal: 'cheers 합계(엔)',
  leadName: '대표자', email: '이메일', phone: '전화', messenger: '메신저', participants: '참가자', note: '요청 사항',
  paymentLinkId: '결제 링크 ID', orderId: 'Square 주문 ID', checkoutUrl: '결제 주소', paidAt: '결제 확인', confirmMailAt: '확정 메일',
  cheersNotifiedAt: 'cheers 알림', reminderAt: '2일 전 안내', reviewAt: '후기 요청', memo: '메모', calendarEventId: '구글 일정 ID',
  timetreeEventId: 'TimeTree 일정 ID', timetreeStatus: 'TimeTree 상태', consentAt: '동의 시각', termsVersion: '동의한 규정', requestKey: '중복 확인용'
};
// 시트에서 이 칸을 고치면 확정된 예약의 공유 일정에도 바로 반영한다.
var SYNC_COLUMNS = ['date', 'time', 'people', 'leadName', 'phone', 'participants', 'note'];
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
  ss.setSpreadsheetTimeZone(TZ); // 시트 시간대가 다르면 날짜가 하루 밀린다
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  writeHeader_(sh);
  sh.setFrozenRows(1);
  var statusCol = COLUMNS.indexOf('status') + 1;
  var rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(Object.keys(STATUS).map(function (k) { return STATUS[k]; }), true).build();
  sh.getRange(2, statusCol, 1000, 1).setDataValidation(rule);

  setupSettlement_(ss);

  // 트리거
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('checkPayments').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('dailyJobs').timeBased().atHour(9).everyDays(1).inTimezone(TZ).create();
  ScriptApp.newTrigger('refreshClosed').timeBased().everyMinutes(30).create();
  ScriptApp.newTrigger('onStatusEdit').forSpreadsheet(ss).onEdit().create();
}

// 정산 시트. 투어 매출을 플레어다이브와 따로 월별·연도별로 본다. 취소·기상중지를 뺀 예약을 투어 다음 날부터 더한다
function setupSettlement_(ss) {
  var st = ss.getSheetByName('정산') || ss.getSheetByName('settlement') || ss.insertSheet('정산');
  st.setName('정산');
  st.clear();
  var month = 'year(F)*100+month(F)+1';
  var tables = [
    { cell: 'A', title: '연도별 합계', keys: ['year(F)'], heads: ['연도'] },
    { cell: 'H', title: '월별 합계', keys: [month], heads: ['연월'] },
    { cell: 'O', title: '월별·상품별 (cheers 청구서와 비교)', keys: [month, 'E'], heads: ['연월', '상품'] }
  ];
  var sums = [['count(A)', '예약 건수'], ['sum(H)', '인원'], ['sum(J)', '매출(엔)'], ['sum(L)', 'cheers 지급액(엔)'], ['sum(J)-sum(L)', 'Flare 몫(엔)']];
  st.getRange('A1').setValue('투어 매출 정산').setFontWeight('bold').setFontSize(14);
  st.getRange('A2').setValue('투어가 끝난 예약을 투어 날짜 기준으로 다음 날부터 자동으로 더합니다. 취소와 기상중지는 빠집니다. Flare 몫은 Square 수수료를 빼기 전 금액입니다. 취소 수수료로 받은 금액은 들어 있지 않습니다.');
  var ended = "C = '" + STATUS.DONE + "' or ((C = '" + STATUS.CONFIRMED + "' or C = '" + STATUS.CHANGED + "') and F < date '\"&TEXT(TODAY(),\"yyyy-mm-dd\")&\"')";
  tables.forEach(function (t) {
    var keys = t.keys.join(', ');
    var labels = t.keys.map(function (k, i) { return k + " '" + t.heads[i] + "'"; })
      .concat(sums.map(function (x) { return x[0] + " '" + x[1] + "'"; })).join(', ');
    st.getRange(t.cell + '4').setValue(t.title).setFontWeight('bold');
    st.getRange(t.cell + '5').setFormula('=QUERY(' + SHEET_NAME + '!A:L,"select ' + keys + ', ' + sums.map(function (x) { return x[0]; }).join(', ') +
      ' where ' + ended + ' group by ' + keys + ' order by ' + t.keys.map(function (k) { return k + ' desc'; }).join(', ') + ' label ' + labels + '",1)');
  });
  st.getRange('A5:U5').setFontWeight('bold');
  ['H6:H', 'O6:O'].forEach(function (r) { st.getRange(r).setNumberFormat('0000"-"00'); });
  ['D6:F', 'K6:M', 'S6:U'].forEach(function (r) { st.getRange(r).setNumberFormat('#,##0'); });
  [5, 12, 20].forEach(function (c) { st.setColumnWidth(c, 130); });
  st.setFrozenRows(5);
}

// ---------- 웹 앱 ----------
function doPost(e) {
  try {
    var data;
    try { data = JSON.parse(e.postData.contents); } catch (err) { throw guestError_('invalid request'); }
    var b = validate_(data);
    b.requestKey = requestKey_(b);
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      // 같은 내용을 다시 보내면 새로 만들지 않고 먼저 만든 결제 링크를 돌려준다
      var pending = rows_().filter(function (r) { return r.status === STATUS.PENDING; });
      var same = pending.filter(function (r) { return r.requestKey === b.requestKey && r.checkoutUrl && Date.now() < deadlineOf_(r); })[0];
      if (same) return json_({ ok: true, bookingId: same.bookingId, checkoutUrl: same.checkoutUrl });
      if (pendingCount_(b.email, pending) >= MAX_PENDING) throw guestError_('too many pending');
      b.bookingId = newId_();
      var link = createPaymentLink_(b);
      b.paymentLinkId = link.id;
      b.orderId = link.order_id;
      b.checkoutUrl = link.url;
      try {
        appendBooking_(b);
      } catch (err) {
        // 기록하지 못한 예약이 결제되지 않게 링크를 지운다
        deletePaymentLink_(link.id);
        throw err;
      }
    } finally {
      lock.releaseLock();
    }
    return json_({ ok: true, bookingId: b.bookingId, checkoutUrl: b.checkoutUrl });
  } catch (err) {
    console.error(err);
    if (err && err.guest) return json_({ ok: false, error: err.message });
    alertFlare_('doPost', '예약 접수 실패', '손님이 예약을 보냈지만 접수하지 못했습니다. 손님 화면에는 다시 시도하거나 이메일로 문의하라는 안내가 나갔습니다.', err);
    return json_({ ok: false, error: 'server' });
  }
}

// 손님이 고칠 수 있는 오류. 이 문구만 화면으로 보낸다.
function guestError_(message) {
  var err = new Error(message);
  err.guest = true;
  return err;
}

function requestKey_(b) {
  var text = JSON.stringify([b.lang, b.product, b.date, b.time, b.leadName, b.email, b.phone, b.messenger, b.participants, b.note]);
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8));
}

// 자동 처리에 실패하면 Flare에 알린다. 같은 종류는 1시간에 한 번만 보낸다.
function alertFlare_(kind, title, body, err) {
  try {
    var cache = CacheService.getScriptCache();
    if (cache.get('alert_' + kind)) return;
    MailApp.sendEmail({ to: prop_('FLARE_EMAIL'), subject: '[확인 필요] ' + title,
      body: body + '\n\n오류: ' + String((err && err.message) || err), name: prop_('SENDER_NAME', 'Flare Dive') });
    cache.put('alert_' + kind, '1', 3600);
  } catch (e) { console.error('알림 메일 실패: ' + e); }
}

// 결제 후 감사 페이지에서 즉시 확인할 때 쓴다: ?action=check&b=예약번호
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'check' && p.b) {
    try {
      return json_({ ok: true, status: checkOne_(String(p.b)) });
    } catch (err) {
      console.error(err);
      return json_({ ok: false, error: 'server' }); // 5분마다 도는 checkPayments가 다시 확인한다
    }
  }
  if (p.action === 'version') return json_({ ok: true, version: CODE_VERSION });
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

// 달력에 있는 날짜이고 2년 안인지 확인한다. 2월 31일이나 연도를 잘못 쓴 날짜를 막는다
function realDate_(s) {
  var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  var t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return t.toISOString().slice(0, 10) === s && s <= addDays_(jstToday_(), 732);
}
function validate_(d) {
  d = d || {};
  if (d.lang !== 'ko' && d.lang !== 'en') throw guestError_('invalid request'); // 언어를 추측하지 않는다. 폼 언어로 메일을 보낸다
  var lang = d.lang;
  var p = PRODUCTS[d.product];
  if (!p) throw guestError_('invalid product');
  if (!realDate_(d.date)) throw guestError_('invalid date');
  if (d.date < addDays_(jstToday_(), LEAD_DAYS)) throw guestError_('booking closes ' + LEAD_DAYS + ' days before the tour');
  if (TIMES.indexOf(d.time) < 0) throw guestError_('invalid time');
  if (isClosed_(d.date, d.time)) throw guestError_('closed');
  var n = Number(d.people);
  if (n % 1 !== 0 || !(n >= MIN_PEOPLE && n <= p.maxPeople)) throw guestError_('people must be ' + MIN_PEOPLE + '-' + p.maxPeople);
  if (!d.participants || d.participants.length !== n) throw guestError_('participants mismatch');
  d.participants.forEach(function (x, i) {
    x = x || {};
    if (!String(x.name || '').trim()) throw guestError_('participant ' + (i + 1) + ': name');
    if (!(x.age >= p.minAge && x.age <= p.maxAge)) throw guestError_('participant ' + (i + 1) + ': age ' + p.minAge + '-' + p.maxAge);
    ['height', 'weight'].forEach(function (k) { if (!(x[k] > 0)) throw guestError_('participant ' + (i + 1) + ': ' + k); });
    if (!footSize_(x.foot)) throw guestError_('participant ' + (i + 1) + ': foot');
    if (['yes', 'no'].indexOf(x.glasses) < 0 || ['yes', 'no'].indexOf(x.mask) < 0) throw guestError_('participant ' + (i + 1) + ': glasses/mask');
    if (['yes', 'no'].indexOf(x.medical) < 0) throw guestError_('participant ' + (i + 1) + ': medical');
  });
  var adults = d.participants.filter(function (x) { return x.age >= ADULT_AGE; }).length;
  if (!adults && d.participants.some(function (x) { return x.age <= GUARDIAN_AGE; })) throw guestError_('guardian');
  var digits = String(d.phone || '').replace(/\D/g, '');
  if (!String(d.leadName || '').trim() || !/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(String(d.email || '').trim()) ||
      digits.length < 8 || digits.length > 15) throw guestError_('contact');
  var c = d.consents || {};
  if (!(c.health && c.noRefund && c.terms)) throw guestError_('consent required');

  return {
    lang: lang, product: d.product, date: d.date, time: d.time, people: n,
    unitPrice: p.price, total: p.price * n, cheersUnit: p.cheers, cheersTotal: p.cheers * n,
    leadName: String(d.leadName).trim().slice(0, 100), email: String(d.email).trim().slice(0, 200),
    phone: String(d.phone).slice(0, 50), messenger: String(d.messenger || '').slice(0, 100),
    participants: d.participants.map(function (x) {
      return { name: String(x.name).trim().slice(0, 100), age: Number(x.age), height: Number(x.height),
               weight: Number(x.weight), foot: footSize_(x.foot), glasses: x.glasses, mask: x.mask, medical: x.medical };
    }),
    note: String(d.note || '').slice(0, 1000)
  };
}

// 발 사이즈: cm 숫자(15~35) 또는 단위가 있는 글자(예: "US 9", "EU 42"). 단위를 알 수 없으면 빈 값을 돌려준다.
function footSize_(v) {
  var s = String(v === undefined || v === null ? '' : v).trim().slice(0, 30);
  var n = Number(s);
  if (s && !isNaN(n)) {
    if (n >= 150 && n <= 350) n = n / 10; // mm로 적은 경우
    return n >= 15 && n <= 35 ? n + 'cm' : '';
  }
  return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : '';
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
        name: p.name.en + ' ' + b.date + ' ' + b.time + ' (' + b.bookingId + ')', // 카드 명세와 영수증용. 언어와 상관없이 영문, 손님 이름은 넣지 않는다
        quantity: String(b.people),
        base_price_money: { amount: p.price, currency: 'JPY' },
        note: b.bookingId
      }]
    },
    checkout_options: {
      redirect_url: site + '/' + b.lang + '/thanks.html?b=' + encodeURIComponent(b.bookingId),
      ask_for_shipping_address: false,
      merchant_support_email: contactEmail_()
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
function writeHeader_(sh) {
  sh.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS.map(function (c) { return LABELS[c]; })]).setFontWeight('bold');
}

// 참가자 칸은 사람이 읽고 고칠 수 있는 글로 저장하고, 같은 글을 다시 읽어 메일과 일정에 쓴다. 한 줄에 한 명이다.
// 예: HONG GILDONG | 30세 | 키 175cm | 몸무게 70kg | 신발 27cm | 안경 없음 | 도수 마스크 없음 | 질환·약 없음
function participantsText_(list) {
  var yn = function (v) { return v === 'yes' ? '있음' : '없음'; };
  return list.map(function (x) {
    return [x.name.replace(/[|\n\r]/g, ' '), x.age + '세', '키 ' + x.height + 'cm', '몸무게 ' + x.weight + 'kg', '신발 ' + x.foot.replace(/[|\n\r]/g, ' '),
            '안경 ' + yn(x.glasses), '도수 마스크 ' + yn(x.mask), '질환·약 ' + yn(x.medical)].join(' | ');
  }).join('\n');
}
function parseParticipants_(text) {
  text = String(text || '').trim();
  if (text.charAt(0) === '[') { try { return JSON.parse(text); } catch (e) { return []; } } // 예전 예약
  return text.split('\n').filter(function (line) { return line.trim(); }).map(function (line) {
    var cells = line.split('|').map(function (c) { return c.trim(); });
    var get = function (label) {
      var c = cells.filter(function (x) { return x.indexOf(label + ' ') === 0; })[0];
      return c ? c.slice(label.length + 1).trim() : '';
    };
    var yn = function (label) { return get(label) === '있음' ? 'yes' : 'no'; };
    return { name: cells[0], age: parseFloat(cells[1]) || '', height: parseFloat(get('키')) || '', weight: parseFloat(get('몸무게')) || '', foot: get('신발'),
             glasses: yn('안경'), mask: yn('도수 마스크'), medical: yn('질환·약') };
  });
}

function appendBooking_(b) {
  var at = now_();
  var row = COLUMNS.map(function (c) {
    if (c === 'status') return STATUS.PENDING;
    if (c === 'consentAt') return at;
    if (c === 'termsVersion') return 'v' + TERMS_VERSION;
    var v = c === 'participants' ? participantsText_(b.participants) : c === 'createdAt' ? at : b[c];
    if (v === undefined || v === null || v === '') return '';
    return TEXT_COLUMNS.indexOf(c) >= 0 ? "'" + v : v;
  });
  var sh = sheet_();
  if (sh.getRange(1, COLUMNS.length).getValue() !== LABELS[COLUMNS[COLUMNS.length - 1]]) writeHeader_(sh);
  sh.appendRow(row);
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
    o.participants = parseParticipants_(o.participants);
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
    rows_().forEach(function (r) {
      try {
        if (r.status === STATUS.PENDING) processPending_(r);
        else if (r.status === STATUS.CONFIRMED && r.paidAt && !r.confirmMailAt) notifyConfirmed_(r); // 못 보낸 확정 메일을 다시 보낸다
      } catch (err) {
        console.error('결제 확인 실패 ' + r.bookingId + ': ' + err);
        alertFlare_('check_' + r.bookingId, '결제 확인 실패 ' + r.bookingId, '예약 한 건의 결제를 확인하지 못했습니다. 5분마다 다시 확인합니다. Square 대시보드에서 결제 여부를 확인해 주십시오.', err);
      }
    });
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
    r.paidAt = now_();
    setCell_(r._row, 'status', STATUS.CONFIRMED);
    setCell_(r._row, 'paidAt', r.paidAt);
    notifyConfirmed_(r);
    return;
  }
  // 결제 기한이 지나면 만료 처리 (결제 링크는 Square에서 삭제)
  if (Date.now() > deadlineOf_(r)) {
    if (!deletePaymentLink_(r.paymentLinkId)) return; // 링크가 살아 있으면 만료로 바꾸지 않고 다음에 다시 지운다
    if (isOrderPaid_(r.orderId)) return; // 링크를 지우는 사이에 결제됨 → 다음 확인 때 확정한다
    r.status = STATUS.EXPIRED;
    setCell_(r._row, 'status', STATUS.EXPIRED);
  }
}

// 확정된 예약을 손님, cheers, 캘린더에 알린다. 하나가 실패해도 나머지는 진행한다.
// 손님 메일은 보낼 때까지 5분마다 다시 시도한다 (checkPayments).
function notifyConfirmed_(r) {
  try {
    sendConfirmation_(r);
    r.confirmMailAt = now_();
    setCell_(r._row, 'confirmMailAt', r.confirmMailAt);
  } catch (err) {
    console.error('확정 메일 실패 ' + r.bookingId + ': ' + err);
    alertFlare_('mail_' + r.bookingId, '확정 메일 미발송 ' + r.bookingId, '결제는 끝났지만 확정 메일을 보내지 못했습니다. 5분마다 다시 보냅니다. 이 알림이 반복되면 손님에게 직접 연락해 주십시오.', err);
  }
  if (!r.cheersNotifiedAt) {
    try {
      sendCheersNotice_(r, 'new');
      r.cheersNotifiedAt = now_();
      setCell_(r._row, 'cheersNotifiedAt', r.cheersNotifiedAt);
    } catch (err) { console.error('cheers 알림 메일 실패 ' + r.bookingId + ': ' + err); }
  }
  if (!r.calendarEventId) syncCalendar_(r);
  if (!r.timetreeEventId && !r.timetreeStatus) syncTimeTree_(r);
}

function deletePaymentLink_(id) {
  if (!id) return true;
  try {
    square_('delete', '/v2/online-checkout/payment-links/' + encodeURIComponent(id));
    return true;
  } catch (err) {
    if (/^Square 404/.test(String(err.message))) return true; // 이미 지워진 링크
    console.warn('결제 링크 삭제 실패 ' + id + ': ' + err);
    return false;
  }
}

function deadlineOf_(r) {
  var created = r.createdAt instanceof Date ? r.createdAt : new Date(String(r.createdAt).replace(' ', 'T') + '+09:00');
  return payDeadline_(created.getTime(), r.date);
}

// 결제 기한: 접수 후 24시간. 단, 예약 마감일(투어 3일 전)의 밤 12시를 넘기지 않는다.
// 마감 직전에 접수한 예약에는 30분을 준다.
function payDeadline_(createdMs, tourDate) {
  var cutoff = new Date(addDays_(tourDate, 1 - LEAD_DAYS) + 'T00:00:00+09:00').getTime();
  return Math.max(Math.min(createdMs + PAY_HOURS * 3600000, cutoff), createdMs + PAY_MIN_MINUTES * 60000);
}

function pendingCount_(email, pending) {
  var key = String(email).trim().toLowerCase();
  return pending.filter(function (r) { return String(r.email).trim().toLowerCase() === key; }).length;
}

// ---------- 매일 ----------
function dailyJobs() {
  var today = jstToday_();
  var inTwo = addDays_(today, 2);
  var yesterday = addDays_(today, -1);
  rows_().forEach(function (r) {
    var active = r.status === STATUS.CONFIRMED || r.status === STATUS.CHANGED;
    try {
      if (active && r.date === inTwo && !r.reminderAt) {
        sendReminder_(r);
        setCell_(r._row, 'reminderAt', now_());
      }
      if ((active || r.status === STATUS.DONE) && r.date === yesterday && !r.reviewAt && prop_('REVIEW_URL', '')) {
        sendReviewRequest_(r);
        setCell_(r._row, 'reviewAt', now_());
      }
    } catch (err) {
      console.error('안내 메일 실패 ' + r.bookingId + ': ' + err);
      alertFlare_('daily_' + r.bookingId, '안내 메일 미발송 ' + r.bookingId, '투어 2일 전 안내나 후기 요청 메일을 보내지 못했습니다. 손님에게 직접 보내 주십시오.', err);
    }
  });
}

// ---------- 상태 변경 ----------
function onStatusEdit(e) {
  if (!e || !e.range) return;
  var sh = e.range.getSheet();
  if (sh.getName() !== SHEET_NAME) return;
  if (e.range.getRow() < 2) return;
  var col = COLUMNS[e.range.getColumn() - 1];
  if (SYNC_COLUMNS.indexOf(col) >= 0) {
    var edited = rows_().filter(function (x) { return x._row === e.range.getRow(); })[0];
    if (!edited || (edited.status !== STATUS.CONFIRMED && edited.status !== STATUS.CHANGED)) return;
    if (col === 'date') setCell_(edited._row, 'reminderAt', '');
    syncCalendar_(edited);
    syncTimeTree_(edited);
    return;
  }
  if (col !== 'status') return;
  var v = e.range.getValue();
  if (v !== STATUS.CONFIRMED && v !== STATUS.CHANGED && v !== STATUS.CANCELLED && v !== STATUS.WEATHER) return;
  var r = rows_().filter(function (x) { return x._row === e.range.getRow(); })[0];
  if (!r || !r.bookingId) return;
  r.status = v;
  if (v === STATUS.CONFIRMED) {
    // 카드가 아닌 방법으로 받은 예약을 손으로 확정한다. 남은 결제 링크를 지워 두 번 결제되지 않게 한다
    if (r.confirmMailAt) return;
    if (!r.paidAt) { deletePaymentLink_(r.paymentLinkId); setCell_(r._row, 'paidAt', now_()); }
    notifyConfirmed_(r);
    return;
  }
  if (!r.paidAt) { // 결제 전에 취소한 예약. cheers는 아직 모르므로 결제 링크만 지운다
    if (v !== STATUS.CHANGED) deletePaymentLink_(r.paymentLinkId);
    return;
  }
  if (v === STATUS.CHANGED) setCell_(r._row, 'reminderAt', ''); // 바뀐 날짜에 맞춰 2일 전 안내를 다시 보낸다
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

// 예전 예약은 cm 숫자로, 지금 예약은 단위까지 저장되어 있다
function footJa_(v) {
  return typeof v === 'number' ? v + 'cm' : String(v);
}

// 당일 받아야 할 서류. cheers가 접수 때 확인한다
function papers_(x) {
  var out = [];
  if (x.medical === 'yes') out.push('doctor');
  if (x.age >= CERT_AGE) out.push('history');
  if (x.age < ADULT_AGE) out.push('guardian');
  return out;
}
function papersJa_(x) {
  var name = { doctor: '持病・服薬あり（医師の診断書）', history: '病歴診断書', guardian: '保護者同意書' };
  var list = papers_(x).map(function (k) { return name[k]; });
  return list.length ? ' / 当日確認: ' + list.join('、') : '';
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
    lines.push((i + 1) + '. ' + x.name + ' / ' + x.age + '歳 / 身長' + x.height + 'cm / 体重' + x.weight + 'kg / 足' + footJa_(x.foot) +
      ' / メガネ: ' + (x.glasses === 'yes' ? 'あり' : 'なし') + ' / 度付きマスク: ' + (x.mask === 'yes' ? '希望' : 'なし') + papersJa_(x));
  });
  if (r.note) lines.push('', '■ 要望', r.note);
  return lines.join('\n');
}

// ---------- 점검 ----------
// 편집기에서 실행한다. 빠진 설정을 로그로 보여 준다. 값은 보여 주지 않는다.
function checkSetup() {
  var has = function (k) { return prop_(k, '') !== ''; };
  var need = ['SHEET_ID', 'SQUARE_ACCESS_TOKEN', 'SQUARE_LOCATION_ID', 'SQUARE_ENV', 'SITE_BASE_URL', 'FLARE_EMAIL'];
  var missing = need.filter(function (k) { return !has(k); });
  console.log('코드 버전: ' + CODE_VERSION);
  console.log('필수 설정: ' + (missing.length ? '비어 있음 → ' + missing.join(', ') : '모두 있음'));
  if (missing.length) return;
  console.log('Square: ' + prop_('SQUARE_ENV') + ', 사이트 주소: ' + prop_('SITE_BASE_URL'));
  try {
    var loc = square_('get', '/v2/locations/' + encodeURIComponent(prop_('SQUARE_LOCATION_ID'))).location;
    console.log('Square 연결: 정상 (' + loc.name + ', ' + loc.currency + ')');
  } catch (err) { console.log('Square 연결: 실패 ' + err.message); }
  console.log('손님 메일을 보내는 주소: ' + (has('MAIL_FROM') && has('RESEND_API_KEY') ? prop_('MAIL_FROM') + ' (Resend)' : '스크립트를 실행하는 구글 계정'));
  console.log('시트 시간대: ' + SpreadsheetApp.openById(prop_('SHEET_ID')).getSpreadsheetTimeZone());
  console.log('자동 실행: ' + ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }).join(', '));
  console.log('오늘 더 보낼 수 있는 메일: ' + MailApp.getRemainingDailyQuota() + '통');
}

// ---------- 테스트 ----------
// 편집기에서 실행해 확정 메일·cheers 알림 모양을 FLARE_EMAIL로 받아 본다.
function testMails() {
  var sample = {
    bookingId: 'CHTEST0001', lang: 'ko', product: 'snorkel', date: addDays_(jstToday_(), 5), time: '10:00',
    people: 2, unitPrice: 6800, total: 13600, cheersUnit: 4760, cheersTotal: 9520,
    leadName: '홍길동', email: prop_('FLARE_EMAIL'), phone: '+82 10-0000-0000', messenger: '',
    participants: [
      { name: 'HONG GILDONG', age: 30, height: 175, weight: 70, foot: '27cm', glasses: 'no', mask: 'no', medical: 'no' },
      { name: 'KIM YOUNGHEE', age: 28, height: 162, weight: 52, foot: 'US 7', glasses: 'yes', mask: 'yes', medical: 'yes' }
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
