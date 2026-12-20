// ============================================
// salesLogScript.js - سجل المبيعات + الفلاتر + CSV + طباعة A4
// ============================================

let SALES_LOG_MAX_ROWS = 500;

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

  for (let i = 0; i < invoices.length; i++) {
    let inv = invoices[i];
    if (!inv || !inv.customer) continue;
    let key = String(inv.customer).trim().toLowerCase();
    if (seenNames[key]) continue;
    seenNames[key] = true;
    let opt = document.createElement("option");
    opt.value = "name:" + inv.customer;
    opt.textContent = inv.customer;
    select.appendChild(opt);
  }

  select.value = current;
  if (select.value !== current) select.value = "";
}

function getInvoicePaymentText(invoice) {
  if (invoice.payment === "credit") {
    return t("payment_label_credit") + (invoice.customer ? " - " + invoice.customer : "");
  }
  return t("payment_label_cash");
}

function getInvoiceTypeText(invoice) {
  return invoice.type === "wholesale" ? t("sale_type_label_wholesale") : t("sale_type_label_retail");
}

function getFilteredInvoices() {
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
  for (let i = invoices.length - 1; i >= 0; i--) {
    let inv = invoices[i];
    if (!inv) continue;
    let dateStr = getLocalDateStr(inv.date);
    if (from && dateStr < from) continue;
    if (to && dateStr > to) continue;
    if (type && inv.type !== type) continue;
    if (payment && inv.payment !== payment) continue;

    if (selectedCustomer) {
      let match = false;
      if (inv.customerId !== null && inv.customerId !== undefined) {
        match = Number(inv.customerId) === Number(selectedCustomer.id);
      } else {
        match = String(inv.customer || "").trim().toLowerCase() === String(selectedCustomer.name || "").trim().toLowerCase();
      }
      if (!match) continue;
    } else if (selectedLegacyName) {
      if (inv.customer !== selectedLegacyName) continue;
    }

    if (search) {
      let customerName = String(inv.customer || "").toLowerCase();
      let matched = customerName.indexOf(search) !== -1;
      if (!matched && Array.isArray(inv.items)) {
        for (let j = 0; j < inv.items.length; j++) {
          if (String(inv.items[j].name || "").toLowerCase().indexOf(search) !== -1) {
            matched = true;
            break;
          }
        }
      }
      if (!matched) continue;
    }

    result.push(inv);
  }
  return result;
}

function getSalesTotals(list) {
  let count = list.length;
  let total = 0;
  let discounts = 0;
  for (let i = 0; i < list.length; i++) {
    total += getInvoiceNetTotal(list[i]);
    discounts += getInvoiceDiscount(list[i]);
  }
  return { count: count, total: round2(total), discounts: round2(discounts) };
}

function buildInvoiceItemsCell(invoice) {
  let currency = t("currency_" + getCurrencyCode());
  let html = "";
  if (!Array.isArray(invoice.items)) return "-";
  for (let i = 0; i < invoice.items.length; i++) {
    let item = invoice.items[i];
    html +=
      '<div class="invoice-item-line" style="justify-content:flex-start; gap:6px;">' +
        '<span style="color:var(--text-main); font-weight:600;">' + escapePrint(item.name) + '</span>' +
        '<span>(' + escapePrint(item.num) + ' × ' + getItemPrice(item).toFixed(2) + ' = ' + getItemSubtotal(item).toFixed(2) + ' ' + escapePrint(currency) + ')</span>' +
      '</div>';
  }

  // المرتجعات بتظهر في نفس السطر عشان الإجمالي يبقى مفهوم
  let returnsTotal = getInvoiceReturnsTotal(invoice.id);
  if (returnsTotal > 0) {
    let returnLabel = invoice.payment === "credit" ? t("z_returns_credit") : t("z_returns_cash");
    html +=
      '<div class="invoice-item-line" style="justify-content:flex-start; gap:6px; color:var(--warning);">' +
        '<span style="font-weight:600;">' + escapePrint(returnLabel) + '</span>' +
        '<span>(-' + returnsTotal.toFixed(2) + ' ' + escapePrint(currency) + ')</span>' +
      '</div>';
  }
  return html || "-";
}

function renderSalesLog() {
  let tbody = document.getElementById("salesBody");
  if (!tbody) return;

  let list = getFilteredInvoices();
  let totals = getSalesTotals(list);
  let currency = t("currency_" + getCurrencyCode());

  document.getElementById("summaryCount").textContent = totals.count;
  document.getElementById("summaryTotal").textContent = formatNumber(totals.total) + " " + currency;
  document.getElementById("summaryDiscounts").textContent = formatNumber(totals.discounts) + " " + currency;

  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="12" style="text-align:center; padding:24px; color:var(--text-muted);">' + escapePrint(t("saleslog_empty")) + '</td></tr>';
    return;
  }

  // بنرسم أول 500 صف بس عشان الصفحة ماتتقلش لو الفواتير كتير
  let renderCount = list.length < SALES_LOG_MAX_ROWS ? list.length : SALES_LOG_MAX_ROWS;
  let html = "";
  for (let i = 0; i < renderCount; i++) {
    let inv = list[i];
    let subtotal = getInvoiceSubtotal(inv);
    let discount = getInvoiceDiscount(inv);
    let qty = getInvoiceItemsQty(inv);
    let priceText = (inv.items && inv.items.length === 1) ? getItemPrice(inv.items[0]).toFixed(2) : "-";
    let netTotal = getInvoiceNetTotal(inv);

    html +=
      '<tr>' +
        '<td class="row-num">' + escapePrint(inv.id) + '</td>' +
        '<td class="cell-text mono" style="font-size:11px; text-align:center;">' + escapePrint(formatDateTimeShort(inv.date)) + '</td>' +
        '<td class="cell-text">' + buildInvoiceItemsCell(inv) + '</td>' +
        '<td class="cell-text mono" style="text-align:center;">' + escapePrint(qty) + '</td>' +
        '<td class="cell-text mono" style="text-align:center;">' + escapePrint(priceText) + '</td>' +
        '<td class="cell-text mono" style="text-align:center;">' + subtotal.toFixed(2) + '</td>' +
        '<td class="cell-text mono" style="text-align:center; color:var(--warning);">' + discount.toFixed(2) + '</td>' +
        '<td class="cell-text mono" style="text-align:center; font-weight:600; color:var(--success);">' + netTotal.toFixed(2) + '</td>' +
        '<td class="cell-text" style="text-align:center;">' + escapePrint(getInvoiceTypeText(inv)) + '</td>' +
        '<td class="cell-text" style="text-align:center;">' + escapePrint(getInvoicePaymentText(inv)) + '</td>' +
        '<td class="cell-text">' + escapePrint(inv.customer || "-") + '</td>' +
        '<td class="cell-actions">' +
          '<button class="btn-small" onclick="printReceiptById(' + Number(inv.id) + ')">' + escapePrint(t("btn_print")) + '</button>' +
          '<button class="btn-small" onclick="openReturnInvoiceDialog(' + Number(inv.id) + ', renderSalesLog)">' + escapePrint(t("btn_return")) + '</button>' +
          '<button class="btn-small btn-danger-ghost" onclick="deleteInvoiceFull(' + Number(inv.id) + ')">' + escapePrint(t("btn_delete")) + '</button>' +
        '</td>' +
      '</tr>';
  }
  // لو فيه صفوف مخفية، بنقول للمستخدم
  if (list.length > renderCount) {
    html +=
      '<tr><td colspan="12" style="text-align:center; padding:12px; color:var(--text-muted); font-size:12px;">' +
        escapePrint(t("saleslog_showing", { shown: renderCount, total: list.length })) +
      '</td></tr>';
  }

  tbody.innerHTML = html;
}

function deleteInvoiceFull(invoiceId) {
  showConfirm(t("saleslog_delete_confirm", { id: invoiceId }), function() {
    let inv = findInvoiceById(invoiceId);
    if (!inv) return;
    let names = [];
    if (Array.isArray(inv.items)) {
      for (let i = 0; i < inv.items.length; i++) names.push(inv.items[i].name);
    }
    let totalQty = getInvoiceItemsQty(inv);
    if (deleteInvoiceById(invoiceId)) {
      if (!saveAll()) {
        loadAll();
        renderSalesLog();
        return;
      }
      addAudit("sale_delete", t("audit_d_sale_delete", {
        saleId: invoiceId,
        product: names.join("، "),
        num: totalQty
      }));
      showToast(t("saleslog_deleted"), "success");
      renderSalesLog();
    }
  });
}

function exportSalesCSV() {
  let list = getFilteredInvoices();
  let currency = t("currency_" + getCurrencyCode());
  let rows = [];
  for (let i = 0; i < list.length; i++) {
    let inv = list[i];
    if (!Array.isArray(inv.items)) continue;
    let invSubtotal = getInvoiceSubtotal(inv);
    let invDiscount = getInvoiceDiscount(inv);

    // توزيع الخصم على السطور، وآخر سطر بياخد الباقي عشان المجموع يساوي الخصم بالظبط
    let discounts = [];
    let allocated = 0;
    for (let j = 0; j < inv.items.length; j++) {
      let itemSubtotal = getItemSubtotal(inv.items[j]);
      let share = invSubtotal > 0 ? round2(invDiscount * itemSubtotal / invSubtotal) : 0;
      discounts.push(share);
      allocated += share;
    }
    if (discounts.length > 0) {
      let rest = round2(invDiscount - allocated);
      discounts[discounts.length - 1] = round2(discounts[discounts.length - 1] + rest);
    }

    for (let j = 0; j < inv.items.length; j++) {
      let item = inv.items[j];
      let itemSubtotal = getItemSubtotal(item);
      let itemDiscount = discounts[j];
      let itemTotal = round2(itemSubtotal - itemDiscount);
      rows.push({
        id: inv.id,
        date: formatDateTimeShort(inv.date),
        product: item.name,
        qty: item.num,
        price: getItemPrice(item),
        subtotal: itemSubtotal,
        discount: itemDiscount,
        total: itemTotal,
        type: getInvoiceTypeText(inv),
        payment: getInvoicePaymentText(inv),
        customer: inv.customer || "",
        currency: currency
      });
    }

    // سطر المرتجع عشان مجموع السطور يساوي صافي الفاتورة
    let returnsTotal = getInvoiceReturnsTotal(inv.id);
    if (returnsTotal > 0) {
      let returnList = getInvoiceReturns(inv.id);
      let returnsQty = 0;
      for (let j = 0; j < returnList.length; j++) {
        if (isLegacyReturn(returnList[j])) continue;
        returnsQty += Number(returnList[j].qty) || 0;
      }
      rows.push({
        id: inv.id,
        date: formatDateTimeShort(inv.date),
        product: inv.payment === "credit" ? t("z_returns_credit") : t("z_returns_cash"),
        qty: -returnsQty,
        price: 0,
        subtotal: -returnsTotal,
        discount: 0,
        total: -returnsTotal,
        type: getInvoiceTypeText(inv),
        payment: getInvoicePaymentText(inv),
        customer: inv.customer || "",
        currency: currency
      });
    }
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
  let list = getFilteredInvoices();
  let totals = getSalesTotals(list);
  let currency = t("currency_" + getCurrencyCode());
  let from = document.getElementById("filterFrom").value || t("saleslog_date_all");
  let to = document.getElementById("filterTo").value || t("saleslog_date_all");

  let rowsHtml = "";
  for (let i = 0; i < list.length; i++) {
    let inv = list[i];
    if (!Array.isArray(inv.items)) continue;
    let invSubtotal = getInvoiceSubtotal(inv);
    let invDiscount = getInvoiceDiscount(inv);

    let discounts = [];
    let allocated = 0;
    for (let j = 0; j < inv.items.length; j++) {
      let itemSubtotal = getItemSubtotal(inv.items[j]);
      let share = invSubtotal > 0 ? round2(invDiscount * itemSubtotal / invSubtotal) : 0;
      discounts.push(share);
      allocated += share;
    }
    if (discounts.length > 0) {
      let rest = round2(invDiscount - allocated);
      discounts[discounts.length - 1] = round2(discounts[discounts.length - 1] + rest);
    }

    for (let j = 0; j < inv.items.length; j++) {
      let item = inv.items[j];
      let itemSubtotal = getItemSubtotal(item);
      let itemDiscount = discounts[j];
      let itemTotal = round2(itemSubtotal - itemDiscount);
      rowsHtml +=
        '<tr>' +
          '<td>' + escapePrint(inv.id) + '</td>' +
          '<td>' + escapePrint(formatDateTimeShort(inv.date)) + '</td>' +
          '<td>' + escapePrint(item.name) + '</td>' +
          '<td>' + escapePrint(item.num) + '</td>' +
          '<td>' + getItemPrice(item).toFixed(2) + '</td>' +
          '<td>' + itemSubtotal.toFixed(2) + '</td>' +
          '<td>' + itemDiscount.toFixed(2) + '</td>' +
          '<td>' + itemTotal.toFixed(2) + '</td>' +
          '<td>' + escapePrint(getInvoiceTypeText(inv)) + '</td>' +
          '<td>' + escapePrint(getInvoicePaymentText(inv)) + '</td>' +
        '</tr>';
    }

    let returnsTotal = getInvoiceReturnsTotal(inv.id);
    if (returnsTotal > 0) {
      let returnList = getInvoiceReturns(inv.id);
      let returnsQty = 0;
      for (let j = 0; j < returnList.length; j++) {
        if (isLegacyReturn(returnList[j])) continue;
        returnsQty += Number(returnList[j].qty) || 0;
      }
      rowsHtml +=
        '<tr>' +
          '<td>' + escapePrint(inv.id) + '</td>' +
          '<td>' + escapePrint(formatDateTimeShort(inv.date)) + '</td>' +
          '<td>' + escapePrint(inv.payment === "credit" ? t("z_returns_credit") : t("z_returns_cash")) + '</td>' +
          '<td>' + escapePrint(-returnsQty) + '</td>' +
          '<td>0.00</td>' +
          '<td>' + (-returnsTotal).toFixed(2) + '</td>' +
          '<td>0.00</td>' +
          '<td>' + (-returnsTotal).toFixed(2) + '</td>' +
          '<td>' + escapePrint(getInvoiceTypeText(inv)) + '</td>' +
          '<td>' + escapePrint(getInvoicePaymentText(inv)) + '</td>' +
        '</tr>';
    }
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
