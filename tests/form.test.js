// 예약 폼을 실제 브라우저로 채워 본다. 서버 응답은 가짜이므로 예약이 만들어지지 않는다.
// 사용법: node tests/form.test.js [스크린샷 폴더]  (Playwright 필요)
const { chromium } = require('playwright'),
  http = require('http'),
  fs = require('fs'),
  path = require('path'),
  assert = require('assert');
const R = path.join(__dirname, '..') + '/',
  shots = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const server = http
  .createServer((q, s) => {
    try {
      const f = R + q.url.split('?')[0];
      s.setHeader('content-type', TYPES[path.extname(f)] || 'text/plain');
      s.end(fs.readFileSync(f));
    } catch (e) {
      s.statusCode = 404;
      s.end();
    }
  })
  .listen(8099);
const HOME = 'http://localhost:8099/';
const date = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10);
const TEXT = {
  ko: {
    name: '이름 (여권 영문 표기)',
    age: '만 나이 (투어 당일 기준)',
    foot: '신발 사이즈',
    footText: '평소 신는 신발 사이즈',
    height: '신장 (cm)',
    weight: '체중 (kg)',
    no: '아니요',
    yes: '예',
    fresh: '처음부터 다시 입력',
  },
  en: {
    name: 'Name (as in passport)',
    age: 'Age (on the tour day)',
    foot: 'Shoe size',
    footText: 'Your usual shoe size',
    height: 'Height (cm)',
    weight: 'Weight (kg)',
    no: 'No',
    yes: 'Yes',
    fresh: 'Clear and start again',
  },
};

(async () => {
  const browser = await chromium.launch();
  for (const lang of ['ko', 'en']) {
    const L = TEXT[lang],
      page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.on('pageerror', (e) => {
      throw e;
    });
    let sent,
      error = null;
    await page.route('https://script.google.com/**', (r) => {
      const headers = { 'access-control-allow-origin': '*' };
      if (r.request().method() !== 'POST') return r.fulfill({ json: { ok: true, closed: {} }, headers });
      sent = JSON.parse(r.request().postData());
      return r.fulfill({ json: error ? { ok: false, error } : { ok: true, bookingId: 'CH270101ABCD', checkoutUrl: HOME + 'robots.txt' }, headers });
    });
    const status = () => page.textContent('#form-status');
    await page.goto(`${HOME}${lang}/book.html?product=diving`);

    // 빈 채로 누르면 빠진 항목이 이름으로 나오고, 누르면 그 칸으로 간다
    await page.click('#submit-btn');
    const missing = await page.locator('#form-status li').count();
    assert(missing > 15, 'missing ' + missing);
    assert(!sent);
    await page.locator('#form-status li a').first().click();
    assert.equal(await page.evaluate(() => document.activeElement.name), 'date');
    if (shots) await page.locator('#form-status').screenshot({ path: `${shots}/missing_${lang}.png` });

    // 날짜는 숫자로 바로 입력한다. 없는 날짜, 마감된 날짜, 연도를 잘못 쓴 날짜는 바로 알려 준다
    const note = () => page.textContent('#date-text');
    assert.equal(await page.getAttribute('#date', 'type'), 'text');
    for (const wrong of ['20270231', '20720311', '20200101', '2027-3']) {
      await page.fill('#date', wrong);
      await page.locator('#date').blur();
      assert.equal(await page.locator('#date-text.bad').count(), 1, wrong);
    }
    await page.fill('#date', '');
    await page.locator('#date').pressSequentially(date.replace(/-/g, ''));
    assert((await note()).includes(date.slice(0, 4)) && !(await page.locator('#date-text.bad').count()), await note());
    await page.locator('#date').blur();
    assert.equal(await page.inputValue('#date'), date);
    // 달력에서 골라도 같은 칸에 들어간다
    const other = new Date(Date.now() + 25 * 864e5).toISOString().slice(0, 10);
    await page.locator('[data-calendar]').evaluate((el, v) => ((el.value = v), el.dispatchEvent(new Event('change', { bubbles: true }))), other);
    assert.equal(await page.inputValue('#date'), other);
    await page.fill('#date', date.split('-').map(Number).join('. ') + '.');
    await page.fill('#lead_name', 'A');
    await page.fill('#email', 'a@b.co');
    await page.fill('#phone', '+81 90-1234-5678');
    for (let i = 0; i < 2; i++) {
      await page.getByLabel(L.name).nth(i).fill('HONG');
      await page
        .getByLabel(L.age)
        .nth(i)
        .fill(i ? '13' : '14');
      await page.getByLabel(L.height).nth(i).fill('170.5');
      await page.getByLabel(L.weight).nth(i).fill('60');
    }
    await page.selectOption('#p_foot1', '26.5');
    await page.selectOption('#p_foot2', 'other');
    await page.locator('#p_footText2').fill('9');
    for (const g of await page.getByRole('radiogroup').all()) await g.locator('[value=no]').check();
    await page.locator('[name=p_medical2][value=yes]').check();
    assert.equal(await page.locator('.papers:visible li').count(), 3); // 보호자 동의서 2, 진단서 1
    for (const x of await page.locator('[data-consent]').all()) await x.check();

    // 예/아니요 버튼의 이름에 질문이 들어 있다
    assert((await page.getAttribute('[name=p_glasses2][value=yes]', 'aria-label')).match(/2 .+: /));

    // 나이가 맞지 않으면 버튼 근처의 목록에도 가능한 나이가 나온다
    await page.getByLabel(L.age).nth(0).fill('5');
    await page.click('#submit-btn');
    assert((await status()).includes('12') && (await status()).includes('55'), await status());
    await page.getByLabel(L.age).nth(0).fill('14');

    // 단위 없는 신발 사이즈, 보호자 없는 예약은 보내지 않는다
    await page.click('#submit-btn');
    assert.equal(await page.locator('#form-status li').count(), 2, await status());
    await page.locator('#p_footText2').fill('US 9');
    await page.getByLabel(L.age).nth(0).fill('40');

    // 새로고침해도 내용이 남고, 동의는 다시 받는다
    await page.reload();
    assert.equal(await page.inputValue('#p_footText2'), 'US 9');
    assert.equal(await page.inputValue('#date'), date);
    assert.equal(await page.locator('[data-consent]:checked').count(), 0);
    assert(await page.getByRole('button', { name: L.fresh }).isVisible());
    for (const x of await page.locator('[data-consent]').all()) await x.check();
    if (shots) await page.screenshot({ path: `${shots}/form_${lang}.png`, fullPage: true });

    // 서버 오류는 손님이 읽을 수 있는 문장으로 나온다
    for (const e of ['too many pending', 'guardian', 'participant 2: age 12-55', 'server', 'contact']) {
      error = e;
      await page.click('#submit-btn');
      await page.waitForFunction(() => document.querySelector('#form-status').classList.contains('error'));
      assert((await status()) && (await status()).trim() !== e, e);
    }
    error = null;
    await page.click('#submit-btn');
    await page.waitForURL('**/robots.txt');
    assert.equal(sent.lang, lang);
    assert.equal(sent.product, 'diving');
    assert.equal(sent.date, date);
    assert.equal(sent.participants[0].foot, 26.5);
    assert.equal(sent.participants[1].foot, 'US 9');
    assert.equal(sent.participants[1].medical, 'yes');

    // 결제 페이지에서 뒤로 오면 다시 누를 수 있고, 완료 페이지에서는 입력 내용이 지워진다
    await page.goBack();
    assert(await page.isEnabled('#submit-btn'));
    assert.equal(await page.inputValue('#lead_name'), 'A');
    await page.goto(`${HOME}${lang}/thanks.html?b=CH270101ABCD`);
    assert((await page.textContent('[data-booking-id]')).includes('CH270101ABCD'));
    assert.equal(await page.evaluate(() => sessionStorage.getItem('tour-booking')), null);
    const booked = await page.textContent('[data-booked]');
    assert(booked.includes(lang === 'ko' ? '23,600엔' : '¥23,600') && booked.includes(sent.time), booked);
    assert.equal(await page.locator('[data-guide]:visible').count(), 1);
    if (shots) await page.screenshot({ path: `${shots}/thanks_${lang}.png` });
    // 다른 예약번호로 열면 내용을 보여 주지 않는다
    await page.goto(`${HOME}${lang}/thanks.html?b=CH270101WXYZ`);
    assert(!(await page.locator('[data-booked]').isVisible()));
    assert.equal(await page.locator('[data-guide]:visible').count(), 2);

    // 모든 페이지: 가로로 넘치지 않고, 사진이 열리고, 구조화 데이터가 올바른 JSON이다
    for (const f of fs.readdirSync(R + lang)) {
      const lost = [];
      const onResponse = (r) => {
        if (r.status() >= 400) lost.push(r.url());
      };
      page.on('response', onResponse);
      await page.goto(`${HOME}${lang}/${f}`);
      page.off('response', onResponse);
      assert.deepEqual(lost, [], f);
      assert((await page.evaluate(() => document.documentElement.scrollWidth)) <= 390, f + ' overflows');
      assert.equal(await page.locator('h1').count(), 1, f);
      assert(!(await page.content()).includes('<!-- include'), f);
      for (const t of await page.locator('script[type="application/ld+json"]').allTextContents()) JSON.parse(t);
      if (shots && /^(index|snorkeling|faq)/.test(f))
        await page.screenshot({ path: `${shots}/${f.replace('.html', '')}_${lang}.png`, fullPage: true });
    }
    await page.close();
  }
  await browser.close();
  server.close();
  console.log('form ok');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
