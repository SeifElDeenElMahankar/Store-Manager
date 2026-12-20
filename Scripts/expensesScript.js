// ============================================
// expensesScript.js
// ============================================

window.addEventListener("pageshow", function() {
  loadAll();
  renderExpenses();
});

window.onDataReloaded = function() {
  renderExpenses();
};

function getExpenseCategoryLabel(category) {
  let raw = String(category === null || category === undefined ? "" : category).trim();
  let map = {
    "إيجار": "expenses_cat_rent",
    "كهربا ومياه": "expenses_cat_utilities",
    "أجور": "expenses_cat_wages",
    "مواصلات ونقل": "expenses_cat_transport",
    "مواد تعبئة": "expenses_cat_packaging",
    "صيانة": "expenses_cat_maintenance",
    "أخرى": "expenses_cat_other",
    "rent": "expenses_cat_rent",
    "utilities": "expenses_cat_utilities",
    "wages": "expenses_cat_wages",
    "transport": "expenses_cat_transport",
    "packaging": "expenses_cat_packaging",
    "maintenance": "expenses_cat_maintenance",
    "other": "expenses_cat_other"
  };
  let key = map[raw] || map[raw.toLowerCase()];
  if (key) return t(key);
  // TODO: تخزين التصنيفات كمفاتيح إنجليزية ثابتة (rent/utilities/...) مع خريطة توافق للقيم العربية القديمة — راجع REPORT.md
  return raw || "-";
}

function renderExpenses() {
  let tbody = document.getElementById("expensesBody");
  tbody.innerHTML = "";
  let currency = t("currency_" + getCurrencyCode());

  if (expenses.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-muted);">' + escapePrint(t("expenses_empty")) + '</td></tr>';
    document.getElementById("totalExpenses").textContent = formatNumber(0);
    return;
  }

  let sorted = expenses.slice().reverse();
  let total = 0;
  let html = "";

  for (let i = 0; i < sorted.length; i++) {
    let e = sorted[i];
    total += Number(e.amount) || 0;
    let dateStr = e.date ? formatDateShort(e.date) : "-";
    let paymentLabel = isCreditExpense(e) ? t("payment_label_credit") : t("payment_label_cash");

    html +=
      '<tr>' +
        '<td class="row-num">' + (i + 1) + '</td>' +
        '<td class="cell-text" style="font-weight: 600;">' + escapePrint(getExpenseCategoryLabel(e.category)) + '</td>' +
        '<td class="cell-text mono" style="color: var(--danger); font-weight: 600;">' + escapePrint(e.amount) + ' ' + escapePrint(currency) + '</td>' +
        '<td class="cell-text" style="text-align:center;">' + escapePrint(paymentLabel) + '</td>' +
        '<td class="cell-text mono" style="color: var(--text-muted); font-size: 12px;">' + escapePrint(dateStr) + '</td>' +
        '<td class="cell-text" style="color: var(--text-muted);">' + escapePrint(e.note || "-") + '</td>' +
        '<td><button class="delete-row-btn" onclick="deleteExpense(' + Number(e.id) + ')">✕</button></td>' +
      '</tr>';
  }

  tbody.innerHTML = html;
  document.getElementById("totalExpenses").textContent = formatNumber(total);
}

function addExpenseUI() {
  let category = String(document.getElementById("expenseCategory").value || "").trim();
  let amount = Number(document.getElementById("expenseAmount").value);
  let note = document.getElementById("expenseNote").value.trim();
  let paymentEl = document.getElementById("expensePayment");
  let payment = (paymentEl && paymentEl.value === "credit") ? "credit" : "cash";

  if (!Number.isFinite(amount) || amount <= 0) {
    showToast(t("expenses_amount_positive"), "error");
    return;
  }

  expenses.push({
    id: ++nextExpenseId,
    category: category,
    amount: amount,
    payment: payment,
    note: note,
    date: new Date().toISOString()
  });

  if (!saveAll()) {
    expenses.pop();
    if (nextExpenseId > 0) nextExpenseId--;
    renderExpenses();
    return;
  }

  addAudit("expense_add", t("audit_d_expense_add", {
    category: getExpenseCategoryLabel(category),
    amount: amount,
    currency: t("currency_" + getCurrencyCode())
  }));
  renderExpenses();

  document.getElementById("expenseAmount").value = "";
  document.getElementById("expenseNote").value = "";

  showToast(t("expenses_added_toast"), "success");
}

function deleteExpense(id) {
  if (document.querySelector(".confirm-overlay")) return;
  showConfirm(t("expenses_confirm_delete"), function() {
    let removed = null;
    let removedIdx = -1;
    for (let i = 0; i < expenses.length; i++) {
      if (Number(expenses[i].id) === Number(id)) {
        removed = expenses[i];
        removedIdx = i;
        expenses.splice(i, 1);
        break;
      }
    }
    if (!removed) {
      showToast(t("expenses_not_found"), "warning");
      return;
    }
    if (!saveAll()) {
      expenses.splice(removedIdx, 0, removed);
      loadAll();
      renderExpenses();
      return;
    }
    addAudit("expense_delete", t("audit_d_expense_delete", {
      category: getExpenseCategoryLabel(removed.category),
      amount: removed.amount,
      currency: t("currency_" + getCurrencyCode())
    }));
    renderExpenses();
    showToast(t("expenses_deleted_toast"), "success");
  });
}

function exportExpensesCSV() {
  let rows = [];
  for (let i = 0; i < expenses.length; i++) {
    let e = expenses[i];
    rows.push({
      id: e.id,
      category: getExpenseCategoryLabel(e.category),
      amount: e.amount,
      payment: isCreditExpense(e) ? t("payment_label_credit") : t("payment_label_cash"),
      date: formatDateShort(e.date),
      note: e.note || ""
    });
  }
  let headers = {
    id: "#",
    category: t("expenses_th_category"),
    amount: t("expenses_th_amount"),
    payment: t("expenses_th_payment"),
    date: t("expenses_th_date"),
    note: t("expenses_th_note")
  };
  toCSVDownload("expenses_" + getTodayStr() + ".csv", rows, headers);
}
