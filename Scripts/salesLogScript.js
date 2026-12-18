// ============================================
// salesLogScript.js - سجل المبيعات + الفلاتر + CSV + طباعة A4
// ============================================

window.addEventListener("pageshow", function() {
  loadAll();
  fillSalesCustomerFilter();
  renderSalesLog();
});

window.onDataReloaded = function() {
  fillSalesCustomerFilter();
  renderSalesLog();
};

function fillSalesCustomerFilter() {
  let select = document.getElementById("filterCustomer");
  if (!select) return;
  let current = select.value;
  select.innerHTML = "";

  let allOpt = document.createElement("option");
  allOpt.value = "";
  allOpt.textContent = t("saleslog_customer_all");
  select.appendChild(allOpt);

  let seenNames = {};
  for (let i = 0; i < customers.length; i++) {
    let c = customers[i];
    let opt = document.createElement("option");
    opt.value = "id:" + c.id;
    opt.textContent = c.name;
    select.appendChild(opt);
    seenNames[String(c.name || "").trim().toLowerCase()] = true;
  }

  for (let i = 0; i < products.length; i++) {
    let s = products[i];
    if (!s.customer) continue;
    let key = String(s.customer).trim().toLowerCase();
    if (seenNames[key]) continue;
    seenNames[key] = true;
    let opt = document.createElement("option");
    opt.value = "name:" + s.customer;
    opt.textContent = s.customer;
    select.appendChild(opt);
  }

  select.value = current;
  if (select.value !== current) select.value = "";
}

function getSalePaymentText(sale) {
  if (sale.payment === "credit") {
    return t("payment_label_credit") + (sale.customer ? " - " + sale.customer : "");
  }
  return t("payment_label_cash");
}

function getSaleTypeText(sale) {
  return sale.type === "wholesale" ? t("sale_type_label_wholesale") : t("sale_type_label_retail");
}

function getFilteredSales() {
  let from = document.getElementById("filterFrom").value;
  let to = document.getElementById("filterTo").value;
  let type = document.getElementById("filterType").value;
  let payment = document.getElementById("filterPayment").value;
  let customerFilter = document.getElementById("filterCustomer").value;
  let search = (document.getElementById("filterSearch").value || "").trim().toLowerCase();

  let selectedCustomer = null;
  let selectedLegacyName = "";
  if (customerFilter.indexOf("id:") === 0) {
    selectedCustomer = findCustomerById(customerFilter.slice(3));
  } else if (customerFilter.indexOf("name:") === 0) {
    selectedLegacyName = customerFilter.slice(5);
  }

  let result = [];
  for (let i = products.length - 1; i >= 0; i--) {
    let sale = products[i];
    let dateStr = getLocalDateStr(sale.date);
    if (from && dateStr < from) continue;
    if (to && dateStr > to) continue;
    if (type && sale.type !== type) continue;
    if (payment && sale.payment !== payment) continue;

    if (selectedCustomer) {
      let match = false;
      if (sale.customerId !== null && sale.customerId !== undefined) {
        match = Number(sale.customerId) === Number(selectedCustomer.id);
      } else {
        match = String(sale.customer || "").trim().toLowerCase() === String(selectedCustomer.name || "").trim().toLowerCase();
      }
      if (!match) continue;
    } else if (selectedLegacyName) {
      if (sale.customer !== selectedLegacyName) continue;
    }

    if (search) {
      let productName = String(sale.name || "").toLowerCase();
      let customerName = String(sale.customer || "").toLowerCase();
      if (productName.indexOf(search) === -1 && customerName.indexOf(search) === -1) continue;
    }

    result.push(sale);
  }
  return result;
}

function getSalesTotals(list) {
  let count = list.length;
  let total = 0;
  let discounts = 0;
  for (let i = 0; i < list.length; i++) {
    total += Number(list[i].total) || 0;
    discounts += getSaleDiscount(list[i]);
  }
  return { count: count, total: total, discounts: discounts };
}

function renderSalesLog() {
  let tbody = document.getElementById("salesBody");
  if (!tbody) return;

  let list = getFilteredSales();
  let totals = getSalesTotals(list);
  let currency = t("currency_" + getCurrencyCode());

  document.getElementById("summaryCount").textContent = totals.count;
  document.getElementById("summaryTotal").textContent = formatNumber(totals.total) + " " + currency;
  document.getElementById("summaryDiscounts").textContent = formatNumber(totals.discounts) + " " + currency;

  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="12" style="text-align:center; padding:24px; color:var(--text-muted);">' + escapePrint(t("saleslog_empty")) + '</td></tr>';
    return;
  }

  let html = "";
  for (let i = 0; i < list.length; i++) {
    let sale = list[i];
    let subtotal = getSaleSubtotal(sale);
    let discount = getSaleDiscount(sale);
    let price = (sale.price !== undefined && sale.price !== null)
      ? Number(sale.price)
      : (Number(sale.num) ? (Number(sale.total) || 0) / Number(sale.num) : 0);

    html +=
      '<tr>' +
        '<td class="row-num">' + escapePrint(sale.id) + '</td>' +
        '<td class="cell-text mono" style="font-size:11px; text-align:center;">' + escapePrint(formatDateTimeShort(sale.date)) + '</td>' +
        '<td class="cell-text">' + escapePrint(sale.name) + '</td>' +
        '<td class="cell-text mono" style="text-align:center;">' + escapePrint(sale.num) + '</td>' +
        '<td class="cell-text mono" style="text-align:center;">' + price.toFixed(2) + '</td>' +
        '<td class="cell-text mono" style="text-align:center;">' + subtotal.toFixed(2) + '</td>' +
        '<td class="cell-text mono" style="text-align:center; color:var(--warning);">' + discount.toFixed(2) + '</td>' +
        '<td class="cell-text mono" style="text-align:center; font-weight:600; color:var(--success);">' + (Number(sale.total) || 0).toFixed(2) + '</td>' +
        '<td class="cell-text" style="text-align:center;">' + escapePrint(getSaleTypeText(sale)) + '</td>' +
        '<td class="cell-text" style="text-align:center;">' + escapePrint(getSalePaymentText(sale)) + '</td>' +
        '<td class="cell-text">' + escapePrint(sale.customer || "-") + '</td>' +
        '<td class="cell-actions">' +
          '<button class="btn-small" onclick="printReceiptById(' + Number(sale.id) + ')">' + escapePrint(t("btn_print")) + '</button>' +
          '<button class="btn-small" onclick="openReturnSaleDialog(' + Number(sale.id) + ', renderSalesLog)">' + escapePrint(t("btn_return")) + '</button>' +
          '<button class="btn-small btn-danger-ghost" onclick="deleteSaleFull(' + Number(sale.id) + ')">' + escapePrint(t("btn_delete")) + '</button>' +
        '</td>' +
      '</tr>';
  }
  tbody.innerHTML = html;
}

function deleteSaleFull(saleId) {
  showConfirm(t("saleslog_delete_confirm", { id: saleId }), function() {
    let sale = findSaleById(saleId);
    if (!sale) return;
    let name = sale.name;
    let num = sale.num;
    if (deleteSaleById(saleId)) {
      if (!saveAll()) {
        loadAll();
        renderSalesLog();
        return;
      }
      addAudit("sale_delete", t("audit_d_sale_delete", {
        saleId: saleId,
        product: name,
        num: num
      }));
      showToast(t("saleslog_deleted"), "success");
      renderSalesLog();
    }
  });
}

function exportSalesCSV() {
  let list = getFilteredSales();
  let currency = t("currency_" + getCurrencyCode());
  let rows = [];
  for (let i = 0; i < list.length; i++) {
    let sale = list[i];
    let price = (sale.price !== undefined && sale.price !== null)
      ? Number(sale.price)
      : (Number(sale.num) ? (Number(sale.total) || 0) / Number(sale.num) : 0);
    rows.push({
      id: sale.id,
      date: formatDateTimeShort(sale.date),
      product: sale.name,
      qty: sale.num,
      price: price,
      subtotal: getSaleSubtotal(sale),
      discount: getSaleDiscount(sale),
      total: Number(sale.total) || 0,
      type: getSaleTypeText(sale),
      payment: getSalePaymentText(sale),
      customer: sale.customer || "",
      currency: currency
    });
  }
  let headers = {
    id: t("saleslog_th_id"),
    date: t("saleslog_th_datetime"),
    product: t("saleslog_th_product"),
    qty: t("saleslog_th_qty"),
    price: t("saleslog_th_price"),
    subtotal: t("saleslog_th_subtotal"),
    discount: t("saleslog_th_discount"),
    total: t("saleslog_th_total"),
    type: t("saleslog_th_type"),
    payment: t("saleslog_th_payment"),
    customer: t("saleslog_th_customer"),
    currency: t("settings_currency")
  };
  toCSVDownload("sales_" + getTodayStr() + ".csv", rows, headers);
}

function printSalesReport() {
  let list = getFilteredSales();
  let totals = getSalesTotals(list);
  let currency = t("currency_" + getCurrencyCode());
  let from = document.getElementById("filterFrom").value || t("saleslog_date_all");
  let to = document.getElementById("filterTo").value || t("saleslog_date_all");

  let rowsHtml = "";
  for (let i = 0; i < list.length; i++) {
    let sale = list[i];
    let price = (sale.price !== undefined && sale.price !== null)
      ? Number(sale.price)
      : (Number(sale.num) ? (Number(sale.total) || 0) / Number(sale.num) : 0);
    rowsHtml +=
      '<tr>' +
        '<td>' + escapePrint(sale.id) + '</td>' +
        '<td>' + escapePrint(formatDateTimeShort(sale.date)) + '</td>' +
        '<td>' + escapePrint(sale.name) + '</td>' +
        '<td>' + escapePrint(sale.num) + '</td>' +
        '<td>' + price.toFixed(2) + '</td>' +
        '<td>' + getSaleSubtotal(sale).toFixed(2) + '</td>' +
        '<td>' + getSaleDiscount(sale).toFixed(2) + '</td>' +
        '<td>' + (Number(sale.total) || 0).toFixed(2) + '</td>' +
        '<td>' + escapePrint(getSaleTypeText(sale)) + '</td>' +
        '<td>' + escapePrint(getSalePaymentText(sale)) + '</td>' +
      '</tr>';
  }
  if (!rowsHtml) {
    rowsHtml = '<tr><td colspan="10" style="text-align:center;">' + escapePrint(t("saleslog_empty")) + '</td></tr>';
  }

  let bodyHtml =
    '<p style="font-size:12px; margin-bottom:10px;">' + escapePrint(t("saleslog_report_period", { from: from, to: to })) + '</p>' +
    '<div class="rep-kpi-grid">' +
      '<div class="rep-kpi"><span>' + escapePrint(t("saleslog_summary_count")) + '</span><strong>' + totals.count + '</strong></div>' +
      '<div class="rep-kpi"><span>' + escapePrint(t("saleslog_summary_total")) + '</span><strong>' + formatNumber(totals.total) + ' ' + escapePrint(currency) + '</strong></div>' +
      '<div class="rep-kpi"><span>' + escapePrint(t("saleslog_summary_discounts")) + '</span><strong>' + formatNumber(totals.discounts) + ' ' + escapePrint(currency) + '</strong></div>' +
    '</div>' +
    '<table class="rep-table">' +
      '<thead><tr>' +
        '<th>' + t("saleslog_th_id") + '</th>' +
        '<th>' + t("saleslog_th_datetime") + '</th>' +
        '<th>' + t("saleslog_th_product") + '</th>' +
        '<th>' + t("saleslog_th_qty") + '</th>' +
        '<th>' + t("saleslog_th_price") + '</th>' +
        '<th>' + t("saleslog_th_subtotal") + '</th>' +
        '<th>' + t("saleslog_th_discount") + '</th>' +
        '<th>' + t("saleslog_th_total") + '</th>' +
        '<th>' + t("saleslog_th_type") + '</th>' +
        '<th>' + t("saleslog_th_payment") + '</th>' +
      '</tr></thead>' +
      '<tbody>' + rowsHtml + '</tbody>' +
    '</table>';

  printHtml(t("saleslog_report_title"), bodyHtml, "report");
}
