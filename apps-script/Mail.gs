/**
 * 메일 템플릿. 집합 장소·시간 같은 사실 정보는 여기 고정 문구로만 쓴다.
 * 예약마다 바뀌는 값({예약번호}, {날짜} 등)만 끼워 넣는다.
 */

var MEETING = {
  place: { ko: '기노완 마린지원센터 주차장', en: 'Ginowan Marine Support Center parking lot', ja: '宜野湾マリン支援センター駐車場' },
  address: '〒901-2223 沖縄県宜野湾市大山7-10-27',
  map: 'https://www.google.com/maps/search/?api=1&query=%E5%AE%9C%E9%87%8E%E6%B9%BE%E3%83%9E%E3%83%AA%E3%83%B3%E6%94%AF%E6%8F%B4%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC'
};

var ROLES = {
  ko: '판매·결제·고객 문의 창구는 Flare Dive이고, 투어 진행·현장 안전 관리·보험은 Dive Shop cheers가 맡습니다.',
  en: 'Flare Dive handles sales, payment and customer enquiries. Dive Shop cheers runs the tour and is responsible for on-site safety and insurance.'
};

var L = {
  ko: {
    sender: '오키나와 스노클링·체험다이빙',
    confirmSubject: '예약이 확정되었습니다 - {product} {date} {time} (예약번호 {id})',
    reminderSubject: '모레 투어 안내 - {product} {date} {time}',
    reviewSubject: '투어는 즐거우셨습니까?',
    hello: '{name} 님, 안녕하십니까. 오키나와 스노클링·체험다이빙입니다.',
    confirmLead: '결제가 완료되어 아래와 같이 예약이 확정되었습니다.',
    reminderLead: '모레 투어 일정을 다시 안내해 드립니다.',
    papersTitle: '📄 투어 당일 서류를 지참해 주십시오',
    papers: { doctor: '의사 진단서', history: '병력 진단서', guardian: '보호자 동의서 (보호자가 함께 오시면 현장에서 작성)' },
    papersNote: '서류가 없어 참가하지 못하면 환불되지 않습니다.',
    noRefundTitle: '⚠️ 건강·음주·서류 문제로 현장에서 참가할 수 없게 되면 환불되지 않습니다',
    noRefundBody: '당일 건강 상태나 음주로 강사가 참가를 거절하거나, 보호자 동의서나 진단서가 없어 참가하지 못하면 요금은 환불되지 않습니다.',
    flightTitle: '✈️ 비행기 탑승은 다이빙 후 18시간이 지나면 가능합니다',
    flightBody: '다음 비행기 탑승이 다이빙 후 18시간 이후인지 확인해 주십시오.',
    rows: { id: '예약번호', product: '상품', date: '날짜', time: '집합 시간', people: '인원', total: '결제 금액', lead: '대표자', place: '집합 장소' },
    peopleUnit: '명', yen: '엔',
    map: 'Google 지도에서 보기',
    parking: '센터 주차장은 무료입니다.',
    guideTitle: '📖 투어 전에 안내 페이지를 읽어 주십시오',
    guideBody: '당일 흐름, 준비물, 장비 사용법을 정리했습니다. 동행자에게도 아래 버튼으로 공유해 주십시오. 메일을 그대로 전달하셔도 됩니다.',
    guideBtn: '안내 페이지 열기',
    shareLine: 'LINE으로 공유', shareWa: 'WhatsApp으로 공유',
    bringTitle: '🎒 준비물',
    bring: '수영복, 수건, 갈아입을 옷, 샌들 (멀미가 걱정되시면 멀미약)',
    weatherTitle: '🌤️ 전날 저녁 메일을 확인해 주십시오',
    weather: '투어 전날 저녁에 기상 상황에 따른 진행 여부와 장소 변경 여부를 예약 시 입력하신 이메일로 알려 드립니다. 메일이 보이지 않으면 스팸함도 확인해 주십시오. 기상 악화로 투어가 중지되면 전액 환불합니다.',
    cancelTitle: '💳 취소 수수료',
    cancel: '3일 전까지 무료 / 2일 전 50% / 1일 전 70% / 당일·연락 없는 불참 100%. 출항 시간까지 도착하지 못하시면 당일 취소로 처리합니다. 날짜와 시간은 3일 전까지 무료로 바꿀 수 있습니다. 변경과 취소는 메일에 답장해 알려 주십시오.',
    contact: '문의: 메일에 답장하시거나 {email}으로 연락해 주십시오.',
    reviewBody: '어제 투어에 참가해 주셔서 감사합니다. 괜찮으시다면 후기를 남겨 주십시오. 다음 손님들에게 큰 도움이 됩니다.',
    reviewBtn: '후기 남기기',
    sign: '오키나와 스노클링·체험다이빙 (Flare Dive 운영)'
  },
  en: {
    sender: 'Okinawa Snorkeling & Discover Scuba',
    confirmSubject: 'Booking confirmed - {product} {date} {time} (Booking {id})',
    reminderSubject: 'Your tour in two days - {product} {date} {time}',
    reviewSubject: 'How was your tour?',
    hello: 'Dear {name},',
    confirmLead: 'Thank you for your payment. Your booking is confirmed as follows.',
    reminderLead: 'This is a reminder of your tour in two days.',
    papersTitle: '📄 Please bring these documents on the tour day',
    papers: { doctor: "doctor's certificate", history: 'medical history certificate', guardian: 'parental consent form (filled in on the day if a parent or guardian comes along)' },
    papersNote: 'If you cannot join because a document is missing, there is no refund.',
    noRefundTitle: '⚠️ No refund if you cannot join on the day because of health, alcohol or missing documents',
    noRefundBody: 'If the instructor declines your participation on site because of your health condition or alcohol, or you cannot join because a parental consent form or certificate is missing, the fee will not be refunded.',
    flightTitle: '✈️ You can fly 18 hours after diving',
    flightBody: 'Check that your next flight is at least 18 hours after your dive.',
    rows: { id: 'Booking no.', product: 'Tour', date: 'Date', time: 'Meeting time', people: 'Participants', total: 'Amount paid', lead: 'Lead guest', place: 'Meeting point' },
    peopleUnit: '', yen: ' JPY',
    map: 'Open in Google Maps',
    parking: 'The center parking lot is free.',
    guideTitle: '📖 Please read the guide before your tour',
    guideBody: 'It covers the schedule, what to bring and how to use the equipment. Please share it with your group using the buttons below, or simply forward this email.',
    guideBtn: 'Open the guide',
    shareLine: 'Share on LINE', shareWa: 'Share on WhatsApp',
    bringTitle: '🎒 What to bring',
    bring: 'Swimwear, towel, a change of clothes, sandals (and motion-sickness medicine if you need it)',
    weatherTitle: '🌤️ Check your email the evening before',
    weather: 'On the evening before the tour, we will email this address to confirm whether the tour goes ahead and whether the location changes due to weather. Please check your spam folder too. If the tour is cancelled due to bad weather, you will receive a full refund.',
    cancelTitle: '💳 Cancellation fees',
    cancel: 'Free up to 3 days before / 2 days before: 50% / 1 day before: 70% / On the day or no-show: 100%. If you do not arrive by the departure time, it is treated as a same-day cancellation. You can change the date and time free of charge up to 3 days before. To change or cancel, please reply to this email.',
    contact: 'Questions: reply to this email or write to {email}.',
    reviewBody: 'Thank you for joining our tour yesterday. If you have a moment, we would be grateful for a review. It helps future guests a lot.',
    reviewBtn: 'Write a review',
    sign: 'Okinawa Snorkeling & Discover Scuba (by Flare Dive)'
  }
};

function fill_(s, map) {
  return String(s).replace(/\{(\w+)\}/g, function (m, k) { return map[k] !== undefined ? map[k] : m; });
}
function esc_(s) {
  return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}
function yen_(n, lang) {
  var s = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return lang === 'en' ? '¥' + s : s + L.ko.yen;
}

function guideUrl_(r) {
  return prop_('SITE_BASE_URL').replace(/\/$/, '') + '/' + r.lang + '/' + PRODUCTS[r.product].guide;
}

function head_(title) {
  return '<h3 style="margin:20px 0 6px;font-size:16px">' + esc_(title) + '</h3>';
}

function box_(title, body, color) {
  return '<div style="border:2px solid ' + color + ';background:#fff4e5;border-radius:10px;padding:12px 14px;margin:14px 0;color:#7a4300">' +
    '<strong style="display:block;margin-bottom:4px;color:#c62828">' + esc_(title) + '</strong>' + esc_(body) + '</div>';
}

// 참가자별로 필요한 서류. 없으면 아무것도 넣지 않는다
function papersBox_(r, t) {
  var lines = [];
  (r.participants || []).forEach(function (x) {
    var need = papers_(x).map(function (k) { return t.papers[k]; });
    if (need.length) lines.push(x.name + ': ' + need.join(', '));
  });
  return lines.length ? box_(t.papersTitle, lines.join(' / ') + '.' + ' ' + t.papersNote, '#e8890c') : '';
}

function bookingTable_(r, t) {
  var rows = [
    [t.rows.id, r.bookingId],
    [t.rows.product, PRODUCTS[r.product].name[r.lang]],
    [t.rows.date, r.date],
    [t.rows.time, r.time],
    [t.rows.people, r.people + t.peopleUnit],
    [t.rows.total, yen_(r.total, r.lang)],
    [t.rows.lead, r.leadName]
  ];
  var html = '<table style="border-collapse:collapse;width:100%;font-size:14px">';
  rows.forEach(function (x) {
    html += '<tr><th style="text-align:left;padding:6px 8px;border-bottom:1px solid #ddd;color:#5b6b72;width:35%">' + esc_(x[0]) +
      '</th><td style="padding:6px 8px;border-bottom:1px solid #ddd">' + esc_(x[1]) + '</td></tr>';
  });
  html += '<tr><th style="text-align:left;padding:6px 8px;border-bottom:1px solid #ddd;color:#5b6b72">' + esc_(t.rows.place) +
    '</th><td style="padding:6px 8px;border-bottom:1px solid #ddd">' + esc_(MEETING.place[r.lang]) + '<br>' + esc_(MEETING.address) +
    '<br><a href="' + MEETING.map + '">' + esc_(t.map) + '</a><br><span style="color:#5b6b72">' + esc_(t.parking) + '</span></td></tr>';
  return html + '</table>';
}

function guideBlock_(r, t) {
  var url = guideUrl_(r);
  var line = 'https://social-plugins.line.me/lineit/share?url=' + encodeURIComponent(url);
  var wa = 'https://wa.me/?text=' + encodeURIComponent(url);
  var btn = 'display:inline-block;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:bold;margin:4px 6px 4px 0;';
  return head_(t.guideTitle) + '<p>' + esc_(t.guideBody) + '</p>' +
    '<p><a href="' + url + '" style="' + btn + 'background:#0a5d7a;color:#fff">' + esc_(t.guideBtn) + '</a>' +
    '<a href="' + line + '" style="' + btn + 'background:#06c755;color:#fff">' + esc_(t.shareLine) + '</a>' +
    '<a href="' + wa + '" style="' + btn + 'background:#25d366;color:#fff">' + esc_(t.shareWa) + '</a></p>' +
    '<p style="color:#5b6b72;font-size:13px">' + esc_(url) + '</p>';
}

function wrap_(inner, t) {
  return '<div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1d2a30;line-height:1.7;font-size:15px">' + inner +
    '<p style="margin-top:24px;padding-top:12px;border-top:1px solid #ddd;color:#5b6b72;font-size:13px">' +
    esc_(ROLES[t === L.en ? 'en' : 'ko']) + '<br>' + esc_(fill_(t.contact, { email: contactEmail_() })) + '<br>' + esc_(t.sign) + '</p></div>';
}

// 글자만 있는 본문도 함께 보낸다. HTML만 보내면 스팸으로 분류되기 쉽다.
function plain_(html) {
  return html.replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g, '$2: $1\n').replace(/<\/th>/g, ': ')
    .replace(/<br>|<\/(p|h3|tr|div|strong)>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

// 손님에게 보낸 메일은 숨은 참조로 Flare에도 남긴다.
// MAIL_FROM과 RESEND_API_KEY가 모두 있으면 그 주소로 보낸다. 실패하면 구글 계정 주소로라도 보내고 Flare에 알린다.
function send_(to, subject, html, t) {
  var from = prop_('MAIL_FROM', '');
  if (from && prop_('RESEND_API_KEY', '')) {
    try {
      resend_(from, to, subject, html, t);
      return;
    } catch (err) {
      console.error('Resend 발송 실패: ' + err);
      alertFlare_('resend', from + ' 주소로 메일을 보내지 못했습니다', '손님 메일은 ' + prop_('FLARE_EMAIL') + ' 주소로 대신 보냅니다. Resend의 키, 도메인 인증, 발송 한도를 확인해 주십시오.', err);
    }
  }
  MailApp.sendEmail({ to: to, bcc: prop_('FLARE_EMAIL'), subject: subject, body: plain_(html), htmlBody: html,
                      name: t.sender, replyTo: contactEmail_() });
}

// 응답을 받지 못했을 때만 한 번 더 보낸다. 같은 Idempotency-Key를 쓰므로 두 통이 가지 않는다.
function resend_(from, to, subject, html, t) {
  var options = {
    method: 'post',
    contentType: 'application/json',
    headers: { 'Authorization': 'Bearer ' + prop_('RESEND_API_KEY'), 'Idempotency-Key': Utilities.getUuid() },
    payload: JSON.stringify({ from: t.sender + ' <' + from + '>', to: [to], bcc: [prop_('FLARE_EMAIL')], reply_to: contactEmail_(),
                              subject: subject, html: html, text: plain_(html) }),
    muteHttpExceptions: true
  };
  var res;
  try { res = UrlFetchApp.fetch('https://api.resend.com/emails', options); }
  catch (err) { res = UrlFetchApp.fetch('https://api.resend.com/emails', options); }
  if (res.getResponseCode() >= 300) throw new Error('Resend ' + res.getResponseCode() + ': ' + res.getContentText());
}

// 손님에게 보여 주고 답장을 받는 주소. 알림과 사본은 FLARE_EMAIL로 간다
function contactEmail_() {
  return prop_('CONTACT_EMAIL', '') || prop_('FLARE_EMAIL');
}

function texts_(r) {
  if (!L[r.lang]) throw new Error('예약 언어를 알 수 없다: ' + r.lang);
  return L[r.lang];
}

function sendConfirmation_(r) {
  var t = texts_(r);
  var vars = { id: r.bookingId, product: PRODUCTS[r.product].name[r.lang], date: r.date, time: r.time };
  var html = '<p>' + esc_(fill_(t.hello, { name: r.leadName })) + '</p><p>' + esc_(t.confirmLead) + '</p>' +
    box_(t.noRefundTitle, t.noRefundBody, '#e8890c') +
    papersBox_(r, t) +
    (r.product === 'diving' ? box_(t.flightTitle, t.flightBody, '#e8890c') : '') +
    bookingTable_(r, t) +
    guideBlock_(r, t) +
    head_(t.bringTitle) + '<p>' + esc_(t.bring) + '</p>' +
    head_(t.weatherTitle) + '<p>' + esc_(t.weather) + '</p>' +
    head_(t.cancelTitle) + '<p style="color:#c62828;font-weight:bold">' + esc_(t.cancel) + '</p>';
  send_(r.email, fill_(t.confirmSubject, vars), wrap_(html, t), t);
}

function sendReminder_(r) {
  var t = texts_(r);
  var vars = { id: r.bookingId, product: PRODUCTS[r.product].name[r.lang], date: r.date, time: r.time };
  var html = '<p>' + esc_(fill_(t.hello, { name: r.leadName })) + '</p><p>' + esc_(t.reminderLead) + '</p>' +
    bookingTable_(r, t) +
    head_(t.bringTitle) + '<p>' + esc_(t.bring) + '</p>' +
    head_(t.weatherTitle) + '<p>' + esc_(t.weather) + '</p>' +
    box_(t.noRefundTitle, t.noRefundBody, '#e8890c') +
    papersBox_(r, t) +
    (r.product === 'diving' ? box_(t.flightTitle, t.flightBody, '#e8890c') : '') +
    guideBlock_(r, t);
  send_(r.email, fill_(t.reminderSubject, vars), wrap_(html, t), t);
}

function sendReviewRequest_(r) {
  var t = texts_(r);
  var html = '<p>' + esc_(fill_(t.hello, { name: r.leadName })) + '</p><p>' + esc_(t.reviewBody) + '</p>' +
    '<p><a href="' + prop_('REVIEW_URL') + '" style="display:inline-block;padding:10px 16px;border-radius:8px;background:#0a5d7a;color:#fff;text-decoration:none;font-weight:bold">' +
    esc_(t.reviewBtn) + '</a></p>';
  send_(r.email, t.reviewSubject, wrap_(html, t), t);
}

// cheers 알림 (일본어)
function sendCheersNotice_(r, kind) {
  // cheers 메일 주소가 비어 있으면 보내지 않는다 (예약 공유는 TimeTree가 맡는다).
  if (!prop_('CHEERS_EMAIL', '')) return;
  var label = { 'new': '【新規予約】', changed: '【予約変更】', cancelled: '【予約取消】' }[kind] || '【お知らせ】';
  var p = PRODUCTS[r.product];
  var lines = [
    'cheers 様', '', 'Flare Dive です。以下の内容をご確認ください。', '',
    '予約番号: ' + r.bookingId,
    'ステータス: ' + label.replace(/[【】]/g, ''),
    'プラン: ' + p.name.ja,
    '日付: ' + r.date,
    '集合時間: ' + r.time,
    '人数: ' + r.people + '名',
    '代表者: ' + r.leadName,
    '代表者電話: ' + r.phone,
    '言語: ' + (r.lang === 'en' ? '英語' : '韓国語'),
    '', '■ 参加者'
  ];
  (r.participants || []).forEach(function (x, i) {
    lines.push((i + 1) + '. ' + x.name + ' / ' + x.age + '歳 / 身長' + x.height + 'cm / 体重' + x.weight + 'kg / 足' + footJa_(x.foot) +
      ' / メガネ: ' + (x.glasses === 'yes' ? 'あり' : 'なし') + ' / 度付きマスク希望: ' + (x.mask === 'yes' ? 'あり' : 'なし') + papersJa_(x));
  });
  if (r.note) lines.push('', '■ 要望', r.note);
  lines.push('', '■ 精算', '1名あたり ' + p.cheers.toLocaleString() + '円 × ' + r.people + '名 = ' + (p.cheers * r.people).toLocaleString() + '円（実施人数分を月末にご請求ください）');
  lines.push('', '前日夕方の催行可否・ビーチ変更のご連絡は、Flare Dive までお願いいたします。お客様へは Flare Dive からメールでご連絡します。', '', 'Flare Dive');
  MailApp.sendEmail({ to: prop_('CHEERS_EMAIL'), cc: prop_('FLARE_EMAIL'),
                      subject: label + ' ' + p.name.ja + ' ' + r.date + ' ' + r.time + ' ' + r.people + '名 (' + r.bookingId + ')',
                      body: lines.join('\n'), name: prop_('SENDER_NAME', 'Flare Dive'), replyTo: prop_('FLARE_EMAIL') });
}
