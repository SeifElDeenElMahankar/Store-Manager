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
    if (debts[i].paid) {
      totalPaid += Number(debts[i].amount) || 0;
    } else {
      totalUnpaid += Number(debts[i].amount) || 0;
      unpaidCount++;
    }
  }

  document.getElementById("totalUnpaid").textContent = formatNumber(totalUnpaid) + " " + currency;
  document.getElementById("totalPaid").textContent = formatNumber(totalPaid) + " " + currency;
  document.getElementById("unpaidCount").textContent = unpaidCount;

  if (debts.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-muted);">' + escapePrint(t("debts_empty")) + '</td></tr>';
    return;
  }

  let unpaidList = [];
  let paidList = [];
  for (let i = 0; i < debts.length; i++) {
    if (debts[i].paid) paidList.push(debts[i]);
    else unpaidList.push(debts[i]);
  }

  unpaidList.sort(function(a, b) { return new Date(b.date) - new Date(a.date); });
  paidList.sort(function(a, b) { return new Date(b.date) - new Date(a.date); });

  let all = unpaidList.concat(paidList);
  let html = "";

  for (let i = 0; i < all.length; i++) {
    let d = all[i];
    let customer = findCustomerForDebt(d);
    let phone = (customer && customer.phone) ? customer.phone : "";

    let statusBadge = d.paid
      ? '<span class="badge paid">' + escapePrint(t("debts_status_paid")) + '</span>'
      : '<span class="badge unpaid">' + escapePrint(t("debts_status_unpaid")) + '</span>';

    let action = "";
    if (d.paid) {
      action = '<span style="color:var(--text-muted); font-size:12px; font-family:var(--font-mono);">' + escapePrint(formatDate(d.paidDate)) + '</span>';
    } else {
      action = '<div class="actions-inline">' +
        '<button class="submitBtn btn-tiny" onclick="collectDebt(' + Number(d.id) + ')">' + escapePrint(t("debts_collect_btn")) + '</button>';
      if (phone) {
        let waLink = buildWhatsAppLink(phone, d.amount, storeName);
        if (waLink) {
          action += '<a class="btn-whatsapp" href="' + escapeAttr(waLink) + '" target="_blank" rel="noopener" title="' + escapeAttr(t("customers_whatsapp_title")) + '">' + escapePrint(t("btn_whatsapp")) + '</a>';
        }
      }
      action += '</div>';
    }

    html +=
      '<tr' + (d.paid ? ' style="opacity: 0.6;"' : '') + '>' +
        '<td class="row-num">' + (i + 1) + '</td>' +
        '<td class="cell-text" style="font-weight: 600;">' + escapePrint(d.customer || "-") + '</td>' +
        '<td class="cell-text mono">' + escapePrint(phone || "-") + '</td>' +
        '<td class="cell-text mono" style="color: var(--warning); font-weight: 600;">' + formatNumber(d.amount) + ' ' + escapePrint(currency) + '</td>' +
        '<td class="cell-text mono" style="color: var(--text-muted); font-size: 12px;">' + escapePrint(formatDate(d.date)) + '</td>' +
        '<td class="cell-text" style="text-align: center;">' + statusBadge + '</td>' +
        '<td class="cell-text" style="text-align: center;">' + action + '</td>' +
      '</tr>';
  }

  tbody.innerHTML = html;
}

function collectDebt(debtId) {
  showConfirm(t("debts_confirm_collect"), function() {
    let debt = null;
    for (let i = 0; i < debts.length; i++) {
      if (debts[i].id === debtId) { debt = debts[i]; break; }
    }
    if (markDebtPaid(debtId)) {
      if (!saveAll()) {
        loadAll();
        renderDebts();
        return;
      }
      if (debt) {
        addAudit("debt_collect", t("audit_d_debt_collect", {
          customer: debt.customer,
          amount: debt.amount,
          currency: t("currency_" + getCurrencyCode())
        }));
      }
      renderDebts();
      showToast(t("debts_collected_toast"), "success");
    }
  });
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
