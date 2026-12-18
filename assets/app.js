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
      age: "연령 (투어 당일 기준)",
      height: "신장 (cm)",
      weight: "체중 (kg)",
      foot: "발 사이즈 (cm)",
      glasses: "안경 착용",
      mask: "도수 마스크 대여 희망",
      yes: "예",
      no: "아니요",
      ageError: function (min, max) { return min + "~" + max + "세만 참가할 수 있습니다."; },
      dateError: "투어일 3일 전까지만 예약할 수 있습니다. 더 가까운 날짜는 문의해 주십시오.",
      required: "필수 항목을 모두 입력해 주십시오.",
      sending: "예약 정보를 확인하고 있습니다. 잠시 후 결제 페이지로 이동합니다.",
      sendFail: "예약을 접수하지 못했습니다. 잠시 후 다시 시도하시거나 이메일로 문의해 주십시오.",
      notReady: "예약 시스템 준비 중입니다. 이메일로 문의해 주십시오.",
      closedMark: "(마감)",
      closedDay: "선택하신 날짜는 투어를 진행하지 않습니다. 다른 날짜를 골라 주십시오.",
      closedSlot: "선택하신 날짜와 시간은 투어를 진행하지 않습니다. 다른 날짜나 시간을 골라 주십시오.",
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
      foot: "Foot size (cm)",
      glasses: "Wears glasses",
      mask: "Wants a prescription mask (rental)",
      yes: "Yes",
      no: "No",
      ageError: function (min, max) { return "Ages " + min + " to " + max + " only."; },
      dateError: "Bookings close 3 days before the tour date. For closer dates, please contact us.",
      required: "Please fill in all required fields.",
      sending: "Checking your booking. You will be taken to the payment page shortly.",
      sendFail: "We could not take your booking. Please try again later or contact us by email.",
      notReady: "Online booking is being prepared. Please contact us by email.",
      closedMark: "(closed)",
      closedDay: "No tour runs on the selected date. Please choose another date.",
      closedSlot: "No tour runs on the selected date and time. Please choose another date or time.",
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
  var consents = form.querySelectorAll("[data-consent]");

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
    return '<div class="radio-row">' +
      '<label><input type="radio" name="' + name + idx + '" value="yes" required> ' + T.yes + '</label>' +
      '<label><input type="radio" name="' + name + idx + '" value="no"> ' + T.no + '</label></div>';
  }

  function participantBlock(idx) {
    var fs = document.createElement("fieldset");
    fs.setAttribute("data-idx", idx);
    fs.innerHTML =
      '<legend>' + T.person + ' ' + idx + '</legend>' +
      '<div class="field"><label>' + T.name + '</label><input type="text" name="p_name' + idx + '" required autocomplete="off"></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label>' + T.age + ' <span class="hint age-hint"></span></label><input type="number" inputmode="numeric" name="p_age' + idx + '" min="1" max="99" required></div>' +
        '<div class="field"><label>' + T.foot + '</label><input type="number" inputmode="decimal" step="0.5" name="p_foot' + idx + '" min="10" max="35" required></div>' +
        '<div class="field"><label>' + T.height + '</label><input type="number" inputmode="numeric" name="p_height' + idx + '" min="80" max="230" required></div>' +
        '<div class="field"><label>' + T.weight + '</label><input type="number" inputmode="numeric" name="p_weight' + idx + '" min="15" max="200" required></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="field"><label>' + T.glasses + '</label>' + radio("p_glasses", idx) + '</div>' +
        '<div class="field"><label>' + T.mask + '</label>' + radio("p_mask", idx) + '</div>' +
      '</div>' +
      '<div class="error age-error" hidden></div>';
    fs.querySelector("[name=p_age" + idx + "]").addEventListener("input", validateAges);
    return fs;
  }

  function updateAgeHints() {
    var p = product();
    partBox.querySelectorAll(".age-hint").forEach(function (el) { el.textContent = "(" + p.minAge + "–" + p.maxAge + ")"; });
    partBox.querySelectorAll("input[name^=p_age]").forEach(function (el) { el.min = p.minAge; el.max = p.maxAge; });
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
    updateSubmit();
    return ok;
  }

  function updateTotal() {
    var n = parseInt(peopleSel.value, 10) || 0;
    totalEl.textContent = T.total + ": " + fmtYen(product().price * n) + " (" + fmtYen(product().price) + " × " + n + ")";
  }

  function allConsented() {
    return Array.prototype.every.call(consents, function (c) { return c.checked; });
  }
  function updateSubmit() { submitBtn.disabled = !allConsented(); }

  productSel.addEventListener("change", function () { fillPeople(); renderParticipants(); updateAgeHints(); updateTotal(); });
  peopleSel.addEventListener("change", renderParticipants);
  consents.forEach(function (c) { c.addEventListener("change", updateSubmit); });
  renderParticipants();
  updateSubmit();

  function collect() {
    var fd = new FormData(form);
    var n = parseInt(fd.get("people"), 10);
    var participants = [];
    for (var k = 1; k <= n; k++) {
      participants.push({
        name: fd.get("p_name" + k), age: Number(fd.get("p_age" + k)),
        height: Number(fd.get("p_height" + k)), weight: Number(fd.get("p_weight" + k)),
        foot: Number(fd.get("p_foot" + k)), glasses: fd.get("p_glasses" + k), mask: fd.get("p_mask" + k)
      });
    }
    return {
      lang: LANG, product: fd.get("product"), date: fd.get("date"), time: fd.get("time"), people: n,
      leadName: fd.get("lead_name"), email: fd.get("email"), phone: fd.get("phone"),
      messenger: fd.get("messenger") || "", note: fd.get("note") || "",
      participants: participants,
      consents: { health: !!fd.get("consent_health"), noRefund: !!fd.get("consent_norefund"), terms: !!fd.get("consent_terms") },
      website: fd.get("website") || "" // honeypot
    };
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    statusEl.textContent = ""; statusEl.className = "form-status";
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (dateInput.value < dateInput.min) { statusEl.textContent = T.dateError; statusEl.classList.add("error"); return; }
    if ((closed[dateInput.value] || []).indexOf(timeSel.value) >= 0 || !timeSel.value) { statusEl.textContent = T.closedSlot; statusEl.classList.add("error"); return; }
    if (!validateAges()) { statusEl.textContent = T.ageError(product().minAge, product().maxAge); statusEl.classList.add("error"); return; }
    if (!allConsented()) return;
    if (!CFG.APPS_SCRIPT_URL) { statusEl.textContent = T.notReady; statusEl.classList.add("error"); return; }

    submitBtn.disabled = true;
    statusEl.textContent = T.sending;
    fetch(CFG.APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(collect())
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.ok && res.checkoutUrl) { location.href = res.checkoutUrl; return; }
        throw new Error((res && res.error) || "unknown");
      })
      .catch(function (err) {
        if (err && err.message === "closed") {
          statusEl.textContent = T.closedSlot; statusEl.classList.add("error"); submitBtn.disabled = false; return;
        }
        statusEl.textContent = T.sendFail + (err && err.message && err.message !== "unknown" ? " (" + err.message + ")" : "");
        statusEl.classList.add("error");
        submitBtn.disabled = false;
      });
  });
})();
