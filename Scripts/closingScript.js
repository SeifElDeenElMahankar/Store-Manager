// ============================================
// closingScript.js - تقفيل اليوم + طباعة Z-Report
// ============================================

let currentSummary = null;
let closingInProgress = false;
let currentClosingDate = "";

window.addEventListener("pageshow", function() {
  loadAll();
  initClosingDate();
  renderTodaySummary();
  renderClosingsHistory();
});

window.onDataReloaded = function() {
  renderTodaySummary();
  renderClosingsHistory();
};

function parseNonNegativeInput(id) {
  let el = document.getElementById(id);
  if (!el) return null;
  let raw = String(el.value === null || el.value === undefined ? "" : el.value).trim();
  if (raw === "") return null;
  let n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

// اليوم اللي بنقفله (افتراضي: النهارده، وممكن أي يوم فات)
function getClosingDateStr() {
  let input = document.getElementById("closingDate");
  let value = input ? String(input.value || "").trim() : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return getTodayStr();
  return value;
}

function initClosingDate() {
  let input = document.getElementById("closingDate");
  if (!input) return;
  if (!input.value) input.value = getTodayStr();
  currentClosingDate = input.value;
  updateClosingDateField();
}

function closingPad2(n) {
  n = Number(n) || 0;
  return n < 10 ? "0" + n : String(n);
}

// تاريخ بالشكل العربي: الأحد 20 ديسمبر 2026
function formatClosingDateLabel(dateStr) {
  let parts = String(dateStr || "").split("-");
  if (parts.length !== 3) return dateStr || "-";
  let d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(d.getTime())) return dateStr;
  try {
    return new Intl.DateTimeFormat(getLocale(), { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
  } catch (e) {
    return dateStr;
  }
}

function updateClosingDateField() {
  let textEl = document.getElementById("closingDateText");
  if (textEl) textEl.textContent = formatClosingDateLabel(getClosingDateStr());
}

// ===== منتقي التاريخ (تقويم صغير بنفس ستايل التطبيق) =====
let closingCal = { year: 0, month: 0, selected: "" };

function closeClosingCalendar() {
  let overlay = document.getElementById("closingCalendarOverlay");
  if (overlay) overlay.remove();
}

function openClosingCalendar() {
  closeClosingCalendar();

  let selected = getClosingDateStr();
  let parts = selected.split("-");
  closingCal.selected = selected;
  closingCal.year = Number(parts[0]);
  closingCal.month = Number(parts[1]) - 1;

  let overlay = document.createElement("div");
  overlay.className = "confirm-overlay";
  overlay.id = "closingCalendarOverlay";
  overlay.innerHTML =
    '<div class="confirm-box" style="max-width: 340px;">' +
      '<div class="cal-head">' +
        '<button type="button" class="cal-nav" id="calPrev">›</button>' +
        '<strong id="calTitle"></strong>' +
        '<button type="button" class="cal-nav" id="calNext">‹</button>' +
      '</div>' +
      '<div class="cal-grid" id="calGrid"></div>' +
      '<p class="redAlert" id="calHint" style="margin: 8px 0 0; min-height: 16px;"></p>' +
      '<div class="confirm-buttons">' +
        '<button type="button" class="btn-cancel" id="calToday"></button>' +
        '<button type="button" class="btn-confirm" id="calOk"></button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(overlay);

  document.getElementById("calToday").textContent = t("closing_calendar_today");
  document.getElementById("calOk").textContent = t("btn_confirm");

  document.getElementById("calPrev").addEventListener("click", function() { shiftClosingMonth(-1); });
  document.getElementById("calNext").addEventListener("click", function() { shiftClosingMonth(1); });
  document.getElementById("calToday").addEventListener("click", function() {
    closingCal.selected = getTodayStr();
    setClosingCalendarView(getTodayStr());
    renderClosingCalendar();
  });
  document.getElementById("calOk").addEventListener("click", function() {
    applyClosingDate(closingCal.selected);
    closeClosingCalendar();
  });
  overlay.addEventListener("click", function(e) {
    if (e.target === overlay) closeClosingCalendar();
  });

  renderClosingCalendar();
}

function setClosingCalendarView(dateStr) {
  let parts = String(dateStr || "").split("-");
  if (parts.length !== 3) return;
  closingCal.year = Number(parts[0]);
  closingCal.month = Number(parts[1]) - 1;
}

function shiftClosingMonth(delta) {
  closingCal.month += delta;
  if (closingCal.month < 0) { closingCal.month = 11; closingCal.year -= 1; }
  if (closingCal.month > 11) { closingCal.month = 0; closingCal.year += 1; }
  renderClosingCalendar();
}

function renderClosingCalendar() {
  let grid = document.getElementById("calGrid");
  let title = document.getElementById("calTitle");
  let hint = document.getElementById("calHint");
  if (!grid || !title) return;
  if (hint) hint.textContent = "";

  let year = closingCal.year;
  let month = closingCal.month;
  let first = new Date(year, month, 1);
  let today = getTodayStr();

  try {
    title.textContent = new Intl.DateTimeFormat(getLocale(), { month: "long", year: "numeric" }).format(first);
  } catch (e) {
    title.textContent = month + 1 + "/" + year;
  }

  // أسماء الأيام من السبت للجمعة (زي الأسبوع المصري)
  let dows = [];
  try {
    let fmt = new Intl.DateTimeFormat(getLocale(), { weekday: "short" });
    for (let i = 0; i < 7; i++) {
      // 2024-01-06 كان سبت
      dows.push(fmt.format(new Date(2024, 0, 6 + i)));
    }
  } catch (e) {
    dows = ["سبت", "حد", "اثن", "ثلا", "أرب", "خمي", "جمع"];
  }

  let html = "";
  for (let i = 0; i < 7; i++) {
    html += '<div class="cal-dow">' + escapePrint(dows[i]) + '</div>';
  }

  let startOffset = (first.getDay() + 1) % 7; // السبت = 0
  for (let i = 0; i < startOffset; i++) {
    html += '<div class="cal-empty"></div>';
  }

  let daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    let dateStr = year + "-" + closingPad2(month + 1) + "-" + closingPad2(d);
    let isFuture = dateStr > today;
    let isClosed = !!findClosingByDate(dateStr);
    let cls = "cal-day";
    if (dateStr === today) cls += " is-today";
    if (dateStr === closingCal.selected) cls += " is-selected";
    let disabled = isFuture || isClosed;
    html += '<button type="button" class="' + cls + '"' +
      (disabled ? " disabled" : "") +
      ' data-date="' + dateStr + '"' +
      ' title="' + escapePrint(isClosed ? t("closing_calendar_closed") : (isFuture ? t("closing_future_day") : "")) + '">' +
      escapePrint(formatNumber(d, { maximumFractionDigits: 0 })) + '</button>';
  }

  grid.innerHTML = html;

  let buttons = grid.querySelectorAll("button.cal-day");
  for (let i = 0; i < buttons.length; i++) {
    buttons[i].addEventListener("click", function() {
      let dateStr = this.getAttribute("data-date");
      if (dateStr > today) {
        if (hint) hint.textContent = t("closing_future_day");
        return;
      }
      if (findClosingByDate(dateStr)) {
        if (hint) hint.textContent = t("closing_already_closed");
        return;
      }
      closingCal.selected = dateStr;
      renderClosingCalendar();
    });
  }
}

function applyClosingDate(dateStr) {
  let input = document.getElementById("closingDate");
  if (!input) return;
  input.value = dateStr || getTodayStr();
  updateClosingDateField();
  renderTodaySummary();
}

function findClosingByDate(dateStr) {
  for (let i = closings.length - 1; i >= 0; i--) {
    if (closings[i] && closings[i].date === dateStr) return closings[i];
  }
  return null;
}

function renderTodaySummary() {
  let dateStr = getClosingDateStr();
  currentClosingDate = dateStr;
  updateClosingDateField();
  currentSummary = getDaySummary(dateStr);
  let currency = t("currency_" + getCurrencyCode());

  document.getElementById("todayDate").textContent = dateStr;
  document.getElementById("sumCash").textContent = formatNumber(currentSummary.salesCash) + " " + currency;
  document.getElementById("sumCredit").textContent = formatNumber(currentSummary.salesCredit) + " " + currency;
  document.getElementById("sumCollections").textContent = formatNumber(currentSummary.collections) + " " + currency;
  document.getElementById("sumReturnsCash").textContent = formatNumber(currentSummary.returnsCash) + " " + currency;
  document.getElementById("sumExpenses").textContent = formatNumber(currentSummary.expenses) + " " + currency;

  let purchasesEl = document.getElementById("sumPurchases");
  if (purchasesEl) purchasesEl.textContent = formatNumber(currentSummary.purchases) + " " + currency;

  fillOpeningCash(dateStr);
  recalcExpected();
}

// بيعبي كاش البداية من آخر تقفيل، ولو المستخدم كتب رقم بنفسه مابنلمسوش
let openingAutoValue = null;
function fillOpeningCash(dateStr) {
  let input = document.getElementById("openingCash");
  if (!input) return;
  let suggested = String(getOpeningCashForDate(dateStr));
  if (input.value === "" || (openingAutoValue !== null && String(input.value) === openingAutoValue)) {
    input.value = suggested;
    openingAutoValue = suggested;
  }
}

function recalcExpected() {
  if (!currentSummary) return;
  let currency = t("currency_" + getCurrencyCode());

  let openingInput = parseNonNegativeInput("openingCash");
  let opening = openingInput === null ? 0 : openingInput;
  let actual = parseNonNegativeInput("actualCash");

  let expected = getExpectedCash(currentClosingDate || getClosingDateStr(), opening);

  // تفصيل المعادلة على الشاشة عشان صاحب المحل يشوف الرقم جاي منين
  let calcOpening = document.getElementById("calcOpening");
  if (calcOpening) {
    calcOpening.textContent = formatNumber(opening);
    document.getElementById("calcSales").textContent = "+ " + formatNumber(currentSummary.salesCash);
    document.getElementById("calcCollections").textContent = "+ " + formatNumber(currentSummary.collections);
    document.getElementById("calcReturns").textContent = "- " + formatNumber(currentSummary.returnsCash);
    document.getElementById("calcExpenses").textContent = "- " + formatNumber(currentSummary.expenses);
    document.getElementById("calcPurchases").textContent = "- " + formatNumber(currentSummary.purchases);
  }

  document.getElementById("expectedCash").textContent = formatNumber(expected) + " " + currency;

  let diffEl = document.getElementById("cashDiff");
  if (actual === null) {
    // لسه مادخلش الكاش الفعلي: مانكتبش صفر مضلل
    diffEl.textContent = "-";
    diffEl.style.color = "var(--text-muted)";
    return;
  }

  let diff = round2(actual - expected);
  diffEl.textContent = formatNumber(diff) + " " + currency;
  if (diff === 0) diffEl.style.color = "var(--success)";
  else if (diff > 0) diffEl.style.color = "var(--primary)";
  else diffEl.style.color = "var(--danger)";
}

function saveClosing() {
  if (closingInProgress) return;

  let dateStr = getClosingDateStr();
  if (dateStr > getTodayStr()) {
    showToast(t("closing_future_day"), "error");
    return;
  }
  if (findClosingByDate(dateStr)) {
    showToast(t("closing_already_closed"), "error");
    return;
  }
  if (!currentSummary || currentClosingDate !== dateStr) {
    currentClosingDate = dateStr;
    currentSummary = getDaySummary(dateStr);
  }

  let openingEl = document.getElementById("openingCash");
  let actualEl = document.getElementById("actualCash");
  let opening = parseNonNegativeInput("openingCash");
  let actual = parseNonNegativeInput("actualCash");
  if (opening === null || actual === null) {
    showToast(t("closing_invalid_numbers"), "error");
    return;
  }

  let expected = getExpectedCash(dateStr, opening);
  let diff = actual - expected;

  closingInProgress = true;
  try {
    let record = {
      id: ++nextClosingId,
      date: dateStr,
      opening: opening,
      expected: expected,
      actual: actual,
      diff: diff,
      salesCash: currentSummary.salesCash,
      salesCredit: currentSummary.salesCredit,
      discounts: currentSummary.discounts,
      collections: currentSummary.collections,
      returnsCash: currentSummary.returnsCash,
      returnsCredit: currentSummary.returnsCredit,
      expenses: currentSummary.expenses,
      expensesCredit: currentSummary.expensesCredit,
      purchases: currentSummary.purchases
    };
    closings.push(record);

    if (!saveAll()) {
      closings.pop();
      if (nextClosingId > 0) nextClosingId--;
      return;
    }

    addAudit("closing_save", t("audit_d_closing_save", {
      date: dateStr,
      expected: expected,
      actual: actual
    }));
    renderClosingsHistory();

    openingEl.value = "";
    actualEl.value = "";
    openingAutoValue = null;
    fillOpeningCash(dateStr);
    recalcExpected();

    showToast(t("closing_saved_toast"), "success");
  } finally {
    closingInProgress = false;
  }
}

function renderClosingsHistory() {
  let tbody = document.getElementById("closingsBody");
  if (!tbody) return;
  tbody.innerHTML = "";
  let currency = t("currency_" + getCurrencyCode());

  if (closings.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:24px; color: var(--text-muted);">' + t("closing_empty") + '</td></tr>';
    return;
  }

  let sorted = closings.slice().reverse();
  let html = "";

  for (let i = 0; i < sorted.length; i++) {
    let c = sorted[i];
    let diffColor = c.diff === 0 ? "var(--success)" : (c.diff > 0 ? "var(--primary)" : "var(--danger)");

    html +=
      '<tr>' +
        '<td class="row-num">' + (i + 1) + '</td>' +
        '<td class="cell-text mono" style="text-align:center;">' + escapePrint(c.date) + '</td>' +
        '<td class="cell-text mono" style="text-align:center;">' + formatNumber(c.opening) + '</td>' +
        '<td class="cell-text mono" style="text-align:center;">' + formatNumber(c.expected) + '</td>' +
        '<td class="cell-text mono" style="text-align:center;">' + formatNumber(c.actual) + '</td>' +
        '<td class="cell-text mono" style="text-align:center; color:' + diffColor + '; font-weight:600;">' + formatNumber(c.diff) + ' ' + escapePrint(currency) + '</td>' +
      '</tr>';
  }

  tbody.innerHTML = html;
}

function buildClosingHtml() {
  if (!currentSummary) return null;

  let dateStr = currentClosingDate || getClosingDateStr();
  let opening = parseNonNegativeInput("openingCash");
  let actual = parseNonNegativeInput("actualCash");
  if (opening === null || actual === null) return;

  let expected = getExpectedCash(dateStr, opening);
  let diff = actual - expected;
  let diffClass = diff === 0 ? "th-ok" : (diff > 0 ? "th-warn" : "th-bad");

  let storeName = localStorage.getItem("storeName") || t("app_name");
  let currency = t("currency_" + getCurrencyCode());
  let discounts = Number(currentSummary.discounts) || 0;
  let creditExpenses = Number(currentSummary.expensesCredit) || 0;

  return (
    '<div class="thermal-doc">' +
      '<div class="th-shop">' + escapePrint(storeName) + '</div>' +
      '<div class="th-doc-type">' + escapePrint(t("z_report_title")) + '</div>' +
      '<div class="th-invoice">' + escapePrint(dateStr) + '</div>' +
      '<div class="th-sep"></div>' +
      '<div class="th-section-title">' + escapePrint(t("z_section_sales")) + '</div>' +
      '<div class="th-row"><span>' + escapePrint(t("z_cash_sales")) + '</span><span>' + currentSummary.salesCash.toFixed(2) + '</span></div>' +
      '<div class="th-row"><span>' + escapePrint(t("z_credit_sales")) + '</span><span>' + currentSummary.salesCredit.toFixed(2) + '</span></div>' +
      '<div class="th-row"><span>' + escapePrint(t("z_discounts_today")) + '</span><span>' + discounts.toFixed(2) + '</span></div>' +
      '<div class="th-sep"></div>' +
      '<div class="th-section-title">' + escapePrint(t("z_section_collections")) + '</div>' +
      '<div class="th-row"><span>' + escapePrint(t("z_collections")) + '</span><span>+ ' + currentSummary.collections.toFixed(2) + '</span></div>' +
      '<div class="th-row"><span>' + escapePrint(t("z_returns_cash")) + '</span><span>- ' + currentSummary.returnsCash.toFixed(2) + '</span></div>' +
      '<div class="th-row"><span>' + escapePrint(t("z_returns_credit")) + '</span><span>' + currentSummary.returnsCredit.toFixed(2) + '</span></div>' +
      '<div class="th-sep"></div>' +
      '<div class="th-section-title">' + escapePrint(t("z_section_outflows")) + '</div>' +
      '<div class="th-row"><span>' + escapePrint(t("z_purchases")) + '</span><span>- ' + currentSummary.purchases.toFixed(2) + '</span></div>' +
      '<div class="th-row"><span>' + escapePrint(t("z_expenses_cash")) + '</span><span>- ' + currentSummary.expenses.toFixed(2) + '</span></div>' +
      '<div class="th-row"><span>' + escapePrint(t("z_expenses_credit")) + '</span><span>' + creditExpenses.toFixed(2) + '</span></div>' +
      '<div class="th-sep"></div>' +
      '<div class="th-row"><span>' + escapePrint(t("z_opening_cash")) + '</span><span>' + opening.toFixed(2) + '</span></div>' +
      '<div class="th-total-row"><span>' + escapePrint(t("z_expected")) + '</span><span>' + expected.toFixed(2) + ' ' + escapePrint(currency) + '</span></div>' +
      '<div class="th-row"><span>' + escapePrint(t("z_actual")) + '</span><span>' + actual.toFixed(2) + ' ' + escapePrint(currency) + '</span></div>' +
      '<div class="th-total-row ' + diffClass + '"><span>' + escapePrint(t("z_diff")) + '</span><span>' + diff.toFixed(2) + ' ' + escapePrint(currency) + '</span></div>' +
      '<div class="th-sep"></div>' +
      '<div class="th-thanks">' + escapePrint(t("z_end")) + '</div>' +
    '</div>'
  );
}

function printClosingReport() {
  if (!currentSummary) { showToast(t("closing_no_data"), "error"); return; }
  let html = buildClosingHtml();
  if (!html) return;
  printHtml("", html, "receipt");
}

function downloadClosingPDF() {
  if (!currentSummary) { showToast(t("closing_no_data"), "error"); return; }
  let html = buildClosingHtml();
  if (!html) return;
  generateThermalPDF(html, "Z-" + (currentClosingDate || getTodayStr()) + ".pdf");
}
