// ============================================
// debtsScript.js
// ============================================

window.addEventListener("pageshow", function() {
  loadAll();
  renderDebts();
});

window.onDataReloaded = function() {
  renderDebts();
};

function showManualDebtForm() {
  let form = document.getElementById("manualDebtForm");
  if (form.style.display === "none") {
    form.style.display = "block";
    document.getElementById("manualCustomer").focus();
  } else {
    form.style.display = "none";
  }
}

function formatDate(iso) {
  return formatDateShort(iso);
}

function renderDebts() {
  let tbody = document.getElementById("debtsBody");
  tbody.innerHTML = "";
  let currency = t("currency_" + getCurrencyCode());
  let storeName = localStorage.getItem("storeName") || t("app_name");

  // Stats
  let totalUnpaid = 0;
  let totalPaid = 0;
  let unpaidCount = 0;

  for (let i = 0; i < debts.length; i++) {
    let d = debts[i];
    if (!d) continue;
    let remaining = getDebtRemaining(d);
    let paidAmount = getDebtPaidAmount(d);
    if (paidAmount > 0) totalPaid += paidAmount;
    if (remaining > 0) {
      totalUnpaid += remaining;
      unpaidCount++;
    }
  }

  document.getElementById("totalUnpaid").textContent = formatNumber(round2(totalUnpaid)) + " " + currency;
  document.getElementById("totalPaid").textContent = formatNumber(round2(totalPaid)) + " " + currency;
  document.getElementById("unpaidCount").textContent = unpaidCount;

  if (debts.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-muted);">' + escapePrint(t("debts_empty")) + '</td></tr>';
    return;
  }

  let unpaidList = [];
  let paidList = [];
  for (let i = 0; i < debts.length; i++) {
    if (getDebtRemaining(debts[i]) > 0) unpaidList.push(debts[i]);
    else paidList.push(debts[i]);
  }

  unpaidList.sort(function(a, b) { return new Date(b.date) - new Date(a.date); });
  paidList.sort(function(a, b) { return new Date(b.date) - new Date(a.date); });

  let all = unpaidList.concat(paidList);
  let html = "";

  for (let i = 0; i < all.length; i++) {
    let d = all[i];
    let customer = findCustomerForDebt(d);
    let phone = (customer && customer.phone) ? customer.phone : "";
    let remaining = getDebtRemaining(d);
    let paidAmount = getDebtPaidAmount(d);

    let statusBadge;
    if (remaining <= 0) {
      statusBadge = '<span class="badge paid">' + escapePrint(t("debts_status_paid")) + '</span>';
    } else if (paidAmount > 0) {
      statusBadge = '<span class="badge unpaid">' + escapePrint(t("debts_status_partial")) + '</span>';
    } else {
      statusBadge = '<span class="badge unpaid">' + escapePrint(t("debts_status_unpaid")) + '</span>';
    }

    let action = "";
    if (remaining <= 0) {
      action = '<span style="color:var(--text-muted); font-size:12px; font-family:var(--font-mono);">' + escapePrint(formatDate(d.paidDate)) + '</span>';
    } else {
      action = '<div class="actions-inline">' +
        '<button class="submitBtn btn-tiny" onclick="collectDebt(' + Number(d.id) + ')">' + escapePrint(t("debts_collect_btn")) + '</button>';
      if (phone) {
        let waLink = buildWhatsAppLink(phone, remaining, storeName);
        if (waLink) {
          action += '<a class="btn-whatsapp" href="' + escapeAttr(waLink) + '" target="_blank" rel="noopener" title="' + escapeAttr(t("customers_whatsapp_title")) + '">' + escapePrint(t("btn_whatsapp")) + '</a>';
        }
      }
      action += '</div>';
    }

    html +=
      '<tr' + (remaining <= 0 ? ' style="opacity: 0.6;"' : '') + '>' +
        '<td class="row-num">' + (i + 1) + '</td>' +
        '<td class="cell-text" style="font-weight: 600;">' + escapePrint(d.customer || "-") + '</td>' +
        '<td class="cell-text mono">' + escapePrint(phone || "-") + '</td>' +
        '<td class="cell-text mono" style="color: var(--warning); font-weight: 600;">' + formatNumber(d.amount) + ' ' + escapePrint(currency) + '</td>' +
        '<td class="cell-text mono" style="color: var(--danger); font-weight: 600;">' + formatNumber(remaining) + ' ' + escapePrint(currency) + '</td>' +
        '<td class="cell-text mono" style="color: var(--text-muted); font-size: 12px;">' + escapePrint(formatDate(d.date)) + '</td>' +
        '<td class="cell-text" style="text-align: center;">' + statusBadge + '</td>' +
        '<td class="cell-text" style="text-align: center;">' + action + '</td>' +
      '</tr>';
  }

  tbody.innerHTML = html;
}

// تحصيل دين — ممكن يكون كامل أو جزء منه
function collectDebt(debtId) {
  let debt = null;
  for (let i = 0; i < debts.length; i++) {
    if (debts[i].id === debtId) { debt = debts[i]; break; }
  }
  if (!debt) return;
  if (document.getElementById("collectDebtOverlay")) return;

  let remaining = getDebtRemaining(debt);
  if (remaining <= 0) {
    showToast(t("debts_collected_toast"), "info");
    return;
  }
  let currency = t("currency_" + getCurrencyCode());

  let overlay = document.createElement("div");
  overlay.className = "confirm-overlay";
  overlay.id = "collectDebtOverlay";
  overlay.innerHTML =
    '<div class="confirm-box">' +
      '<p></p>' +
      '<input type="number" id="collectDebtAmount" class="nameArea" min="0" step="0.01" inputmode="decimal">' +
      '<p class="redAlert" id="collectDebtError"></p>' +
      '<div class="confirm-buttons">' +
        '<button class="btn-cancel"></button>' +
        '<button class="btn-confirm"></button>' +
      '</div>' +
    '</div>';
  overlay.querySelector("p").textContent = t("debts_collect_prompt", {
    customer: debt.customer || "-",
    remaining: formatNumber(remaining),
    currency: currency
  });
  overlay.querySelector(".btn-cancel").textContent = t("btn_cancel");
  overlay.querySelector(".btn-confirm").textContent = t("debts_collect_btn");
  document.body.appendChild(overlay);

  let input = document.getElementById("collectDebtAmount");
  let errEl = document.getElementById("collectDebtError");
  input.value = String(remaining);

  function close() {
    overlay.remove();
  }

  function submit() {
    let value = Number(String(input.value || "").trim());
    if (!Number.isFinite(value) || value <= 0) {
      errEl.textContent = t("debts_amount_invalid");
      input.focus();
      return;
    }
    if (value > remaining) {
      errEl.textContent = t("debts_amount_invalid");
      input.focus();
      return;
    }
    let amount = round2(value);
    if (!addDebtPayment(debt, amount)) {
      errEl.textContent = t("debts_amount_invalid");
      input.focus();
      return;
    }
    if (!saveAll()) {
      loadAll();
      close();
      renderDebts();
      return;
    }
    let left = getDebtRemaining(debt);
    addAudit("debt_collect", t("audit_d_debt_collect", {
      customer: debt.customer,
      amount: amount,
      currency: currency
    }));
    close();
    renderDebts();
    if (left > 0) {
      showToast(t("debts_collected_partial_toast", {
        amount: formatNumber(amount),
        currency: currency,
        remaining: formatNumber(left)
      }), "success");
    } else {
      showToast(t("debts_collected_toast"), "success");
    }
  }

  overlay.querySelector(".btn-confirm").addEventListener("click", submit);
  overlay.querySelector(".btn-cancel").addEventListener("click", close);
  overlay._cancel = close;
  input.addEventListener("keydown", function(e) {
    if (e.key === "Enter") { e.preventDefault(); submit(); }
  });
  setTimeout(function() { input.focus(); input.select(); }, 50);
}

function addManualDebt() {
  let customerName = document.getElementById("manualCustomer").value.trim();
  let amount = Number(document.getElementById("manualAmount").value);

  if (!customerName) {
    showToast(t("debts_customer_required"), "error");
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    showToast(t("debts_amount_positive"), "error");
    return;
  }

  let existingCustomer = findCustomerByName(customerName);
  debts.push({
    id: ++nextDebtId,
    invoiceId: null,
    customerId: existingCustomer ? existingCustomer.id : null,
    customer: customerName,
    amount: amount,
    payments: [],
    date: new Date().toISOString(),
    paid: false,
    paidDate: null
  });

  if (!saveAll()) {
    debts.pop();
    if (nextDebtId > 0) nextDebtId--;
    return;
  }
  addAudit("debt_add", t("audit_d_debt_add", {
    customer: customerName,
    amount: amount,
    currency: t("currency_" + getCurrencyCode())
  }));
  renderDebts();

  document.getElementById("manualCustomer").value = "";
  document.getElementById("manualAmount").value = "";
  document.getElementById("manualDebtForm").style.display = "none";

  showToast(t("debts_added_toast"), "success");
}
