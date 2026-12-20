// ============================================
// dashboardScript.js - لوحة التحكم + طباعة التقرير
// ============================================

let filteredChartInstance = null;
let salesChartInstance = null;
let topProductsChartInstance = null;

window.addEventListener("pageshow", function() {
  loadAll();
  renderKPIs();
  renderCharts();
  renderInsights();
  renderFeasibility();

  let weekBtn = document.querySelectorAll('.filter-btn')[1];
  if (weekBtn) updateFilteredChart('week', weekBtn);
});

window.onDataReloaded = function() {
  renderKPIs();
  renderCharts();
  renderInsights();
  renderFeasibility();
  let weekBtn = document.querySelectorAll('.filter-btn')[1];
  if (weekBtn) updateFilteredChart('week', weekBtn);
};

function getItemCost(item) {
  if (!item) return 0;
  if (item.cost !== undefined && item.cost !== null && isFinite(Number(item.cost))) {
    return Number(item.cost);
  }
  return searchForCost(totalProducts, item.name) || 0;
}

function getItemProfit(invoice, item) {
  let num = Number(item.num) || 0;
  if (num <= 0) return 0;
  let idx = Array.isArray(invoice.items) ? invoice.items.indexOf(item) : -1;
  // الأرباح بتتحسب على الكميات اللي فضلت مع العميل، المرتجع رجع للمخزن
  let remaining = idx >= 0 ? getInvoiceItemRemainingQty(invoice, idx) : num;
  if (remaining <= 0) return 0;
  let unitNet = getItemNetTotal(invoice, item) / num;
  let profit = (unitNet - getItemCost(item)) * remaining;
  return isFinite(profit) ? profit : 0;
}

function setText(id, value) {
  let el = document.getElementById(id);
  if (el) el.textContent = value;
  return el;
}

function renderKPIs() {
  let totalRevenue = getNetRevenue();
  let totalExpenses = getTotalExpenses() || 0;
  let netProfit = getNetProfit();
  let totalUnpaid = getUnpaidDebts() || 0;
  let cashInHand = getCashInHand();
  let currency = t("currency_" + getCurrencyCode());

  let inventoryValue = 0;
  for (let i = 0; i < totalProducts.length; i++) {
    let count = Number(totalProducts[i].count) || 0;
    let cost = Number(totalProducts[i].cost) || 0;
    inventoryValue += (count * cost);
  }

  setText("kpiRevenue", formatNumber(totalRevenue) + " " + currency);
  setText("kpiExpenses", formatNumber(totalExpenses) + " " + currency);
  setText("kpiDebts", formatNumber(totalUnpaid) + " " + currency);
  setText("kpiInventory", formatNumber(inventoryValue) + " " + currency);
  setText("kpiTransactions", invoices.length);
  setText("kpiProducts", totalProducts.length);

  let netEl = setText("kpiNetProfit", formatNumber(netProfit, { maximumFractionDigits: 1 }) + " " + currency);
  if (netEl) netEl.style.color = netProfit < 0 ? "var(--danger)" : "var(--success)";

  let cashEl = setText("kpiCash", formatNumber(cashInHand, { maximumFractionDigits: 1 }) + " " + currency);
  if (cashEl) cashEl.style.color = cashInHand < 0 ? "var(--danger)" : "var(--primary)";
}

function renderCharts() {
  if (typeof Chart === "undefined") return;
  if (salesChartInstance) salesChartInstance.destroy();
  if (topProductsChartInstance) topProductsChartInstance.destroy();

  const last7Days = {};
  for (let i = 6; i >= 0; i--) {
    let d = new Date();
    d.setDate(d.getDate() - i);
    let dateStr = getLocalDateStr(d.toISOString());
    last7Days[dateStr] = 0;
  }

  for (let i = 0; i < invoices.length; i++) {
    let inv = invoices[i];
    if (inv && inv.date) {
      let dateStr = getLocalDateStr(inv.date);
      if (last7Days[dateStr] !== undefined) {
        last7Days[dateStr] += (Number(inv.total) || 0);
      }
    }
  }

  // المرتجعات بتتخصم في يومها عشان الرسم يطلع صافي
  for (let i = 0; i < returns.length; i++) {
    let r = returns[i];
    if (!r || !r.date) continue;
    if (isReturnBakedIntoInvoice(r)) continue;
    let dateStr = getLocalDateStr(r.date);
    if (last7Days[dateStr] !== undefined) {
      last7Days[dateStr] -= Number(r.amount) || 0;
    }
  }

  salesChartInstance = new Chart(document.getElementById('salesChart'), {
    type: 'line',
    data: {
      labels: Object.keys(last7Days),
      datasets: [{
        label: t("chart_revenue_label"),
        data: Object.values(last7Days),
        borderColor: '#3B82F6',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointBackgroundColor: '#3B82F6'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, grid: { color: '#E5E7EB' } },
        x: { grid: { display: false } }
      }
    }
  });

  const productCounts = {};
  for (let i = 0; i < invoices.length; i++) {
    let inv = invoices[i];
    if (!inv || !Array.isArray(inv.items)) continue;
    for (let j = 0; j < inv.items.length; j++) {
      let item = inv.items[j];
      let name = item.name;
      let num = Number(item.num) || 0;
      if (!productCounts[name]) productCounts[name] = 0;
      productCounts[name] += num;
    }
  }

  let sorted = Object.keys(productCounts).map(function(name) {
    return [name, productCounts[name]];
  });
  sorted.sort(function(a, b) { return b[1] - a[1]; });
  sorted = sorted.slice(0, 5);

  topProductsChartInstance = new Chart(document.getElementById('topProductsChart'), {
    type: 'bar',
    data: {
      labels: sorted.map(function(item) { return item[0]; }),
      datasets: [{
        label: t("chart_qty_sold"),
        data: sorted.map(function(item) { return item[1]; }),
        backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'],
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, grid: { color: '#E5E7EB' } },
        x: { grid: { display: false } }
      }
    }
  });
}

function updateFilteredChart(period, btnElement) {
  if (typeof Chart === "undefined") return;
  let btns = document.querySelectorAll('.filter-btn');
  for (let i = 0; i < btns.length; i++) btns[i].classList.remove('active');
  if (btnElement) btnElement.classList.add('active');

  let now = new Date();
  let dayMs = 1000 * 60 * 60 * 24;
  let startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let filtered = [];

  for (let i = 0; i < invoices.length; i++) {
    let inv = invoices[i];
    if (!inv || !inv.date) continue;

    let invDate = new Date(inv.date);
    if (isNaN(invDate.getTime()) || invDate > now) continue;
    let diffMs = now - invDate;

    if (period === 'day' && invDate >= startOfToday) filtered.push(inv);
    if (period === 'week' && diffMs <= 7 * dayMs) filtered.push(inv);
    if (period === 'month' && diffMs <= 30 * dayMs) filtered.push(inv);
    if (period === 'year' && diffMs <= 365 * dayMs) filtered.push(inv);
  }

  let productSales = {};
  for (let i = 0; i < filtered.length; i++) {
    let inv = filtered[i];
    if (!Array.isArray(inv.items)) continue;
    for (let j = 0; j < inv.items.length; j++) {
      let item = inv.items[j];
      let name = item.name;
      let num = Number(item.num) || 0;
      if (!productSales[name]) productSales[name] = 0;
      productSales[name] += num;
    }
  }

  let sorted = Object.keys(productSales).map(function(name) {
    return [name, productSales[name]];
  }).sort(function(a, b) { return b[1] - a[1]; }).slice(0, 6);

  if (filteredChartInstance) filteredChartInstance.destroy();

  let labels = sorted.length > 0 ? sorted.map(function(item) { return item[0]; }) : [t("chart_no_sales")];
  let data = sorted.length > 0 ? sorted.map(function(item) { return item[1]; }) : [0];

  filteredChartInstance = new Chart(document.getElementById('filteredChart'), {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: t("chart_qty_sold"),
        data: data,
        backgroundColor: '#8B5CF6',
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, grid: { color: '#E5E7EB' } },
        x: { grid: { display: false } }
      }
    }
  });
}

function renderFeasibility() {
  let productProfits = {};
  let totalProfit = 0;
  let currency = t("currency_" + getCurrencyCode());

  for (let i = 0; i < invoices.length; i++) {
    let inv = invoices[i];
    if (!inv || !Array.isArray(inv.items)) continue;
    for (let j = 0; j < inv.items.length; j++) {
      let item = inv.items[j];
      let profit = getItemProfit(inv, item);
      if (!productProfits[item.name]) productProfits[item.name] = 0;
      productProfits[item.name] += profit;
      totalProfit += profit;
    }
  }

  let sortedProfits = Object.keys(productProfits).map(function(name) {
    return [name, productProfits[name]];
  }).sort(function(a, b) { return b[1] - a[1]; });

  let html = "";
  if (sortedProfits.length === 0) {
    html = "<p style='color:var(--text-muted); text-align:center; font-size:13px;'>" + t("feasibility_no_data") + "</p>";
  } else {
    for (let i = 0; i < sortedProfits.length; i++) {
      let name = sortedProfits[i][0];
      let profit = sortedProfits[i][1];
      let percent = (totalProfit > 0) ? ((profit / totalProfit) * 100) : 0;
      if (!isFinite(percent)) percent = 0;

      let badgeClass = "not-feasible";
      let badgeText = t("badge_not_feasible");

      if (profit <= 0) {
        badgeClass = "not-feasible";
        badgeText = t("badge_loss");
      } else if (percent > 25) {
        badgeClass = "excellent";
        badgeText = t("badge_excellent");
      } else if (percent > 10) {
        badgeClass = "very-good";
        badgeText = t("badge_very_good");
      } else if (percent > 5) {
        badgeClass = "good";
        badgeText = t("badge_good");
      } else if (percent > 1) {
        badgeClass = "weak";
        badgeText = t("badge_weak");
      }

      html +=
        '<div class="feasibility-item">' +
          '<div>' +
            '<div class="name">' + escapePrint(name) + '</div>' +
            '<div style="font-size:11px; color:var(--text-muted);">' +
              escapePrint(t("feasibility_profit", {
                profit: formatNumber(profit, { maximumFractionDigits: 1 }),
                currency: currency,
                percent: percent.toFixed(1)
              })) +
            '</div>' +
          '</div>' +
          '<span class="badge ' + badgeClass + '">' + escapePrint(badgeText) + '</span>' +
        '</div>';
    }
  }
  document.getElementById("feasibilityList").innerHTML = html;
}

function renderInsights() {
  const lowStockList = document.getElementById("lowStockList");
  let lowHtml = "";
  let hasLow = false;

  for (let i = 0; i < totalProducts.length; i++) {
    let p = totalProducts[i];
    if ((Number(p.count) || 0) <= 5) {
      hasLow = true;
      lowHtml +=
        '<li>' +
          '<span class="name">' + escapePrint(p.name) + '</span>' +
          '<span class="val" style="color: var(--danger);">' + escapePrint(t("insights_low_item", { count: p.count || 0 })) + '</span>' +
        '</li>';
    }
  }

  if (!hasLow) {
    lowStockList.innerHTML = '<li><span class="name" style="color: var(--success);">' + escapePrint(t("insights_stock_ok")) + '</span></li>';
  } else {
    lowStockList.innerHTML = lowHtml;
  }

  const deadStockList = document.getElementById("deadStockList");
  let soldNames = {};
  for (let i = 0; i < invoices.length; i++) {
    let inv = invoices[i];
    if (!inv || !Array.isArray(inv.items)) continue;
    for (let j = 0; j < inv.items.length; j++) soldNames[inv.items[j].name] = true;
  }

  let deadHtml = "";
  let deadCount = 0;
  for (let i = 0; i < totalProducts.length; i++) {
    let p = totalProducts[i];
    if (!soldNames[p.name]) {
      deadHtml +=
        '<li>' +
          '<span class="name">' + escapePrint(p.name) + '</span>' +
          '<span class="val" style="color: var(--warning);">' + escapePrint(t("insights_dead_item", { count: p.count || 0 })) + '</span>' +
        '</li>';
      deadCount++;
    }
  }

  if (deadCount === 0) {
    deadStockList.innerHTML = '<li><span class="name" style="color: var(--success);">' + escapePrint(t("insights_all_sold")) + '</span></li>';
  } else {
    deadStockList.innerHTML = deadHtml;
  }

  const recentSalesList = document.getElementById("recentSalesList");
  let recent = invoices.slice(-5).reverse();

  if (recent.length === 0) {
    recentSalesList.innerHTML = '<li><span class="name">' + escapePrint(t("insights_no_ops")) + '</span></li>';
  } else {
    let recentHtml = "";
    for (let i = 0; i < recent.length; i++) {
      let inv = recent[i];
      let names = [];
      if (Array.isArray(inv.items)) {
        for (let j = 0; j < inv.items.length; j++) {
          names.push(inv.items[j].name + " (x" + inv.items[j].num + ")");
        }
      }
      recentHtml +=
        '<li>' +
          '<span class="name">' + escapePrint(names.join("، ")) + '</span>' +
          '<span class="val">' + formatNumber(inv.total) + ' ' + escapePrint(t("currency_" + getCurrencyCode())) + '</span>' +
        '</li>';
    }
    recentSalesList.innerHTML = recentHtml;
  }
}

// ===== Print Dashboard Report =====
function printDashboardReport() {
  let totalRevenue = getNetRevenue();
  let totalItems = 0;
  let totalDiscounts = 0;
  let currency = t("currency_" + getCurrencyCode());

  for (let i = 0; i < invoices.length; i++) {
    let inv = invoices[i];
    if (!inv) continue;
    totalDiscounts += getInvoiceDiscount(inv);
    if (!Array.isArray(inv.items)) continue;
    for (let j = 0; j < inv.items.length; j++) {
      // الوحدات اللي فضلت مع العميل (بعد المرتجعات)
      totalItems += getInvoiceItemRemainingQty(inv, j);
    }
  }

  let totalExpenses = getTotalExpenses() || 0;
  let netProfit = getNetProfit();
  let unpaid = getUnpaidDebts() || 0;
  let cashInHand = getCashInHand();

  let inventoryValue = 0;
  for (let i = 0; i < totalProducts.length; i++) {
    inventoryValue += (Number(totalProducts[i].count) || 0) * (Number(totalProducts[i].cost) || 0);
  }

  let productCounts = {};
  for (let i = 0; i < invoices.length; i++) {
    let inv = invoices[i];
    if (!inv || !Array.isArray(inv.items)) continue;
    for (let j = 0; j < inv.items.length; j++) {
      let item = inv.items[j];
      if (!productCounts[item.name]) productCounts[item.name] = 0;
      productCounts[item.name] += Number(item.num) || 0;
    }
  }
  let sorted = Object.keys(productCounts).map(function(n) { return [n, productCounts[n]]; });
  sorted.sort(function(a, b) { return b[1] - a[1]; });
  sorted = sorted.slice(0, 5);

  let topRows = "";
  for (let i = 0; i < sorted.length; i++) {
    topRows += "<tr><td>" + (i + 1) + "</td><td>" + escapePrint(sorted[i][0]) + "</td><td>" + escapePrint(sorted[i][1]) + "</td></tr>";
  }
  if (!topRows) topRows = "<tr><td colspan='3' style='text-align:center;'>" + t("rep_no_data") + "</td></tr>";

  let lowRows = "";
  for (let i = 0; i < totalProducts.length; i++) {
    let p = totalProducts[i];
    if ((Number(p.count) || 0) <= 5) {
      lowRows += "<tr><td>" + escapePrint(p.name) + "</td><td>" + escapePrint(p.count || 0) + "</td></tr>";
    }
  }
  if (!lowRows) lowRows = "<tr><td colspan='2' style='text-align:center;'>" + t("rep_no_low") + "</td></tr>";

  let bodyHtml =
    '<div class="rep-kpi-grid">' +
      '<div class="rep-kpi"><span>' + escapePrint(t("kpi_revenue")) + '</span><strong>' + formatNumber(totalRevenue) + ' ' + escapePrint(currency) + '</strong></div>' +
      '<div class="rep-kpi"><span>' + escapePrint(t("kpi_net_profit")) + '</span><strong>' + formatNumber(netProfit, { maximumFractionDigits: 1 }) + ' ' + escapePrint(currency) + '</strong></div>' +
      '<div class="rep-kpi"><span>' + escapePrint(t("kpi_cash")) + '</span><strong>' + formatNumber(cashInHand, { maximumFractionDigits: 1 }) + ' ' + escapePrint(currency) + '</strong></div>' +
      '<div class="rep-kpi"><span>' + escapePrint(t("kpi_expenses")) + '</span><strong>' + formatNumber(totalExpenses) + ' ' + escapePrint(currency) + '</strong></div>' +
      '<div class="rep-kpi"><span>' + escapePrint(t("kpi_debts")) + '</span><strong>' + formatNumber(unpaid) + ' ' + escapePrint(currency) + '</strong></div>' +
      '<div class="rep-kpi"><span>' + escapePrint(t("kpi_inventory")) + '</span><strong>' + formatNumber(inventoryValue) + ' ' + escapePrint(currency) + '</strong></div>' +
      '<div class="rep-kpi"><span>' + escapePrint(t("saleslog_summary_discounts")) + '</span><strong>' + formatNumber(totalDiscounts) + ' ' + escapePrint(currency) + '</strong></div>' +
      '<div class="rep-kpi"><span>' + t("rep_total_items") + '</span><strong>' + totalItems + '</strong></div>' +
      '<div class="rep-kpi"><span>' + t("kpi_transactions") + '</span><strong>' + invoices.length + '</strong></div>' +
    '</div>' +

    '<h2>' + t("rep_top5_title") + '</h2>' +
    '<table class="rep-table">' +
      '<thead><tr><th style="width:40px;">#</th><th>' + t("rep_th_product") + '</th><th style="width:120px;">' + t("rep_th_qty_sold") + '</th></tr></thead>' +
      '<tbody>' + topRows + '</tbody>' +
    '</table>' +

    '<h2>' + t("rep_low_title") + '</h2>' +
    '<table class="rep-table">' +
      '<thead><tr><th>' + t("rep_th_product") + '</th><th style="width:120px;">' + t("rep_th_remaining") + '</th></tr></thead>' +
      '<tbody>' + lowRows + '</tbody>' +
    '</table>';

  let storeName = localStorage.getItem("storeName") || t("app_name");
  printHtml(t("rep_dashboard_title", { store: storeName }), bodyHtml, "report");
}
