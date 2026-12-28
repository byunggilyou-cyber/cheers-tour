(function () {
  "use strict";
  var CFG = window.SITE_CONFIG || {};
  var LANG = (document.documentElement.lang || "ko").slice(0, 2) === "en" ? "en" : "ko";

  var T = {
    ko: {
      copied: "링크를 복사했습니다. 메신저에 붙여 넣어 보내 주세요.",
      shareFail: "공유하지 못했습니다. 주소창의 링크를 복사해 보내 주세요.",
      person: "참가자",
      name: "이름 (여권 영문 표기)",
      age: "만 나이 (투어 당일 기준)",
      height: "신장 (cm)",
      weight: "체중 (kg)",
      foot: "신발 사이즈",
      footPick: "선택",
      footOther: "목록에 없음 (US·EU·UK 등 직접 입력)",
      footText: "평소 신는 신발 사이즈 (단위 포함)",
      footHint: "환산하지 말고 단위와 함께 적어 주십시오. 예: US 남성 9, EU 42",
      footOpt: function (cm) { return cm + "cm (" + Math.round(cm * 10) + "mm)"; },
      medical: {
        snorkel: "실신이나 어지러움을 겪은 적이 있거나, 졸음·집중력 저하 주의가 있는 약을 복용 중입니까?",
        diving: "만성 질환이 있거나 정기적으로 복용하는 약이 있습니까?"
      },
      needMedical: "의사 소견서를 지참하면 참가할 수 있습니다. 소견서가 없어 참가하지 못하면 환불되지 않습니다.",
      needMinor: "미성년자는 보호자가 현장에서 PADI 서류에 함께 서명하면 참가할 수 있습니다. 보호자가 오지 않으시면 미리 문의해 주십시오. 보호자 서명이 없어 참가하지 못하면 환불되지 않습니다.",
      glasses: "안경 착용",
      mask: "도수 마스크 대여 희망",
      yes: "예",
      no: "아니요",
      ageError: function (min, max) { return "만 " + min + "~" + max + "세가 참가할 수 있습니다."; },
      dateError: "투어일 3일 전까지만 예약할 수 있습니다. 더 가까운 날짜는 문의해 주십시오.",
      required: "다음 항목을 확인해 주십시오.",
      fields: { date: "날짜", time: "집합 시간", lead_name: "대표자 이름", email: "이메일 주소 (예: name@example.com)", phone: "휴대전화 번호 (숫자 8~15자리)",
                p_name: "이름", p_age: "만 나이", p_height: "신장 (80~230cm)", p_weight: "체중 (15~200kg)", p_foot: "신발 사이즈", p_footText: "신발 사이즈 (단위 포함)",
                p_medical: "건강 확인", p_glasses: "안경 착용", p_mask: "도수 마스크", consent_health: "참가 조건 확인", consent_norefund: "환불 불가 동의", consent_terms: "규정 동의" },
      guardian: "15세 이하는 보호자와 함께 참가할 수 있습니다. 보호자도 참가자로 넣어 주십시오.",
      restored: "이 창에서 입력하던 내용을 다시 불러왔습니다. 동의 항목은 다시 확인해 주십시오.",
      fresh: "처음부터 다시 입력",
      sumTitle: "예약 내용 확인",
      sum: { tour: "상품", when: "날짜·집합 시간", people: "인원", email: "확정 메일을 받을 주소", total: "결제 금액" },
      peopleUnit: "명",
      notYet: "아직 입력하지 않았습니다",
      sending: "예약 정보를 확인하고 있습니다. 잠시 후 결제 페이지로 이동합니다.",
      sendFail: "예약을 접수하지 못했습니다. 잠시 후 다시 시도하시거나 이메일로 문의해 주십시오.",
      notReady: "예약 시스템 준비 중입니다. 이메일로 문의해 주십시오.",
      closedMark: "(마감)",
      closedDay: "선택하신 날짜는 투어를 진행하지 않습니다. 다른 날짜를 골라 주십시오.",
      closedSlot: "선택하신 날짜와 시간은 투어를 진행하지 않습니다. 다른 날짜나 시간을 골라 주십시오.",
      errors: {
        people: "선택하신 상품의 예약 가능 인원을 확인해 주십시오.",
        participant: function (n) { return "참가자 " + n + "의 정보를 확인해 주십시오. 모든 칸을 입력해야 예약할 수 있습니다."; },
        contact: "대표자 이름, 이메일, 휴대전화 번호를 확인해 주십시오.",
        consent: "동의 항목 세 가지를 모두 확인해 주십시오.",
        pending: "같은 이메일로 결제를 기다리는 예약이 3건 있습니다. 먼저 결제하시거나 결제 기한이 지난 뒤 다시 예약해 주십시오."
      },
      yen: "엔",
      total: "결제 금액"
    },
    en: {
      copied: "Link copied. Paste it into your messenger to share.",
      shareFail: "Could not share. Please copy the link from the address bar.",
      person: "Participant",
      name: "Name (as in passport)",
      age: "Age (on the tour day)",
      height: "Height (cm)",
      weight: "Weight (kg)",
      foot: "Shoe size",
      footPick: "Select",
      footOther: "Not listed (enter US, EU or UK size)",
      footText: "Your usual shoe size, with the unit",
      footHint: "Please do not convert it. Examples: US men's 9, US women's 7, EU 42",
      footOpt: function (cm) { return cm + " cm"; },
      medical: {
        snorkel: "Have you had fainting or dizzy spells, or do you take medication that warns of drowsiness or reduced alertness?",
        diving: "Do you have a chronic condition or take medication regularly?"
      },
      needMedical: "You can take part with a doctor's written approval. If you cannot join because you do not have it, there is no refund.",
      needMinor: "Minors can take part when a parent or guardian also signs the PADI form on site. If a parent or guardian is not coming, please contact us in advance. If the signature is missing and they cannot join, there is no refund.",
      glasses: "Wears glasses",
      mask: "Wants a prescription mask (rental)",
      yes: "Yes",
      no: "No",
      ageError: function (min, max) { return "Ages " + min + " to " + max + " only."; },
      dateError: "Bookings close 3 days before the tour date. For closer dates, please contact us.",
      required: "Please check the following:",
      fields: { date: "Date", time: "Meeting time", lead_name: "Lead guest's name", email: "Email address (e.g. name@example.com)", phone: "Mobile number (8 to 15 digits)",
                p_name: "name", p_age: "age", p_height: "height (80–230 cm)", p_weight: "weight (15–200 kg)", p_foot: "shoe size", p_footText: "shoe size with the unit",
                p_medical: "health question", p_glasses: "glasses", p_mask: "prescription mask", consent_health: "Participation conditions", consent_norefund: "No-refund agreement", consent_terms: "Policy agreement" },
      guardian: "Children aged 15 or under can take part with a parent or guardian. Please add the parent or guardian as a participant.",
      restored: "We have restored what you entered in this tab. Please confirm the consent items again.",
      fresh: "Clear and start again",
      sumTitle: "Check your booking",
      sum: { tour: "Tour", when: "Date and meeting time", people: "People", email: "Confirmation email goes to", total: "Total" },
      peopleUnit: "",
      notYet: "Not entered yet",
      sending: "Checking your booking. You will be taken to the payment page shortly.",
      sendFail: "We could not take your booking. Please try again later or contact us by email.",
      notReady: "Online booking is being prepared. Please contact us by email.",
      closedMark: "(closed)",
      closedDay: "No tour runs on the selected date. Please choose another date.",
      closedSlot: "No tour runs on the selected date and time. Please choose another date or time.",
      errors: {
        people: "Please check the group size allowed for the selected tour.",
        participant: function (n) { return "Please check the details of participant " + n + ". Every field is required."; },
        contact: "Please check the lead guest's name, email and phone number.",
        consent: "Please confirm all three consent items.",
        pending: "There are already 3 unpaid bookings under this email. Please pay for one of them, or try again after the payment deadline."
      },
      yen: " JPY",
      total: "Total"
    }
  }[LANG];

  function fmtYen(n) {
    var s = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return LANG === "en" ? "¥" + s : s + T.yen;
  }

  // ---- contact email ----
  document.querySelectorAll("[data-contact-email]").forEach(function (el) {
    var mail = CFG.CONTACT_EMAIL || "";
    el.textContent = mail;
    if (el.tagName === "A") el.href = "mailto:" + mail;
  });

  // ---- share buttons ----
  document.querySelectorAll("[data-share]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var data = { title: document.title, url: location.href.split("#")[0].split("?")[0] };
      if (navigator.share) {
        navigator.share(data).catch(function () {});
        return;
      }
      if (navigator.clipboard) {
        navigator.clipboard.writeText(data.url).then(function () { alert(T.copied); }, function () { alert(T.shareFail); });
      } else {
        alert(T.shareFail);
      }
    });
  });

  // ---- thanks page: 결제 직후 바로 확인 요청 ----
  var bk = new URLSearchParams(location.search).get("b");
  if (bk && CFG.APPS_SCRIPT_URL && /thanks\.html$/.test(location.pathname)) {
    fetch(CFG.APPS_SCRIPT_URL + "?action=check&b=" + encodeURIComponent(bk)).catch(function () {});
    try { sessionStorage.removeItem("tour-booking"); } catch (e) {}
    var idBox = document.querySelector("[data-booking-id]");
    if (idBox && /^CH[0-9A-Z]{6,20}$/.test(bk)) {
      idBox.querySelector("strong").textContent = bk;
      idBox.hidden = false;
    }
  }

  // ---- booking form ----
  var form = document.getElementById("booking-form");
  if (!form) return;

  var productSel = form.querySelector("[name=product]");
  var dateInput = form.querySelector("[name=date]");
  var timeSel = form.querySelector("[name=time]");
  var peopleSel = form.querySelector("[name=people]");
  var partBox = document.getElementById("participants");
  var totalEl = document.getElementById("total");
  var submitBtn = document.getElementById("submit-btn");
  var statusEl = document.getElementById("form-status");
  var DRAFT_KEY = "tour-booking";

  // product from URL
  var qp = new URLSearchParams(location.search).get("product");
  if (qp && CFG.PRODUCTS[qp]) productSel.value = qp;

  // time options
  (CFG.TIMES || []).forEach(function (t) {
    var o = document.createElement("option"); o.value = t; o.textContent = t; timeSel.appendChild(o);
  });

  // people options
  function fillPeople() {
    var p = CFG.PRODUCTS[productSel.value] || {};
    var max = p.maxPeople || CFG.MAX_PEOPLE;
    var cur = parseInt(peopleSel.value, 10) || CFG.MIN_PEOPLE;
    peopleSel.innerHTML = "";
    for (var i = CFG.MIN_PEOPLE; i <= max; i++) {
      var o = document.createElement("option"); o.value = i; o.textContent = i; peopleSel.appendChild(o);
    }
    peopleSel.value = String(Math.min(cur, max));
    var hint = form.querySelector("[data-people-hint]");
    if (hint) {
      var en = document.documentElement.lang === "en";
      hint.textContent = "(" + CFG.MIN_PEOPLE + (en ? "–" : "~") + max + (en ? ")" : "명)");
    }
  }
  fillPeople();

  // earliest date in Japan time
  function jstToday() {
    var now = new Date(Date.now() + 9 * 3600 * 1000);
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  function iso(d) { return d.toISOString().slice(0, 10); }
  var minDate = jstToday(); minDate.setUTCDate(minDate.getUTCDate() + (CFG.BOOKING_LEAD_DAYS || 3));
  dateInput.min = iso(minDate);

  // closed slots from cheers' TimeTree (via Apps Script)
  var closed = {};
  function applyClosed() {
    var list = closed[dateInput.value] || [];
    var open = 0;
    Array.prototype.forEach.call(timeSel.options, function (o) {
      var off = list.indexOf(o.value) >= 0;
      o.disabled = off;
      o.textContent = o.value + (off ? " " + T.closedMark : "");
      if (!off) open++;
    });
    if (timeSel.selectedOptions[0] && timeSel.selectedOptions[0].disabled) {
      var firstOpen = Array.prototype.filter.call(timeSel.options, function (o) { return !o.disabled; })[0];
      timeSel.value = firstOpen ? firstOpen.value : "";
    }
    var note = form.querySelector("[data-closed-note]");
    if (note) note.textContent = dateInput.value && open === 0 ? T.closedDay : "";
  }
  if (CFG.APPS_SCRIPT_URL) {
    fetch(CFG.APPS_SCRIPT_URL + "?action=closed")
      .then(function (r) { return r.json(); })
      .then(function (res) { if (res && res.closed) { closed = res.closed; applyClosed(); } })
      .catch(function () {});
  }
  dateInput.addEventListener("change", applyClosed);

  function product() { return CFG.PRODUCTS[productSel.value]; }

  function renderParticipants() {
    var n = parseInt(peopleSel.value, 10) || CFG.MIN_PEOPLE;
    var existing = partBox.querySelectorAll("fieldset").length;
    for (var k = existing; k < n; k++) partBox.appendChild(participantBlock(k + 1));
    while (partBox.querySelectorAll("fieldset").length > n) partBox.removeChild(partBox.lastElementChild);
    updateAgeHints();
    updateTotal();
  }

  function radio(name, idx) {
    return '<div class="radio-row" role="radiogroup" aria-labelledby="' + name + idx + '_label">' +
      '<label><input type="radio" name="' + name + idx + '" value="yes" required> ' + T.yes + '</label>' +
      '<label><input type="radio" name="' + name + idx + '" value="no"> ' + T.no + '</label></div>';
  }

  function footOptions() {
    var html = '<option value="">' + T.footPick + '</option>';
    if (LANG === "en") html += '<option value="other">' + T.footOther + '</option>';
    for (var cm = 15; cm <= 31; cm += 0.5) html += '<option value="' + cm + '">' + T.footOpt(cm) + '</option>';
    if (LANG !== "en") html += '<option value="other">' + T.footOther + '</option>';
    return html;
  }

  function participantBlock(idx) {
    var fs = document.createElement("fieldset");
    fs.setAttribute("data-idx", idx);
    fs.innerHTML =
      '<legend>' + T.person + ' ' + idx + '</legend>' +
      '<div class="field"><label for="p_name' + idx + '">' + T.name + '</label><input type="text" id="p_name' + idx + '" name="p_name' + idx + '" maxlength="100" required autocomplete="off"></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="p_age' + idx + '">' + T.age + ' <span class="hint age-hint"></span></label><input type="number" inputmode="numeric" step="1" id="p_age' + idx + '" name="p_age' + idx + '" min="1" max="99" required></div>' +
        '<div class="field"><label for="p_foot' + idx + '">' + T.foot + '</label><select id="p_foot' + idx + '" name="p_foot' + idx + '" required>' + footOptions() + '</select></div>' +
      '</div>' +
      '<div class="field foot-other" hidden><label for="p_footText' + idx + '">' + T.footText + ' <span class="hint">' + T.footHint + '</span></label><input type="text" id="p_footText' + idx + '" name="p_footText' + idx + '" maxlength="30" autocomplete="off"></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="p_height' + idx + '">' + T.height + '</label><input type="number" inputmode="decimal" step="any" id="p_height' + idx + '" name="p_height' + idx + '" min="80" max="230" required></div>' +
        '<div class="field"><label for="p_weight' + idx + '">' + T.weight + '</label><input type="number" inputmode="decimal" step="any" id="p_weight' + idx + '" name="p_weight' + idx + '" min="15" max="200" required></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="field"><span class="label" id="p_glasses' + idx + '_label">' + T.glasses + '</span>' + radio("p_glasses", idx) + '</div>' +
        '<div class="field"><span class="label" id="p_mask' + idx + '_label">' + T.mask + '</span>' + radio("p_mask", idx) + '</div>' +
      '</div>' +
      '<div class="field"><span class="label" id="p_medical' + idx + '_label"></span>' + radio("p_medical", idx) + '</div>' +
      '<div class="error age-error" hidden></div>' +
      '<ul class="papers" aria-live="polite" hidden></ul>';
    fs.addEventListener("input", function () { refreshParticipant(fs); });
    fs.addEventListener("change", function () { refreshParticipant(fs); });
    return fs;
  }

  // 나이와 답변에 따라 필요한 서류를 바로 보여 준다
  function refreshParticipant(fs) {
    var i = fs.getAttribute("data-idx");
    var other = fs.querySelector("[name=p_foot" + i + "]").value === "other";
    fs.querySelector(".foot-other").hidden = !other;
    fs.querySelector("[name=p_footText" + i + "]").required = other;
    var age = parseInt(fs.querySelector("[name=p_age" + i + "]").value, 10);
    var medical = fs.querySelector("[name=p_medical" + i + "]:checked");
    var notes = [];
    if (medical && medical.value === "yes") notes.push(T.needMedical);
    if (age < 18) notes.push(T.needMinor);
    var ul = fs.querySelector(".papers");
    ul.innerHTML = notes.map(function (n) { return "<li>" + n + "</li>"; }).join("");
    ul.hidden = !notes.length;
    validateAges();
  }

  function updateAgeHints() {
    var p = product();
    partBox.querySelectorAll(".age-hint").forEach(function (el) { el.textContent = "(" + p.minAge + "–" + p.maxAge + ")"; });
    partBox.querySelectorAll("input[name^=p_age]").forEach(function (el) { el.min = p.minAge; el.max = p.maxAge; });
    // 건강 질문은 상품마다 다르다. 질문이 바뀌면 답을 다시 받는다
    partBox.querySelectorAll("fieldset").forEach(function (fs) {
      var q = fs.querySelector("[id^=p_medical][id$=_label]"), text = T.medical[productSel.value];
      if (q.textContent === text) return;
      q.textContent = text;
      fs.querySelectorAll("[name^=p_medical]").forEach(function (r) { r.checked = false; });
      refreshParticipant(fs);
    });
    validateAges();
  }

  function validateAges() {
    var p = product(); var ok = true;
    partBox.querySelectorAll("fieldset").forEach(function (fs) {
      var input = fs.querySelector("input[name^=p_age]");
      var err = fs.querySelector(".age-error");
      var v = parseInt(input.value, 10);
      var bad = input.value !== "" && (v < p.minAge || v > p.maxAge);
      err.hidden = !bad; err.textContent = bad ? T.ageError(p.minAge, p.maxAge) : "";
      if (bad) ok = false;
    });
    return ok;
  }

  function whenText() {
    if (!dateInput.value) return "";
    var d = new Date(dateInput.value + "T00:00:00Z");
    var day = new Intl.DateTimeFormat(LANG === "en" ? "en-GB" : "ko-KR", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric", weekday: "short" }).format(d);
    if (LANG === "ko") day = day.replace(/ (\S)$/, "($1)");
    return timeSel.value ? day + " " + timeSel.value : day;
  }

  // 결제 전에 날짜, 인원, 메일 주소를 한 번 더 보여 준다
  function updateTotal() {
    var n = parseInt(peopleSel.value, 10) || 0;
    var rows = [
      [T.sum.tour, product().name[LANG]],
      [T.sum.when, whenText()],
      [T.sum.people, n + T.peopleUnit],
      [T.sum.email, form.querySelector("[name=email]").value.trim()],
      [T.sum.total, fmtYen(product().price * n) + " (" + fmtYen(product().price) + " × " + n + ")"]
    ];
    totalEl.innerHTML = "";
    var h = document.createElement("strong"); h.textContent = T.sumTitle; totalEl.appendChild(h);
    var dl = document.createElement("dl");
    rows.forEach(function (r) {
      var dt = document.createElement("dt"); dt.textContent = r[0];
      var dd = document.createElement("dd"); dd.textContent = r[1] || T.notYet;
      if (!r[1]) dd.className = "hint";
      dl.appendChild(dt); dl.appendChild(dd);
    });
    totalEl.appendChild(dl);
  }

  productSel.addEventListener("change", function () { fillPeople(); renderParticipants(); });
  peopleSel.addEventListener("change", renderParticipants);

  // ---- 입력 내용 보존: 새로고침하거나 결제 페이지에서 돌아와도 다시 쓰지 않게 이 탭에만 둔다 ----
  function saveDraft() {
    var f = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.hasAttribute("data-consent")) return;
      if (el.type === "radio") { if (el.checked) f[el.name] = el.value; } else f[el.name] = el.value;
    });
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(f)); } catch (e) {}
  }
  function restoreDraft() {
    var f = null;
    try { f = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null"); } catch (e) {}
    if (!f) return false;
    if (CFG.PRODUCTS[f.product] && !(qp && CFG.PRODUCTS[qp])) productSel.value = f.product;
    fillPeople();
    if (peopleSel.querySelector('option[value="' + Number(f.people) + '"]')) peopleSel.value = f.people;
    renderParticipants();
    var used = false;
    Object.keys(f).forEach(function (name) {
      if (name === "product" || name === "people" || !f[name]) return;
      if (name === "date" && f.date < dateInput.min) return;
      if (/^p_medical/.test(name) && f.product !== productSel.value) return;
      var el = form.elements[name];
      if (!el) return;
      if (typeof el.length === "number" && !el.tagName) {
        Array.prototype.forEach.call(el, function (r) { r.checked = r.value === f[name]; });
      } else el.value = f[name];
      if (name !== "time") used = true;
    });
    partBox.querySelectorAll("fieldset").forEach(refreshParticipant);
    applyClosed();
    return used;
  }

  if (restoreDraft()) showRestored(); else renderParticipants();
  updateTotal();
  form.addEventListener("input", function (e) { clearMark(e.target); updateTotal(); saveDraft(); });
  form.addEventListener("change", function (e) { clearMark(e.target); updateTotal(); saveDraft(); });

  // 여럿이 쓰는 기기에서 앞사람의 내용이 남지 않게 지우는 버튼을 함께 보여 준다
  function showRestored() {
    var box = document.createElement("p"), btn = document.createElement("button");
    box.className = "note restored"; box.textContent = T.restored + " ";
    btn.type = "button"; btn.className = "link-btn"; btn.textContent = T.fresh;
    btn.addEventListener("click", function () {
      try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) {}
      location.reload();
    });
    box.appendChild(btn); form.insertBefore(box, form.firstChild);
  }

  // ---- 빠진 항목 ----
  function clearMark(el) {
    if (!el || !el.name) return;
    form.querySelectorAll('[name="' + el.name + '"]').forEach(function (x) { x.removeAttribute("aria-invalid"); });
  }
  function fieldLabel(name) {
    var m = name.match(/^(p_[A-Za-z]+)(\d+)$/);
    return m ? T.person + " " + m[2] + " " + T.fields[m[1]] : T.fields[name] || name;
  }
  // 막힌 항목을 모두 찾아 [이름, 안내 문구]로 돌려준다
  function problems() {
    var seen = {}, out = [];
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || seen[el.name]) return;
      var bad = !el.validity.valid;
      if (el.hasAttribute("data-consent")) bad = !el.checked;
      else if (el.required && el.type === "text" && !el.value.trim()) bad = true;
      if (el.name === "email" && !/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(el.value.trim())) bad = true;
      if (el.name === "phone") { var n = el.value.replace(/\D/g, "").length; bad = n < 8 || n > 15; }
      if (/^p_footText/.test(el.name) && el.required && !(/\d/.test(el.value) && /[A-Za-z]/.test(el.value))) bad = true;
      if (el.name === "time" && !el.value) bad = true;
      if (!bad) return;
      seen[el.name] = true;
      var age = /^p_age/.test(el.name) && el.value !== "";
      out.push([el.name, el.name === "date" && el.value ? T.dateError : age ? T.person + " " + el.name.slice(5) + ": " + T.ageError(product().minAge, product().maxAge) : fieldLabel(el.name)]);
    });
    var ages = Array.prototype.map.call(partBox.querySelectorAll("input[name^=p_age]"), function (el) { return parseInt(el.value, 10); });
    if (ages.some(function (a) { return a <= 15; }) && !ages.some(function (a) { return a >= 18; }) && !ages.some(isNaN)) {
      out.push(["people", T.guardian]);
    }
    return out;
  }
  function showProblems(list) {
    statusEl.innerHTML = "";
    var p = document.createElement("p"); p.textContent = T.required; statusEl.appendChild(p);
    var ul = document.createElement("ul");
    list.forEach(function (x) {
      form.querySelectorAll('[name="' + x[0] + '"]').forEach(function (el) { el.setAttribute("aria-invalid", "true"); });
      var li = document.createElement("li"), a = document.createElement("a");
      a.href = "#"; a.textContent = x[1];
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var el = form.querySelector('[name="' + x[0] + '"]');
        el.scrollIntoView({ block: "center" }); el.focus({ preventScroll: true });
      });
      li.appendChild(a); ul.appendChild(li);
    });
    statusEl.appendChild(ul);
    statusEl.classList.add("error");
    statusEl.scrollIntoView({ block: "center" });
  }

  function collect() {
    var fd = new FormData(form);
    var n = parseInt(fd.get("people"), 10);
    var participants = [];
    for (var k = 1; k <= n; k++) {
      var foot = fd.get("p_foot" + k);
      participants.push({
        name: fd.get("p_name" + k), age: Number(fd.get("p_age" + k)),
        height: Number(fd.get("p_height" + k)), weight: Number(fd.get("p_weight" + k)),
        foot: foot === "other" ? fd.get("p_footText" + k).trim() : Number(foot),
        glasses: fd.get("p_glasses" + k), mask: fd.get("p_mask" + k), medical: fd.get("p_medical" + k)
      });
    }
    return {
      lang: LANG, product: fd.get("product"), date: fd.get("date"), time: fd.get("time"), people: n,
      leadName: fd.get("lead_name"), email: fd.get("email"), phone: fd.get("phone"),
      messenger: fd.get("messenger") || "", note: fd.get("note") || "",
      participants: participants,
      consents: { health: !!fd.get("consent_health"), noRefund: !!fd.get("consent_norefund"), terms: !!fd.get("consent_terms") }
    };
  }

  // 서버 오류 문구를 손님이 고칠 수 있는 안내로 바꾼다
  function serverError(msg) {
    msg = String(msg || "");
    var m = msg.match(/^participant (\d+)/);
    if (msg === "closed") return T.closedSlot;
    if (/^booking closes|^invalid date/.test(msg)) return T.dateError;
    if (/^people must|^participants mismatch/.test(msg)) return T.errors.people;
    if (m && /: age/.test(msg)) return T.person + " " + m[1] + ": " + T.ageError(product().minAge, product().maxAge);
    if (m) return T.errors.participant(m[1]);
    if (msg === "guardian") return T.guardian;
    if (msg === "contact") return T.errors.contact;
    if (msg === "consent required") return T.errors.consent;
    if (msg === "too many pending") return T.errors.pending;
    return T.sendFail;
  }

  // 결제 페이지에서 뒤로 돌아오면 버튼을 다시 쓸 수 있게 한다
  window.addEventListener("pageshow", function (e) {
    if (e.persisted) { submitBtn.disabled = false; statusEl.textContent = ""; }
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    statusEl.textContent = ""; statusEl.className = "form-status";
    var list = problems();
    if (list.length) { showProblems(list); return; }
    if ((closed[dateInput.value] || []).indexOf(timeSel.value) >= 0) { statusEl.textContent = T.closedSlot; statusEl.classList.add("error"); return; }
    if (!CFG.APPS_SCRIPT_URL) { statusEl.textContent = T.notReady; statusEl.classList.add("error"); return; }

    submitBtn.disabled = true;
    statusEl.textContent = T.sending;
    fetch(CFG.APPS_SCRIPT_URL, {
      method: "POST",
      credentials: "omit", // 구글 계정이 여러 개 로그인된 브라우저에서도 같은 주소로 가게 한다
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(collect())
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.ok && res.checkoutUrl) { location.href = res.checkoutUrl; return; }
        throw new Error((res && res.error) || "unknown");
      })
      .catch(function (err) {
        statusEl.textContent = serverError(err && err.message);
        statusEl.classList.add("error");
        submitBtn.disabled = false;
      });
  });
})();
