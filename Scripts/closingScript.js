// ============================================
// closingScript.js - تقفيل اليوم + طباعة Z-Report
// ============================================

let currentSummary = null;
let closingInProgress = false;

window.addEventListener("pageshow", function() {
  loadAll();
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

function renderTodaySummary() {
  let today = getTodayStr();
  currentSummary = getDaySummary(today);
  let currency = t("currency_" + getCurrencyCode());

  document.getElementById("todayDate").textContent = today;
  document.getElementById("sumCash").textContent = formatNumber(currentSummary.salesCash) + " " + currency;
  document.getElementById("sumCredit").textContent = formatNumber(currentSummary.salesCredit) + " " + currency;
  document.getElementById("sumCollections").textContent = formatNumber(currentSummary.collections) + " " + currency;
  document.getElementById("sumReturnsCash").textContent = formatNumber(currentSummary.returnsCash) + " " + currency;
  document.getElementById("sumExpenses").textContent = formatNumber(currentSummary.expenses) + " " + currency;

  recalcExpected();
}

function recalcExpected() {
  if (!currentSummary) return;
  let currency = t("currency_" + getCurrencyCode());

  let opening = parseNonNegativeInput("openingCash");
  let actual = parseNonNegativeInput("actualCash");
  if (opening === null || actual === null) return;

  let expected = opening
    + currentSummary.salesCash
    + currentSummary.collections
    - currentSummary.returnsCash
    - currentSummary.expenses;

  let diff = actual - expected;

  document.getElementById("expectedCash").textContent = formatNumber(expected) + " " + currency;

  let diffEl = document.getElementById("cashDiff");
  diffEl.textContent = formatNumber(diff) + " " + currency;
  if (diff === 0) diffEl.style.color = "var(--success)";
  else if (diff > 0) diffEl.style.color = "var(--primary)";
  else diffEl.style.color = "var(--danger)";
}

function saveClosing() {
  if (closingInProgress) return;
  if (!currentSummary) renderTodaySummary();

  let openingEl = document.getElementById("openingCash");
  let actualEl = document.getElementById("actualCash");
  let opening = parseNonNegativeInput("openingCash");
  let actual = parseNonNegativeInput("actualCash");
  if (opening === null || actual === null) {
    showToast(t("closing_invalid_numbers"), "error");
    return;
  }

  let expected = opening
    + currentSummary.salesCash
    + currentSummary.collections
    - currentSummary.returnsCash
    - currentSummary.expenses;

  let diff = actual - expected;
  let today = getTodayStr();
  let existing = null;
  for (let i = closings.length - 1; i >= 0; i--) {
    if (closings[i] && closings[i].date === today) { existing = closings[i]; break; }
  }

  closingInProgress = true;
  let commit = function() {
    try {
      let fields = {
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
        expenses: currentSummary.expenses
      };

      let previewSnapshot = null;
      let added = false;
      if (existing) {
        previewSnapshot = {};
        for (let k in fields) {
          if (Object.prototype.hasOwnProperty.call(fields, k)) previewSnapshot[k] = existing[k];
        }
        for (let k in fields) {
          if (Object.prototype.hasOwnProperty.call(fields, k)) existing[k] = fields[k];
        }
      } else {
        let record = { id: ++nextClosingId, date: today };
        for (let k in fields) {
          if (Object.prototype.hasOwnProperty.call(fields, k)) record[k] = fields[k];
        }
        closings.push(record);
        added = true;
      }

      if (!saveAll()) {
        if (added) {
          closings.pop();
          if (nextClosingId > 0) nextClosingId--;
        } else if (existing && previewSnapshot) {
          for (let k in previewSnapshot) {
            if (Object.prototype.hasOwnProperty.call(previewSnapshot, k)) existing[k] = previewSnapshot[k];
          }
        }
        return;
      }

      addAudit("closing_save", t("audit_d_closing_save", {
        date: today,
        expected: expected,
        actual: actual
      }));
      renderClosingsHistory();

      openingEl.value = "";
      actualEl.value = "";
      recalcExpected();

      showToast(t("closing_saved_toast"), "success");
    } finally {
      closingInProgress = false;
    }
  };

  if (existing) {
    showConfirm(t("closing_duplicate_confirm"), commit, function() { closingInProgress = false; });
  } else {
    commit();
  }
}

function renderClosingsHistory() {
  let tbody = document.getElementById("closingsBody");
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

  let opening = parseNonNegativeInput("openingCash");
  let actual = parseNonNegativeInput("actualCash");
  if (opening === null || actual === null) return;

  let expected = opening
    + currentSummary.salesCash
    + currentSummary.collections
    - currentSummary.returnsCash
    - currentSummary.expenses;

  let diff = actual - expected;
  let diffClass = diff === 0 ? "th-ok" : (diff > 0 ? "th-warn" : "th-bad");

  let storeName = localStorage.getItem("storeName") || t("app_name");
  let currency = t("currency_" + getCurrencyCode());
  let discounts = Number(currentSummary.discounts) || 0;

  return (
    '<div class="thermal-doc">' +
      '<div class="th-shop">' + escapePrint(storeName) + '</div>' +
      '<div class="th-doc-type">' + escapePrint(t("z_report_title")) + '</div>' +
      '<div class="th-invoice">' + escapePrint(getTodayStr()) + '</div>' +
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
      '<div class="th-section-title">' + escapePrint(t("z_section_expenses")) + '</div>' +
      '<div class="th-row"><span>' + escapePrint(t("z_expenses_today")) + '</span><span>- ' + currentSummary.expenses.toFixed(2) + '</span></div>' +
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
  generateThermalPDF(html, "Z-" + getTodayStr() + ".pdf");
}
