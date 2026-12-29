// 예약 서버 코드(apps-script)를 가짜 시트·메일·Square로 돌려 본다. 실제로 메일을 보내거나 결제하지 않는다.
// 사용법: node tests/server.test.js
const vm = require('vm'),
  fs = require('fs'),
  assert = require('assert'),
  path = require('path'),
  crypto = require('crypto');
const R = path.join(__dirname, '..') + '/';
const fmt = (d, tz, f) => {
  const x = new Date(d.getTime() + (tz === 'UTC' ? 0 : 9 * 36e5)).toISOString();
  return f === 'yyyy-MM-dd'
    ? x.slice(0, 10)
    : f === 'yyMMdd'
      ? x.slice(2, 10).replace(/-/g, '')
      : f === 'HH:mm'
        ? x.slice(11, 16)
        : x.slice(0, 19).replace('T', ' ');
};
let table = [],
  mails = [],
  sq = [],
  orders = [],
  paid = {},
  failMail = false,
  failDelete = false,
  failAppend = false,
  resend = [],
  resendReply = () => 200,
  cache = {};
const props = {
  SHEET_ID: 'x',
  SQUARE_LOCATION_ID: 'L',
  SQUARE_ACCESS_TOKEN: 't',
  SITE_BASE_URL: 'https://tour.flaredive.com',
  FLARE_EMAIL: 'f@x.co',
  CONTACT_EMAIL: 'tour@x.co',
};
// 실제 시트처럼 글자를 바꾼다: ' 로 시작하면 글자, 날짜 모양은 Date, 숫자 모양은 숫자, + = 로 시작하면 수식 오류
const sheetify = (v) => {
  if (typeof v !== 'string' || v === '') return v;
  if (v[0] === "'") return v.slice(1);
  if (/^[=+]/.test(v)) return '#ERROR!';
  if (/^\d{4}-\d\d-\d\d$/.test(v)) return new c.Date(v + 'T00:00:00+09:00');
  if (/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(v)) return new c.Date(v.replace(' ', 'T') + '+09:00');
  if (/^\d\d:\d\d$/.test(v)) return new c.Date('1899-12-30T' + v + ':00+09:00');
  if (/^\d+$/.test(v)) return Number(v);
  return v;
};
const sheet = {
  appendRow: (r) => {
    if (failAppend) throw Error('sheet down');
    table.push(r.map(sheetify));
  },
  getDataRange: () => ({ getValues: () => table.map((r) => r.slice()) }),
  getRange: (r, k, h, w) => ({
    getValue: () => table[r - 1][k - 1],
    setValue: (v) => {
      table[r - 1][k - 1] = sheetify(v);
    },
    setValues: (v) => {
      v[0].forEach((x, i) => (table[r - 1][k - 1 + i] = x));
      return { setFontWeight() {} };
    },
  }),
};
const c = {
  console: { error() {}, warn() {}, log() {} },
  JSON,
  Utilities: {
    formatDate: fmt,
    getUuid: () => crypto.randomUUID(),
    computeDigest: (a, t) => crypto.createHash('sha256').update(t).digest(),
    base64Encode: (b) => Buffer.from(b).toString('base64'),
    DigestAlgorithm: { SHA_256: 1 },
    Charset: { UTF_8: 1 },
  },
  LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t) => ({ setMimeType: () => t }) },
  PropertiesService: {
    getScriptProperties: () => ({ getProperty: (k) => (props[k] === undefined ? null : props[k]), setProperty: (k, v) => (props[k] = v) }),
  },
  CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => (cache[k] = v) }) },
  SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet }) },
  MailApp: {
    sendEmail: (m) => {
      if (failMail && !/확인 필요/.test(m.subject)) throw Error('quota');
      mails.push(m);
    },
  },
  UrlFetchApp: {
    fetch: (u, o) => {
      const res = (code, b) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(b) });
      if (u === 'https://api.resend.com/emails') {
        resend.push({ ...JSON.parse(o.payload), headers: o.headers });
        return res(resendReply(resend.length), {});
      }
      sq.push([o.method, u]);
      if (o.method === 'post') {
        orders.push(JSON.parse(o.payload));
        const n = sq.length;
        return res(200, { payment_link: { id: 'PL' + n, order_id: 'OR' + n, url: 'https://square/' + n } });
      }
      if (o.method === 'delete') return failDelete ? res(500, {}) : res(200, {});
      const id = u.split('/').pop();
      return res(200, { order: paid[id] ? { state: 'COMPLETED' } : { state: 'OPEN' } });
    },
  },
};
vm.createContext(c);
c.Date = vm.runInContext('Date', c);
for (const f of ['Code', 'Mail', 'TimeTree']) vm.runInContext(fs.readFileSync(R + `apps-script/${f}.gs`, 'utf8'), c);
const reset = () => {
  table = [c.COLUMNS.slice(0, 30)];
  mails = [];
  sq = [];
  orders = [];
  paid = {};
  failMail = failDelete = failAppend = false;
  cache = {};
};
const col = (row, k) => table[row][c.COLUMNS.indexOf(k)];
const d = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10),
  P = { name: 'A', age: 30, height: 170, weight: 60, foot: 26.5, glasses: 'no', mask: 'no', medical: 'no' };
const post = (o) =>
  JSON.parse(
    c.doPost({
      postData: {
        contents: JSON.stringify({
          lang: 'ko',
          product: 'snorkel',
          date: d,
          time: '10:00',
          people: 2,
          participants: [P, P],
          leadName: '=HYPERLINK("x")',
          email: 'a@b.co',
          phone: '+82 10-1234-5678',
          consents: { health: 1, noRefund: 1, terms: 1 },
          ...o,
        }),
      },
    }),
  );
// 저장: 전화번호와 이름이 숫자나 수식으로 바뀌지 않고, 동의 기록과 한글 머리글이 남는다
reset();
let r = post({});
assert(r.ok, JSON.stringify(r));
assert.equal(col(1, 'phone'), '+82 10-1234-5678');
assert.equal(col(1, 'leadName'), '=HYPERLINK("x")');
assert.equal(table[0][0], '예약번호');
assert.equal(table[0].length, c.COLUMNS.length);
assert.match(String(col(1, 'termsVersion')), /^v\d{4}/);
assert(col(1, 'consentAt'));
assert.equal(col(1, 'participants').split('\n')[0], 'A | 30세 | 키 170cm | 몸무게 60kg | 신발 26.5cm | 안경 없음 | 도수 마스크 없음 | 질환·약 없음');
post({ phone: '01012345678', email: 'c@b.co' });
assert.equal(col(2, 'phone'), '01012345678');

// 참가자 칸: 저장한 글을 다시 읽어도 같고, 예전 JSON도 읽는다
const people = [{ ...P, name: 'KIM', foot: 'US 9', medical: 'yes', glasses: 'yes' }];
assert.deepEqual(JSON.parse(JSON.stringify(c.parseParticipants_(c.participantsText_(people)))), people);
assert.equal(c.parseParticipants_('[{"name":"OLD","foot":27}]')[0].name, 'OLD');

// 카드 명세: 영문 상품명과 예약번호만 있고 손님 이름은 없다
const item = orders[0].order.line_items[0];
assert.equal(item.name, `Boat Snorkeling ${d} 10:00 (${r.bookingId})`);
assert(!JSON.stringify(orders[0].order).includes('HYPERLINK'));

// 같은 내용을 다시 보내면 같은 결제 링크, 결제대기는 3건까지
let again = post({});
assert.equal(again.checkoutUrl, r.checkoutUrl);
assert.equal(table.length, 3);
assert.notEqual(post({ note: 'x' }).checkoutUrl, r.checkoutUrl);
post({ note: 'y' });
assert.equal(post({ note: 'z' }).error, 'too many pending');

// 잘못된 입력. 언어가 없으면 추측하지 않고 거절한다
const cases = [
  [{ lang: undefined }, /^invalid request$/],
  [{ lang: 'ja' }, /^invalid request$/],
  [{ people: 1 }, /^people/],
  [{ phone: '12' }, /^contact$/],
  [{ email: 'a@b' }, /^contact$/],
  [{ participants: [P, { ...P, age: 3 }] }, /participant 2: age/],
  [{ participants: [P, { ...P, foot: 9 }] }, /participant 2: foot/],
  [{ participants: [P, { ...P, medical: undefined }] }, /medical/],
  [
    {
      participants: [
        { ...P, age: 15 },
        { ...P, age: 16 },
      ],
    },
    /^guardian$/,
  ],
  [{ consents: {} }, /^consent/],
  [{ date: 'x' }, /^invalid date/],
  [{ date: '2027-02-31' }, /^invalid date/],
  [{ date: '2072-03-11' }, /^invalid date/],
];
for (const [o, e] of cases) assert.match(post({ email: 'q@b.co', ...o }).error, e);
assert.equal(c.footSize_('245'), '24.5cm');
assert.equal(c.footSize_(26.5), '26.5cm');
assert.equal(c.footSize_('US 9'), 'US 9');
assert.equal(c.footSize_('9'), '');

// 시트에 기록하지 못하면 결제 링크를 지우고, 손님에게는 내부 오류를 보여 주지 않는다
reset();
failAppend = true;
assert.equal(post({}).error, 'server');
assert.equal(sq.at(-1)[0], 'delete');
assert.equal(mails.length, 1);

// 확정 메일이 실패하면 다음 확인 때 다시 보내고, 두 번 보내지 않는다. 다른 예약은 계속 처리한다
reset();
post({});
post({ email: 'z@b.co' });
for (const i of [1, 2]) paid[col(i, 'orderId')] = 1;
failMail = true;
c.checkPayments();
assert.equal(col(1, 'status'), '확정');
assert.equal(col(2, 'status'), '확정');
assert(!col(1, 'confirmMailAt'));
const alerts = mails.length;
failMail = false;
c.checkPayments();
assert(col(1, 'confirmMailAt') && col(2, 'confirmMailAt'));
assert.equal(mails.length, alerts + 2);
c.checkPayments();
assert.equal(mails.length, alerts + 2);

// 결제 기한: 링크를 지우지 못하면 만료로 바꾸지 않는다. 시트가 날짜로 바꾼 접수 시각도 읽는다
const J = (s) => new Date(s + '+09:00').getTime();
assert.equal(c.payDeadline_(J('2027-01-01T10:00:00'), '2027-01-20'), J('2027-01-02T10:00:00'));
assert.equal(c.payDeadline_(J('2027-01-07T10:00:00'), '2027-01-10'), J('2027-01-08T00:00:00'));
assert.equal(c.payDeadline_(J('2027-01-07T23:50:00'), '2027-01-10'), J('2027-01-08T00:20:00'));
reset();
post({});
post({ email: 'z@b.co' });
const ci = c.COLUMNS.indexOf('createdAt');
table[1][ci] = '2026-12-01 10:00:00';
table[2][ci] = new c.Date('2026-12-01T10:00:00+09:00');
failDelete = true;
c.checkPayments();
assert.equal(col(1, 'status'), '결제대기');
failDelete = false;
c.checkPayments();
assert.equal(col(1, 'status'), '만료');
assert.equal(col(2, 'status'), '만료');

// 메일: 폼 언어로만 가고, 금액에 단위가 있고, 글자 본문과 Flare 사본이 있다. 필요한 서류를 안내한다
props.CHEERS_EMAIL = 'c@x.co';
for (const lang of ['ko', 'en']) {
  reset();
  post({
    lang,
    phone: '+82 10-1234-5678',
    participants: [
      { ...P, name: 'MOM', age: 60, medical: 'yes' },
      { ...P, name: 'KID', age: 10, foot: 'US 3' },
    ],
  });
  paid[col(1, 'orderId')] = 1;
  c.checkPayments();
  const m = mails.find((x) => x.to === 'a@b.co'),
    hangul = /[가-힣]/;
  assert.equal(hangul.test(m.subject + m.htmlBody + m.body), lang === 'ko');
  assert.equal(m.bcc, 'f@x.co');
  assert.equal(m.replyTo, 'tour@x.co');
  assert.equal(m.name, lang === 'ko' ? '오키나와 스노클링·체험다이빙' : 'Okinawa Snorkeling & Discover Scuba');
  assert(!/Flare/.test(m.subject + m.name));
  assert(m.body.includes('tour@x.co') && !m.body.includes('f@x.co'));
  assert(m.body.includes(lang === 'ko' ? '13,600엔' : '¥13,600'));
  assert(!/<\/?[a-z]/.test(m.body));
  assert(m.body.includes('MOM') && m.body.includes('KID'));
  const j = mails.find((x) => x.to === 'c@x.co').body;
  assert.match(j, /足US 3/);
  assert.match(j, /当日確認: 保護者同意書/);
  assert(!hangul.test(j));
}

// 보내는 주소: 키와 주소가 모두 있을 때만 Resend로 보낸다. 응답이 없으면 같은 키로 한 번 더, 거절되면 구글 계정으로 보내고 알린다
const confirmOne = (reply) => {
  reset();
  resend = [];
  resendReply = reply;
  post({ lang: 'en' });
  paid[col(1, 'orderId')] = 1;
  c.checkPayments();
  assert(col(1, 'confirmMailAt'));
  return [resend.length, mails.filter((x) => x.to === 'a@b.co').length, mails.filter((x) => /확인 필요/.test(x.subject)).length];
};
props.MAIL_FROM = 'tour@x.co';
assert.deepEqual(confirmOne(() => 200), [0, 1, 0]);
props.RESEND_API_KEY = 're_x';
assert.deepEqual(confirmOne(() => 200), [1, 0, 0]);
assert.equal(resend[0].from, 'Okinawa Snorkeling & Discover Scuba <tour@x.co>');
assert.deepEqual([resend[0].to, resend[0].bcc, resend[0].reply_to], [['a@b.co'], ['f@x.co'], 'tour@x.co']);
assert(resend[0].text.includes('¥13,600') && resend[0].html.includes('<table'));
assert.equal(resend[0].headers.Authorization, 'Bearer re_x');
const timeoutOnce = (n) => {
  if (n === 1) throw Error('timeout');
  return 200;
};
assert.deepEqual(confirmOne(timeoutOnce), [2, 0, 0]);
assert.equal(resend[0].headers['Idempotency-Key'], resend[1].headers['Idempotency-Key']);
assert.deepEqual(confirmOne(() => 403), [1, 1, 1]);
delete props.MAIL_FROM;
delete props.RESEND_API_KEY;

// 시트에서 손으로 확정하면 남은 결제 링크를 지우고 확정 메일을 보낸다. 결제 전 취소는 cheers에 알리지 않는다
const edit = (row, k, v) => {
  table[row][c.COLUMNS.indexOf(k)] = v;
  c.onStatusEdit({
    range: { getSheet: () => ({ getName: () => 'bookings' }), getRow: () => row + 1, getColumn: () => c.COLUMNS.indexOf(k) + 1, getValue: () => v },
  });
};
reset();
post({});
edit(1, 'status', '확정');
assert.equal(sq.at(-1)[0], 'delete');
assert(col(1, 'confirmMailAt') && col(1, 'paidAt'));
assert.equal(mails.filter((x) => x.to === 'a@b.co').length, 1);
reset();
post({});
edit(1, 'status', '취소');
assert.equal(sq.at(-1)[0], 'delete');
assert.equal(mails.length, 0);

// 확정된 예약의 날짜를 고치면 공유 일정이 바뀌고, 변경된 예약에도 2일 전 안내가 간다
let synced = 0;
const keep = c.syncTimeTree_;
c.syncTimeTree_ = () => {
  synced++;
};
reset();
post({});
edit(1, 'status', '확정');
synced = 0;
edit(1, 'date', c.addDays_(c.jstToday_(), 2));
assert.equal(synced, 1);
c.syncTimeTree_ = keep;
table[1][c.COLUMNS.indexOf('status')] = '변경';
c.dailyJobs();
assert(col(1, 'reminderAt'));
console.log('server ok');
