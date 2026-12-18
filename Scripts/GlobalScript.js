// ============================================
// GlobalScript.js - النواة + PWA + Search + Shortcuts
// ============================================

let products = [];
let nextSaleId = 0;
let expenses = [];
let nextExpenseId = 0;
let debts = [];
let nextDebtId = 0;
let purchases = [];
let nextPurchaseId = 0;
let returns = [];
let nextReturnId = 0;
let closings = [];
let nextClosingId = 0;
let customers = [];
let nextCustomerId = 0;
let auditLog = [];
let nextAuditId = 0;

let totalProducts = [
  { name: "بطاطس", count: 15, cost: 10, retailPrice: 15, wholesalePrice: 12 },
  { name: "طماطم", count: 25, cost: 20, retailPrice: 30, wholesalePrice: 25 }
];
let nextProductId = 0;

// ===== Theme =====
function applyGlobalTheme() {
  let theme = localStorage.getItem("theme");
  if (theme === "dark") document.body.classList.add("dark-theme");
  else document.body.classList.remove("dark-theme");
}
window.addEventListener("pageshow", applyGlobalTheme);
window.addEventListener("DOMContentLoaded", applyGlobalTheme);

// ===== PWA Setup =====
function setupPWA() {
  if (!document.querySelector('link[rel="manifest"]')) {
    let link = document.createElement("link");
    link.rel = "manifest";
    link.href = "manifest.json";
    document.head.appendChild(link);
  }
  if (!document.querySelector('meta[name="theme-color"]')) {
    let meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = "#2563EB";
    document.head.appendChild(meta);
  }
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function() {
      navigator.serviceWorker.register("sw.js").catch(function() {});
    });
  }
}
setupPWA();

// ===== Toast =====
function showToast(message, type) {
  type = type || "info";
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    document.body.appendChild(container);
  }
  let toast = document.createElement("div");
  toast.className = "toast toast-" + type;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(function() { toast.classList.add("show"); }, 10);
  setTimeout(function() {
    toast.classList.remove("show");
    setTimeout(function() { toast.remove(); }, 300);
  }, 3000);
}

// ===== Confirm =====
function showConfirm(message, onYes, onNo) {
  let overlay = document.createElement("div");
  overlay.className = "confirm-overlay";
  overlay.innerHTML =
    '<div class="confirm-box">' +
      '<p></p>' +
      '<div class="confirm-buttons">' +
        '<button class="btn-cancel"></button>' +
        '<button class="btn-confirm"></button>' +
      '</div>' +
    '</div>';
  overlay.querySelector("p").textContent = (message === null || message === undefined) ? "" : String(message);
  overlay.querySelector(".btn-cancel").textContent = t("btn_cancel");
  overlay.querySelector(".btn-confirm").textContent = t("btn_confirm");
  document.body.appendChild(overlay);

  let finish = function(confirmed) {
    overlay.remove();
    if (confirmed) { if (onYes) onYes(); }
    else if (typeof onNo === "function") onNo();
  };

  overlay.querySelector(".btn-confirm").addEventListener("click", function() { finish(true); });
  overlay.querySelector(".btn-cancel").addEventListener("click", function() { finish(false); });
  overlay._cancel = function() { finish(false); };
}

// ===== Print Helpers =====
function setPrintPageSize(mode) {
  let existing = document.getElementById("print-page-style");
  if (existing) existing.remove();

  let style = document.createElement("style");
  style.id = "print-page-style";

  if (mode === "receipt") {
    style.textContent = "@page { size: 80mm 297mm; margin: 2mm; }";
  } else {
    style.textContent = "@page { size: A4 portrait; margin: 12mm; }";
  }
  document.head.appendChild(style);
}

function printHtml(title, bodyHtml, mode) {
  mode = mode || "report";
  setPrintPageSize(mode);

  let area = document.getElementById("print-area");
  if (!area) {
    area = document.createElement("div");
    area.id = "print-area";
    document.body.appendChild(area);
  }

  if (mode === "receipt") {
    area.innerHTML = bodyHtml;
  } else {
    area.innerHTML =
      '<div class="report-doc">' +
        '<div class="rep-header">' +
          '<h1>' + escapePrint(title) + '</h1>' +
          '<div class="rep-date">' + new Date().toLocaleString(getLocale()) + '</div>' +
        '</div>' +
        bodyHtml +
        '<div class="rep-footer">' + escapePrint(t("print_footer")) + '</div>' +
      '</div>';
  }

  window.print();
}

function escapePrint(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatNumber(value, options) {
  let n = Number(value);
  if (!isFinite(n)) n = 0;
  let locale = (typeof getLocale === "function") ? getLocale() : undefined;
  try {
    return options ? n.toLocaleString(locale, options) : n.toLocaleString(locale);
  } catch (e) {
    return String(n);
  }
}

// ===== Date Helpers =====
function getLocalDateStr(isoString) {
  if (!isoString) return "";
  let d = new Date(isoString);
  let y = d.getFullYear();
  let m = String(d.getMonth() + 1).padStart(2, "0");
  let day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}

function getTodayStr() {
  let d = new Date();
  let y = d.getFullYear();
  let m = String(d.getMonth() + 1).padStart(2, "0");
  let day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}

function formatDateShort(iso) {
  if (!iso) return "-";
  let d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  return d.getDate() + "/" + (d.getMonth() + 1) + "/" + d.getFullYear();
}

function formatDateTimeShort(iso) {
  if (!iso) return "-";
  let d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  let date = d.getDate() + "/" + (d.getMonth() + 1) + "/" + d.getFullYear();
  let hh = String(d.getHours()).padStart(2, "0");
  let mm = String(d.getMinutes()).padStart(2, "0");
  return date + " " + hh + ":" + mm;
}

// ===== Search Helpers =====
function searchForName(arr, Name) {
  for (let i = 0; i < arr.length; i++) if (arr[i].name === Name) return true;
  return false;
}
function searchForCost(arr, Name) {
  for (let i = 0; i < arr.length; i++) if (arr[i].name === Name) return Number(arr[i].cost) || 0;
  return 0;
}
function searchForRetailPrice(arr, Name) {
  for (let i = 0; i < arr.length; i++) if (arr[i].name === Name) return Number(arr[i].retailPrice) || Number(arr[i].cost) * 1.5;
  return 0;
}
function searchForWholesalePrice(arr, Name) {
  for (let i = 0; i < arr.length; i++) if (arr[i].name === Name) return Number(arr[i].wholesalePrice) || Number(arr[i].cost) * 1.2;
  return 0;
}
function searchForCount(arr, Name) {
  for (let i = 0; i < arr.length; i++) if (arr[i].name === Name) return Number(arr[i].count) || 0;
  return 0;
}

// ===== Stock =====
function decreaseCount(arr, name, amount) {
  for (let i = 0; i < arr.length; i++) {
    if (arr[i].name === name) {
      arr[i].count = (Number(arr[i].count) || 0) - (Number(amount) || 0);
      return true;
    }
  }
  return false;
}
function increaseCount(arr, name, amount) {
  for (let i = 0; i < arr.length; i++) {
    if (arr[i].name === name) {
      arr[i].count = (Number(arr[i].count) || 0) + (Number(amount) || 0);
      return true;
    }
  }
  return false;
}

function sendAlert(id, message) {
  let element = document.getElementById(id);
  if (element) element.textContent = message;
}

// ===== Stats =====
function getTotalExpenses() {
  let total = 0;
  for (let i = 0; i < expenses.length; i++) total += Number(expenses[i].amount) || 0;
  return total;
}

function getUnpaidDebts() {
  let total = 0;
  for (let i = 0; i < debts.length; i++) {
    if (!debts[i].paid) total += Number(debts[i].amount) || 0;
  }
  return total;
}

function getLowStockCount() {
  let count = 0;
  for (let i = 0; i < totalProducts.length; i++) {
    if ((Number(totalProducts[i].count) || 0) <= 5) count++;
  }
  return count;
}

function getUnpaidDebtsCount() {
  let count = 0;
  for (let i = 0; i < debts.length; i++) {
    if (!debts[i].paid) count++;
  }
  return count;
}

// ===== Discounts =====
function calculateDiscount(subtotal, discountType, discountValue) {
  subtotal = Number(subtotal) || 0;
  let value = Number(discountValue) || 0;
  let discountAmount = 0;

  if (discountType === "percent") {
    if (value < 0) value = 0;
    if (value > 100) value = 100;
    discountAmount = subtotal * value / 100;
  } else if (discountType === "fixed") {
    if (value < 0) value = 0;
    if (value > subtotal) value = subtotal;
    discountAmount = value;
  }

  discountAmount = Math.round(discountAmount * 100) / 100;
  let total = Math.round((subtotal - discountAmount) * 100) / 100;
  return { discountAmount: discountAmount, total: total };
}

function getSaleSubtotal(sale) {
  if (!sale) return 0;
  if (sale.subtotal !== undefined && sale.subtotal !== null && isFinite(Number(sale.subtotal))) {
    return Number(sale.subtotal);
  }
  return Number(sale.total) || 0;
}

function getSaleDiscount(sale) {
  if (!sale) return 0;
  if (sale.discountAmount !== undefined && sale.discountAmount !== null && isFinite(Number(sale.discountAmount))) {
    return Number(sale.discountAmount);
  }
  return 0;
}

function getGrossProfit() {
  let gross = 0;
  for (let i = 0; i < products.length; i++) {
    let sale = products[i];
    let num = Number(sale.num) || 0;
    let itemCost = (sale.cost !== undefined && sale.cost !== null && isFinite(Number(sale.cost)))
      ? Number(sale.cost)
      : (searchForCost(totalProducts, sale.name) || 0);
    let hasDiscountMeta = (sale.subtotal !== undefined && sale.subtotal !== null) ||
      (sale.discountType !== undefined && sale.discountType !== null) ||
      (sale.discountAmount !== undefined && sale.discountAmount !== null);
    let revenue;
    if (hasDiscountMeta && sale.total !== undefined && sale.total !== null && isFinite(Number(sale.total))) {
      revenue = Number(sale.total);
    } else if (sale.price !== undefined && sale.price !== null && isFinite(Number(sale.price))) {
      revenue = Number(sale.price) * num;
    } else {
      revenue = Number(sale.total) || 0;
    }
    let profit = revenue - itemCost * num;
    if (isFinite(profit)) gross += profit;
  }
  return gross;
}

function getNetProfit() {
  return getGrossProfit() - getTotalExpenses();
}

// ===== Debt Actions =====
function markDebtPaid(debtId) {
  for (let i = 0; i < debts.length; i++) {
    if (debts[i].id === debtId) {
      debts[i].paid = true;
      debts[i].paidDate = new Date().toISOString();
      return true;
    }
  }
  return false;
}

// ===== Customers Helpers =====
function findCustomerById(id) {
  if (id === null || id === undefined) return null;
  for (let i = 0; i < customers.length; i++) {
    if (customers[i].id === Number(id)) return customers[i];
  }
  return null;
}

function findCustomerByName(name) {
  if (!name) return null;
  let target = String(name).trim().toLowerCase();
  for (let i = 0; i < customers.length; i++) {
    if (String(customers[i].name || "").trim().toLowerCase() === target) return customers[i];
  }
  return null;
}

function findCustomerForDebt(debt) {
  if (!debt) return null;
  if (debt.customerId !== null && debt.customerId !== undefined) {
    let byId = findCustomerById(debt.customerId);
    if (byId) return byId;
  }
  return findCustomerByName(debt.customer);
}

function isValidPhone(phone) {
  let raw = String(phone || "").trim();
  if (!raw) return true;
  if (!/^[0-9+\-\s()]+$/.test(raw)) return false;
  let digits = raw.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

function isDuplicateCustomerName(name, excludeId) {
  let target = String(name || "").trim().toLowerCase();
  if (!target) return false;
  for (let i = 0; i < customers.length; i++) {
    let c = customers[i];
    if (excludeId !== null && excludeId !== undefined && Number(c.id) === Number(excludeId)) continue;
    if (String(c.name || "").trim().toLowerCase() === target) return true;
  }
  return false;
}

function renameProductReferences(oldName, newName) {
  if (!oldName || !newName || oldName === newName) return;
  for (let i = 0; i < products.length; i++) {
    if (products[i] && products[i].name === oldName) products[i].name = newName;
  }
  for (let i = 0; i < purchases.length; i++) {
    if (purchases[i] && purchases[i].productName === oldName) purchases[i].productName = newName;
  }
  for (let i = 0; i < returns.length; i++) {
    if (returns[i] && returns[i].productName === oldName) returns[i].productName = newName;
  }
}

function hasProductSales(productName) {
  for (let i = 0; i < products.length; i++) {
    if (products[i] && products[i].name === productName) return true;
  }
  for (let i = 0; i < returns.length; i++) {
    if (returns[i] && returns[i].productName === productName) return true;
  }
  return false;
}

// ===== WhatsApp Helpers =====
function normalizePhoneForWhatsApp(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.indexOf("00") === 0) digits = digits.slice(2);
  let countryCode = "20";
  try {
    let savedCode = String(localStorage.getItem("countryCode") || "").replace(/\D/g, "");
    if (savedCode) countryCode = savedCode;
  } catch (e) {}
  if (digits.charAt(0) === "0") digits = countryCode + digits.slice(1);
  return digits;
}

function buildWhatsAppLink(phone, amount, storeName) {
  let number = normalizePhoneForWhatsApp(phone);
  if (!number) return "";
  let store = storeName || localStorage.getItem("storeName") || t("app_name");
  let msg = t("wa_message", {
    amount: Number(amount) || 0,
    currency: t("currency_" + getCurrencyCode()),
    store: store
  });
  return "https://wa.me/" + number + "?text=" + encodeURIComponent(msg);
}

// ===== Restock =====
function addPurchase(productName, qty, unitCost, supplier, note) {
  let product = null;
  for (let i = 0; i < totalProducts.length; i++) {
    if (totalProducts[i].name === productName) { product = totalProducts[i]; break; }
  }
  if (!product) return false;

  qty = Number(qty);
  unitCost = Number(unitCost);
  if (!Number.isFinite(qty) || qty <= 0) return false;
  if (!Number.isFinite(unitCost) || unitCost < 0) return false;

  let oldCount = Number(product.count);
  if (!Number.isFinite(oldCount) || oldCount < 0) oldCount = 0;
  let oldCost = Number(product.cost);
  if (!Number.isFinite(oldCost) || oldCost < 0) oldCost = 0;

  let oldTotal = oldCount * oldCost;
  let newTotal = oldTotal + qty * unitCost;
  let newCount = oldCount + qty;
  product.cost = newCount > 0 ? Math.round((newTotal / newCount) * 100) / 100 : unitCost;
  product.count = newCount;

  purchases.push({
    id: ++nextPurchaseId,
    productName: productName,
    qty: qty,
    unitCost: unitCost,
    total: Math.round(qty * unitCost * 100) / 100,
    supplier: supplier || "",
    note: note || "",
    date: new Date().toISOString()
  });

  return true;
}

// ===== Return Sale =====
let lastReturnError = "";

function addDebtRefundForSale(sale, debt, amount) {
  let refund = Math.abs(Number(amount) || 0);
  if (refund <= 0) return;
  let nowIso = new Date().toISOString();
  debts.push({
    id: ++nextDebtId,
    saleId: sale.id,
    customerId: (debt.customerId !== null && debt.customerId !== undefined) ? debt.customerId : (sale.customerId !== undefined ? sale.customerId : null),
    customer: debt.customer || sale.customer || "",
    amount: -refund,
    date: nowIso,
    paid: true,
    paidDate: nowIso,
    refund: true
  });
}

function returnSaleById(saleId, qty) {
  lastReturnError = "";
  let saleIdx = -1;
  for (let i = 0; i < products.length; i++) {
    if (products[i].id === saleId) { saleIdx = i; break; }
  }
  if (saleIdx === -1) { lastReturnError = "sale_not_found"; return false; }

  let sale = products[saleIdx];
  let oldNum = Number(sale.num) || 0;
  qty = Number(qty) || 0;
  if (qty <= 0 || qty > oldNum || oldNum <= 0) { lastReturnError = "invalid_qty"; return false; }

  let oldTotal = Number(sale.total) || 0;
  let unitRefund = oldTotal / oldNum;
  let refundAmount = Math.round(unitRefund * qty * 100) / 100;

  if (!increaseCount(totalProducts, sale.name, qty)) {
    lastReturnError = "product_not_found";
    if (typeof showToast === "function" && typeof t === "function") {
      showToast(t("return_product_not_found"), "error");
    }
    return false;
  }

  returns.push({
    id: ++nextReturnId,
    saleId: sale.id,
    productName: sale.name,
    qty: qty,
    amount: refundAmount,
    wasCredit: sale.payment === "credit",
    originalSaleDate: sale.date || null,
    date: new Date().toISOString()
  });

  if (qty === oldNum) {
    if (sale.payment === "credit") {
      let debtCount = debts.length;
      for (let i = debtCount - 1; i >= 0; i--) {
        if (debts[i].saleId === sale.id && !debts[i].refund) {
          if (debts[i].paid) {
            addDebtRefundForSale(sale, debts[i], refundAmount);
          } else {
            debts.splice(i, 1);
          }
        }
      }
    }
    products.splice(saleIdx, 1);
  } else {
    let newNum = oldNum - qty;
    let newTotal = Math.round(unitRefund * newNum * 100) / 100;
    sale.num = newNum;
    sale.total = newTotal;

    let price = (sale.price !== undefined && sale.price !== null) ? Number(sale.price) : unitRefund;
    let newSubtotal = Math.round(price * newNum * 100) / 100;
    if (sale.subtotal !== undefined || sale.discountType || sale.discountAmount !== undefined) {
      sale.subtotal = newSubtotal;
      sale.discountAmount = Math.round((newSubtotal - newTotal) * 100) / 100;
      if (sale.discountAmount < 0) sale.discountAmount = 0;
    }

    if (sale.payment === "credit") {
      let debtCount = debts.length;
      for (let i = 0; i < debtCount; i++) {
        if (debts[i].saleId === sale.id && !debts[i].refund) {
          if (debts[i].paid) {
            addDebtRefundForSale(sale, debts[i], refundAmount);
          } else {
            debts[i].amount = newTotal;
          }
        }
      }
    }
  }

  return true;
}

function findSaleById(saleId) {
  for (let i = 0; i < products.length; i++) {
    if (products[i].id === saleId) return products[i];
  }
  return null;
}

function getDebtForSale(saleId) {
  for (let i = 0; i < debts.length; i++) {
    if (debts[i] && debts[i].saleId === saleId && !debts[i].refund) return debts[i];
  }
  return null;
}

// حذف عملية بيع = تسجيل مرتجع كامل تلقائيًا (حتى يظهر في returns وتقرير Z)
function deleteSaleById(saleId) {
  let sale = findSaleById(saleId);
  if (!sale) return false;
  let num = Number(sale.num) || 0;
  if (num <= 0) return false;
  return returnSaleById(saleId, num);
}

// ===== Shared Return Dialog =====
function openReturnSaleDialog(saleId, onDone) {
  let sale = findSaleById(saleId);
  if (!sale) return;

  let overlay = document.createElement("div");
  overlay.className = "confirm-overlay";
  let saleNumAttr = escapeAttr(Number(sale.num) || 0);
  overlay.innerHTML =
    '<div class="confirm-box">' +
      '<p>' + escapePrint(t("return_from")) + ' <strong>' + escapePrint(sale.name) + '</strong></p>' +
      '<p style="font-size:13px; color: var(--text-muted); margin-bottom:12px;">' +
        escapePrint(t("return_sold_info", { num: sale.num, total: sale.total, currency: t("currency_" + getCurrencyCode()) })) +
      '</p>' +
      '<label style="display:block; margin-bottom:6px; font-size:13px;">' + escapePrint(t("return_qty_label")) + '</label>' +
      '<input type="number" id="returnQtyInput" class="nameArea" value="' + saleNumAttr + '" min="1" max="' + saleNumAttr + '" style="margin-bottom:16px;">' +
      '<div class="confirm-buttons">' +
        '<button class="btn-cancel">' + escapePrint(t("btn_cancel")) + '</button>' +
        '<button class="btn-confirm">' + escapePrint(t("btn_confirm_return")) + '</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(overlay);

  overlay.querySelector(".btn-confirm").addEventListener("click", function() {
    let qty = Number(overlay.querySelector("#returnQtyInput").value);
    overlay.remove();
    if (!Number.isFinite(qty) || qty <= 0 || qty > sale.num) {
      showToast(t("toast_invalid_qty"), "error");
      return;
    }
    let saleName = sale.name;
    let refund = (Number(sale.total) || 0) / (Number(sale.num) || 1) * qty;
    if (returnSaleById(sale.id, qty)) {
      let saved = (typeof saveAll === "function") ? saveAll() : true;
      if (!saved) {
        if (typeof loadAll === "function") loadAll();
        if (onDone) onDone();
        else if (typeof loadProducts === "function") loadProducts();
        return;
      }
      addAudit("sale_return", t("audit_d_sale_return", {
        product: saleName,
        num: qty,
        amount: Math.round(refund * 100) / 100,
        currency: t("currency_" + getCurrencyCode()),
        saleId: sale.id
      }));
      showToast(t("toast_return_recorded"), "success");
      if (onDone) onDone();
    } else if (lastReturnError !== "product_not_found") {
      showToast(t("toast_return_failed"), "error");
    }
  });
  overlay.querySelector(".btn-cancel").addEventListener("click", function() {
    overlay.remove();
  });
}

// ===== Receipt (80mm) — shared =====
function buildReceiptHtml(sale) {
  let storeName = localStorage.getItem("storeName") || t("app_name");
  let typeLabel = (sale.type === "wholesale") ? t("sale_type_label_wholesale") : t("sale_type_label_retail");
  let payLabel = (sale.payment === "credit") ? t("payment_label_credit") : t("payment_label_cash");
  let currency = t("currency_" + getCurrencyCode());

  let d = new Date(sale.date);
  let dateStr = isNaN(d.getTime()) ? "-" : d.toLocaleDateString(getLocale());
  let timeStr = isNaN(d.getTime()) ? "" : d.toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" });

  let customerRow = "";
  if (sale.customer) {
    customerRow =
      '<div class="th-row">' +
        '<span>' + t("receipt_customer") + '</span>' +
        '<span>' + escapePrint(sale.customer) + '</span>' +
      '</div>';
  }

  let subtotal = getSaleSubtotal(sale);
  let discountAmount = getSaleDiscount(sale);
  let total = Number(sale.total) || 0;
  let unitPrice = (sale.price !== undefined && sale.price !== null)
    ? Number(sale.price)
    : (Number(sale.num) ? (Number(sale.total) || 0) / Number(sale.num) : 0);

  return (
    '<div class="thermal-doc">' +
      '<div class="th-shop">' + escapePrint(storeName) + '</div>' +
      '<div class="th-doc-type">' + escapePrint(t("receipt_title")) + '</div>' +
      '<div class="th-invoice">#' + escapePrint(sale.id) + '</div>' +
      '<div class="th-sep"></div>' +
      '<div class="th-row"><span>' + escapePrint(t("receipt_date")) + '</span><span>' + escapePrint(dateStr) + ' - ' + escapePrint(timeStr) + '</span></div>' +
      customerRow +
      '<div class="th-sep"></div>' +
      '<div class="th-item-name">' + escapePrint(sale.name) + ' (' + escapePrint(typeLabel) + ')</div>' +
      '<div class="th-item-calc">' +
        escapePrint(sale.num) + ' × ' + unitPrice.toFixed(2) + ' = ' + subtotal.toFixed(2) + ' ' + escapePrint(currency) +
      '</div>' +
      '<div class="th-sep"></div>' +
      '<div class="th-row"><span>' + escapePrint(t("receipt_subtotal")) + '</span><span>' + subtotal.toFixed(2) + ' ' + escapePrint(currency) + '</span></div>' +
      '<div class="th-row"><span>' + escapePrint(t("receipt_discount")) + '</span><span>' + discountAmount.toFixed(2) + ' ' + escapePrint(currency) + '</span></div>' +
      '<div class="th-total-row"><span>' + escapePrint(t("receipt_total")) + '</span><span>' + total.toFixed(2) + ' ' + escapePrint(currency) + '</span></div>' +
      '<div class="th-row"><span>' + escapePrint(t("receipt_payment_method")) + '</span><span>' + escapePrint(payLabel) + '</span></div>' +
      '<div class="th-sep"></div>' +
      '<div class="th-thanks">' + escapePrint(t("receipt_thanks")) + '</div>' +
      '<div class="th-thanks-sub">' + escapePrint(t("receipt_thanks_sub")) + '</div>' +
    '</div>'
  );
}

function printReceiptById(saleId) {
  let sale = findSaleById(saleId);
  if (!sale) { showToast(t("sale_not_found"), "error"); return; }
  printHtml("", buildReceiptHtml(sale), "receipt");
}

// ===== Day Summary for Closing =====
function getDaySummary(dateStr) {
  let s = {
    salesCash: 0,
    salesCredit: 0,
    discounts: 0,
    collections: 0,
    returnsCash: 0,
    returnsCredit: 0,
    expenses: 0
  };

  for (let i = 0; i < products.length; i++) {
    let sale = products[i];
    if (getLocalDateStr(sale.date) === dateStr) {
      if (sale.payment === "credit") s.salesCredit += Number(sale.total) || 0;
      else s.salesCash += Number(sale.total) || 0;
      s.discounts += getSaleDiscount(sale);
    }
  }

  for (let i = 0; i < debts.length; i++) {
    let d = debts[i];
    if (d.paid && d.paidDate && getLocalDateStr(d.paidDate) === dateStr) {
      s.collections += Number(d.amount) || 0;
    }
  }

  for (let i = 0; i < returns.length; i++) {
    let r = returns[i];
    if (getLocalDateStr(r.date) !== dateStr) continue;
    let originalDate = r.originalSaleDate || null;
    if (!originalDate && r.saleId !== undefined && r.saleId !== null) {
      for (let j = 0; j < products.length; j++) {
        if (products[j].id === r.saleId) { originalDate = products[j].date; break; }
      }
    }
    // مرتجع لبيع في نفس اليوم: البيع أصلاً مخفّض/محذوف من products فلا يُخصم مرة ثانية
    if (originalDate && getLocalDateStr(originalDate) === dateStr) continue;
    if (r.wasCredit) s.returnsCredit += Number(r.amount) || 0;
    else s.returnsCash += Number(r.amount) || 0;
  }

  for (let i = 0; i < expenses.length; i++) {
    let e = expenses[i];
    if (getLocalDateStr(e.date) === dateStr) s.expenses += Number(e.amount) || 0;
  }

  return s;
}

// ===== CSV Export =====
function csvEscape(value) {
  let s = (value === null || value === undefined) ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (s.indexOf('"') !== -1 || s.indexOf(",") !== -1 || s.indexOf("\n") !== -1 || s.indexOf("\r") !== -1) {
    s = '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function buildCSV(rows, headersMap) {
  rows = rows || [];
  let columns = [];
  if (headersMap) {
    columns = Object.keys(headersMap);
  } else if (rows.length > 0) {
    columns = Object.keys(rows[0]);
  }

  let lines = [];
  let headerCells = [];
  for (let i = 0; i < columns.length; i++) {
    let key = columns[i];
    headerCells.push(csvEscape(headersMap ? headersMap[key] : key));
  }
  lines.push(headerCells.join(","));

  for (let i = 0; i < rows.length; i++) {
    let cells = [];
    for (let j = 0; j < columns.length; j++) {
      cells.push(csvEscape(rows[i][columns[j]]));
    }
    lines.push(cells.join(","));
  }

  return "\uFEFF" + lines.join("\r\n");
}

function toCSVDownload(filename, rows, headersMap) {
  let csv = buildCSV(rows, headersMap);
  let blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  let url = URL.createObjectURL(blob);
  let a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
}

// ===== Audit Log =====
function addAudit(action, details) {
  let prevNextAuditId = nextAuditId;
  let entry = {
    id: ++nextAuditId,
    date: new Date().toISOString(),
    action: action,
    details: details || ""
  };
  let prevAuditRaw = null;
  let hadAudit = false;
  try {
    prevAuditRaw = localStorage.getItem("auditLog");
    hadAudit = prevAuditRaw !== null;
  } catch (e) {}
  auditLog.push(entry);

  let ok = true;
  if (typeof safeSetItem === "function") {
    ok = safeSetItem("auditLog", JSON.stringify(auditLog), true);
    if (ok) ok = safeSetItem("nextAuditId", JSON.stringify(nextAuditId), true);
  } else {
    try {
      localStorage.setItem("auditLog", JSON.stringify(auditLog));
      localStorage.setItem("nextAuditId", JSON.stringify(nextAuditId));
    } catch (e) {
      ok = false;
      console.error("Failed to persist audit log", e);
    }
  }

  if (!ok) {
    auditLog.pop();
    nextAuditId = prevNextAuditId;
    try {
      if (hadAudit) localStorage.setItem("auditLog", prevAuditRaw);
      else localStorage.removeItem("auditLog");
    } catch (e) {
      console.error("Failed to rollback audit log", e);
    }
    if (typeof showToast === "function" && typeof t === "function") {
      showToast(t("storage_full_warning"), "error");
    }
    return false;
  }
  return true;
}

// ===== PIN Lock =====
function showPinLockOverlay() {
  if (document.getElementById("pin-lock-overlay")) return;
  let overlay = document.createElement("div");
  overlay.id = "pin-lock-overlay";
  overlay.className = "pin-lock-overlay";
  overlay.innerHTML =
    '<div class="pin-lock-box">' +
      '<div class="pin-lock-icon">🔒</div>' +
      '<h2 data-i18n="pin_lock_title">' + escapePrint(t("pin_lock_title")) + '</h2>' +
      '<p data-i18n="pin_lock_desc">' + escapePrint(t("pin_lock_desc")) + '</p>' +
      '<input type="password" id="pinLockInput" class="nameArea" inputmode="numeric" maxlength="6" autocomplete="off" data-i18n-placeholder="pin_lock_placeholder" placeholder="' + escapeAttr(t("pin_lock_placeholder")) + '">' +
      '<p id="pinLockError" class="pin-lock-error"></p>' +
      '<button class="submitBtn" id="pinUnlockBtn" data-i18n="pin_unlock_btn">' + escapePrint(t("pin_unlock_btn")) + '</button>' +
    '</div>';
  document.body.appendChild(overlay);

  let input = document.getElementById("pinLockInput");
  let err = document.getElementById("pinLockError");

  function tryUnlock() {
    let saved = localStorage.getItem("pin") || "";
    if (input.value === saved && saved !== "") {
      sessionStorage.setItem("pinUnlocked", "1");
      overlay.remove();
    } else {
      err.textContent = t("pin_wrong");
      input.value = "";
      input.focus();
    }
  }

  document.getElementById("pinUnlockBtn").addEventListener("click", tryUnlock);
  input.addEventListener("keydown", function(e) {
    if (e.key === "Enter") { e.preventDefault(); tryUnlock(); }
  });
  setTimeout(function() { input.focus(); }, 60);
}

function checkPinLock() {
  if (typeof location !== "undefined" && /\/tests\/test\.html$/i.test(location.pathname)) return;
  let pin = localStorage.getItem("pin");
  if (!pin) return;
  if (sessionStorage.getItem("pinUnlocked") === "1") return;
  showPinLockOverlay();
}

window.addEventListener("DOMContentLoaded", checkPinLock);
window.addEventListener("pageshow", checkPinLock);

// ===== Barcode (Code128B → SVG) =====
var CODE128_PATTERNS = [
  "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213",
  "221312","231212","112232","122132","122231","113222","123122","123221","223211","221132",
  "221231","213212","223112","312131","311222","321122","321221","312212","322112","322211",
  "212123","212321","232121","111323","131123","131321","112313","132113","132311","211313",
  "231113","231311","112133","112331","132131","113123","113321","133121","313121","211331",
  "231131","213113","213311","213131","311123","311321","331121","312113","312311","332111",
  "314111","221411","431111","111224","111422","121124","121421","141122","141221","112214",
  "112412","122114","122411","142112","142211","241211","221114","413111","241112","134111",
  "111242","121142","121241","114212","124112","124211","411212","421112","421211","212141",
  "214121","412121","111143","111341","131141","114113","114311","411113","411311","113141",
  "114131","311141","411131","211412","211214","211232","2331112"
];

function sanitizeBarcodeText(text) {
  let s = String(text || "");
  let out = "";
  for (let i = 0; i < s.length; i++) {
    let code = s.charCodeAt(i);
    if (code >= 32 && code <= 126) out += s.charAt(i);
  }
  return out;
}

function generateBarcodeSVG(text) {
  let clean = sanitizeBarcodeText(text);
  if (!clean) return "";

  let values = [104]; // Start B
  for (let i = 0; i < clean.length; i++) {
    values.push(clean.charCodeAt(i) - 32);
  }
  let checksum = 104;
  for (let i = 0; i < clean.length; i++) {
    checksum += (i + 1) * (clean.charCodeAt(i) - 32);
  }
  values.push(checksum % 103);
  values.push(106); // Stop

  let moduleW = 2;
  let barH = 60;
  let quiet = 10;
  let x = quiet;
  let bars = "";
  for (let v = 0; v < values.length; v++) {
    let pattern = CODE128_PATTERNS[values[v]];
    if (!pattern) continue;
    for (let j = 0; j < pattern.length; j++) {
      let w = Number(pattern.charAt(j)) * moduleW;
      if (j % 2 === 0) {
        bars += '<rect x="' + x + '" y="4" width="' + w + '" height="' + barH + '" fill="#000"/>';
      }
      x += w;
    }
  }
  let totalW = x + quiet;
  let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + totalW + ' 88" width="' + totalW + '" height="88" class="barcode-svg">' +
      '<rect x="0" y="0" width="' + totalW + '" height="88" fill="#fff"/>' +
      bars +
      '<text x="' + (totalW / 2) + '" y="80" text-anchor="middle" font-family="monospace" font-size="10" fill="#000">' + escapePrint(clean) + '</text>' +
    '</svg>';
  return svg;
}

// TODO: قارئ باركود بالكاميرا غير منفذ حالياً (يحتاج جهاز/كاميرا) — راجع REPORT.md
// TODO: تغليف التطبيق كـ EXE / APK مؤجل (يحتاج Capacitor/Electron أو ما شابه) — راجع REPORT.md

// تصدير PDF محلي للفاتورة الحرارية 80mm (jsPDF + html2canvas من Scripts/lib/)
function generateThermalPDF(html, filename) {
  let jsPDFCtor = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
  let h2c = window.html2canvas || (typeof html2canvas === "function" ? html2canvas : null);
  if (typeof jsPDFCtor !== "function" || typeof h2c !== "function") {
    showToast(t("pdf_lib_missing"), "error");
    return;
  }

  let holder = document.createElement("div");
  holder.className = "thermal-pdf-holder";
  holder.style.position = "fixed";
  holder.style.left = "-10000px";
  holder.style.top = "0";
  holder.style.width = "76mm";
  holder.style.background = "#ffffff";

  function removeHolder() {
    if (holder && holder.parentNode) holder.parentNode.removeChild(holder);
    else if (holder && typeof holder.remove === "function") holder.remove();
  }

  try {
    holder.innerHTML = html;
    document.body.appendChild(holder);

    let target = holder.querySelector(".thermal-doc") || holder;
    showToast(t("pdf_generating"), "info");

    Promise.resolve().then(function() {
      return h2c(target, { scale: 2, backgroundColor: "#ffffff", useCORS: false });
    }).then(function(canvas) {
      try {
        let imgData = canvas.toDataURL("image/jpeg", 0.95);
        let pdfW = 80;
        let imgW = Number(canvas.width) || 1;
        let imgH = Number(canvas.height) || 1;
        let pdfH = (imgH * pdfW) / imgW;
        let margin = 2;
        let maxW = pdfW - margin * 2;
        let maxH = pdfH - margin * 2;
        let scale = Math.min(maxW / imgW, maxH / imgH);
        let drawW = imgW * scale;
        let drawH = imgH * scale;
        let dx = (pdfW - drawW) / 2;
        let dy = (pdfH - drawH) / 2;
        let pdf = new jsPDFCtor({ unit: "mm", format: [pdfW, pdfH], orientation: "portrait" });
        pdf.addImage(imgData, "JPEG", dx, dy, drawW, drawH);
        pdf.save(filename || "thermal.pdf");
        showToast(t("pdf_saved"), "success");
      } catch (err) {
        console.error("Thermal PDF failed", err);
        showToast(t("pdf_failed"), "error");
      } finally {
        removeHolder();
      }
    }).catch(function(err) {
      console.error("Thermal PDF failed", err);
      removeHolder();
      showToast(t("pdf_failed"), "error");
    });
  } catch (err) {
    console.error("Thermal PDF failed", err);
    removeHolder();
    showToast(t("pdf_failed"), "error");
  }
}

// ============================================
// SIDEBAR BADGES
// ============================================
function removeExistingBadge(el) {
  let existing = el.querySelector(".sidebar-badge");
  if (existing) existing.remove();
}

function updateSidebarBadges() {
  let sidebar = document.querySelector(".sidebar");
  if (!sidebar) return;

  let productsLink = sidebar.querySelector('a[href="productsAdjustMenu.html"]');
  if (productsLink) {
    removeExistingBadge(productsLink);
    let low = getLowStockCount();
    if (low > 0) {
      let badge = document.createElement("span");
      badge.className = "sidebar-badge badge-danger";
      badge.textContent = low;
      badge.title = t("badge_low_stock_title", { count: low });
      productsLink.appendChild(badge);
    }
  }

  let debtsLink = sidebar.querySelector('a[href="debts.html"]');
  if (debtsLink) {
    removeExistingBadge(debtsLink);
    let unpaid = getUnpaidDebtsCount();
    if (unpaid > 0) {
      let badge = document.createElement("span");
      badge.className = "sidebar-badge badge-warn";
      badge.textContent = unpaid;
      badge.title = t("badge_debt_title", { count: unpaid });
      debtsLink.appendChild(badge);
    }
  }
}

// ============================================
// SIDEBAR SEARCH BUTTON
// ============================================
function addSearchButtonToSidebar() {
  let sidebar = document.querySelector(".sidebar");
  if (!sidebar) return;
  let existing = sidebar.querySelector(".sidebar-search-btn");
  if (existing) {
    let span = existing.querySelector("span");
    if (span) span.textContent = t("search_quick");
    return;
  }

  let btn = document.createElement("button");
  btn.className = "sidebar-search-btn";
  btn.innerHTML =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
      '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>' +
    '</svg>' +
    '<span>' + t("search_quick") + '</span>' +
    '<kbd>Ctrl+K</kbd>';
  btn.addEventListener("click", openGlobalSearch);

  let logo = sidebar.querySelector(".sidebar-logo");
  if (logo) {
    logo.insertAdjacentElement("afterend", btn);
  } else {
    sidebar.insertBefore(btn, sidebar.firstChild);
  }
}

function refreshSidebarChrome() {
  addSearchButtonToSidebar();
  updateSidebarBadges();
  let input = document.getElementById("globalSearchInput");
  if (input) input.placeholder = t("search_placeholder_global");
  if (globalSearchOpen) {
    let gi = document.getElementById("globalSearchInput");
    if (gi) performGlobalSearch(gi.value);
  }
}

// ============================================
// GLOBAL SEARCH (Ctrl+K)
// ============================================
let globalSearchOpen = false;

function setupGlobalSearch() {
  if (document.getElementById("global-search-overlay")) return;

  let overlay = document.createElement("div");
  overlay.id = "global-search-overlay";
  overlay.className = "global-search-overlay";
  overlay.innerHTML =
    '<div class="global-search-box">' +
      '<div class="global-search-input-wrap">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
          '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>' +
        '</svg>' +
        '<input type="text" id="globalSearchInput" class="global-search-input" placeholder="' + escapeAttr(t("search_placeholder_global")) + '">' +
        '<kbd class="global-search-kbd">ESC</kbd>' +
      '</div>' +
      '<div id="globalSearchResults" class="global-search-results"></div>' +
    '</div>';
  document.body.appendChild(overlay);

  overlay.addEventListener("click", function(e) {
    if (e.target === overlay) closeGlobalSearch();
  });

  document.getElementById("globalSearchInput").addEventListener("input", function() {
    performGlobalSearch(this.value);
  });
}

function openGlobalSearch() {
  setupGlobalSearch();
  let overlay = document.getElementById("global-search-overlay");
  overlay.classList.add("open");
  globalSearchOpen = true;
  let input = document.getElementById("globalSearchInput");
  input.placeholder = t("search_placeholder_global");
  input.value = "";
  performGlobalSearch("");
  setTimeout(function() { input.focus(); }, 50);
}

function closeGlobalSearch() {
  let overlay = document.getElementById("global-search-overlay");
  if (overlay) overlay.classList.remove("open");
  globalSearchOpen = false;
}

function performGlobalSearch(query) {
  query = (query || "").trim().toLowerCase();
  let results = document.getElementById("globalSearchResults");
  if (!results) return;
  let currency = t("currency_" + getCurrencyCode());

  if (!query) {
    results.innerHTML = '<div class="global-search-empty">' + escapePrint(t("search_empty_hint")) + '</div>';
    return;
  }

  let html = "";
  let totalFound = 0;

  // Products
  let productMatches = [];
  for (let i = 0; i < totalProducts.length; i++) {
    if (String(totalProducts[i].name || "").toLowerCase().indexOf(query) !== -1) {
      productMatches.push(totalProducts[i]);
    }
  }
  if (productMatches.length > 0) {
    totalFound += productMatches.length;
    html += '<div class="gs-section">';
    html += '<div class="gs-section-title">' + escapePrint(t("search_section_products", { count: productMatches.length })) + '</div>';
    for (let i = 0; i < productMatches.length; i++) {
      let p = productMatches[i];
      html +=
        '<a class="gs-result" href="productsAdjustMenu.html">' +
          '<div class="gs-result-main">' +
            '<div class="gs-result-title">' + escapePrint(p.name) + '</div>' +
            '<div class="gs-result-sub">' + escapePrint(t("search_product_sub", { count: p.count || 0, cost: p.cost || 0, currency: currency })) + '</div>' +
          '</div>' +
          '<span class="gs-tag">' + escapePrint(t("search_tag_product")) + '</span>' +
        '</a>';
    }
    html += '</div>';
  }

  // Sales
  let saleMatches = [];
  for (let i = products.length - 1; i >= 0 && saleMatches.length < 5; i--) {
    if (String(products[i].name || "").toLowerCase().indexOf(query) !== -1) {
      saleMatches.push(products[i]);
    }
  }
  if (saleMatches.length > 0) {
    totalFound += saleMatches.length;
    html += '<div class="gs-section">';
    html += '<div class="gs-section-title">' + escapePrint(t("search_section_sales", { count: saleMatches.length })) + '</div>';
    for (let i = 0; i < saleMatches.length; i++) {
      let s = saleMatches[i];
      let payText = s.payment === "credit" ? t("payment_label_credit") : t("payment_label_cash");
      html +=
        '<a class="gs-result" href="index.html">' +
          '<div class="gs-result-main">' +
            '<div class="gs-result-title">' + escapePrint(s.name) + ' <span class="gs-amount">' + escapePrint(s.total) + ' ' + escapePrint(currency) + '</span></div>' +
            '<div class="gs-result-sub">' + escapePrint(t("search_sale_sub", { num: s.num, payment: payText })) + '</div>' +
          '</div>' +
          '<span class="gs-tag">' + escapePrint(t("search_tag_sale")) + '</span>' +
        '</a>';
    }
    html += '</div>';
  }

  // Debts
  let debtMatches = [];
  for (let i = 0; i < debts.length; i++) {
    if (debts[i].customer && String(debts[i].customer).toLowerCase().indexOf(query) !== -1) {
      debtMatches.push(debts[i]);
    }
  }
  if (debtMatches.length > 0) {
    totalFound += debtMatches.length;
    html += '<div class="gs-section">';
    html += '<div class="gs-section-title">' + escapePrint(t("search_section_debts", { count: debtMatches.length })) + '</div>';
    for (let i = 0; i < debtMatches.length; i++) {
      let d = debtMatches[i];
      html +=
        '<a class="gs-result" href="debts.html">' +
          '<div class="gs-result-main">' +
            '<div class="gs-result-title">' + escapePrint(d.customer) + ' <span class="gs-amount">' + escapePrint(d.amount) + ' ' + escapePrint(currency) + '</span></div>' +
            '<div class="gs-result-sub">' + escapePrint(d.paid ? t("search_debt_status_paid") : t("search_debt_status_unpaid")) + '</div>' +
          '</div>' +
          '<span class="gs-tag">' + escapePrint(t("search_tag_debt")) + '</span>' +
        '</a>';
    }
    html += '</div>';
  }

  // Expenses
  let expenseMatches = [];
  for (let i = 0; i < expenses.length; i++) {
    let cat = String(expenses[i].category || "").toLowerCase();
    let note = String(expenses[i].note || "").toLowerCase();
    if (cat.indexOf(query) !== -1 || note.indexOf(query) !== -1) {
      expenseMatches.push(expenses[i]);
    }
  }
  if (expenseMatches.length > 0) {
    totalFound += expenseMatches.length;
    html += '<div class="gs-section">';
    html += '<div class="gs-section-title">' + escapePrint(t("search_section_expenses", { count: expenseMatches.length })) + '</div>';
    for (let i = 0; i < expenseMatches.length; i++) {
      let e = expenseMatches[i];
      html +=
        '<a class="gs-result" href="expenses.html">' +
          '<div class="gs-result-main">' +
            '<div class="gs-result-title">' + escapePrint(e.category) + ' <span class="gs-amount">' + escapePrint(e.amount) + ' ' + escapePrint(currency) + '</span></div>' +
            '<div class="gs-result-sub">' + escapePrint(e.note || "-") + '</div>' +
          '</div>' +
          '<span class="gs-tag">' + escapePrint(t("search_tag_expense")) + '</span>' +
        '</a>';
    }
    html += '</div>';
  }

  if (totalFound === 0) {
    html = '<div class="global-search-empty">' + escapePrint(t("search_no_results", { q: query })) + '</div>';
  }

  results.innerHTML = html;
}

window.addEventListener("languagechanged", function() {
  refreshSidebarChrome();
});

// فحص خفيف عند بدء لوحة التحكم: Chart.js يجب أن يكون محليًا
function checkChartLibrary() {
  if (typeof document === "undefined") return;
  let isDashboard = (typeof location !== "undefined" && /dashboard\.html$/i.test(location.pathname)) ||
    !!document.getElementById("salesChart");
  if (isDashboard && typeof Chart !== "function") {
    showToast(t("chart_missing_warning"), "error");
  }
}
window.addEventListener("DOMContentLoaded", checkChartLibrary);
window.addEventListener("pageshow", checkChartLibrary);

// ============================================
// GLOBAL KEYBOARD SHORTCUTS
// ============================================
document.addEventListener("keydown", function(e) {
  // Ctrl+K or Cmd+K → Global Search
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    openGlobalSearch();
    return;
  }

  // Escape → close modal/search
  if (e.key === "Escape") {
    if (globalSearchOpen) { closeGlobalSearch(); return; }
    let confirm = document.querySelector(".confirm-overlay");
    if (confirm) {
      if (typeof confirm._cancel === "function") confirm._cancel();
      else confirm.remove();
      return;
    }
  }

  // F2 → context-aware focus
  if (e.key === "F2") {
    e.preventDefault();
    let nameArea = document.getElementById("nameArea");
    if (nameArea) { nameArea.focus(); nameArea.select(); return; }
    let customerSelect = document.getElementById("customerSelect");
    if (customerSelect && customerSelect.style.display !== "none") { customerSelect.focus(); return; }
    let expenseAmount = document.getElementById("expenseAmount");
    if (expenseAmount) { expenseAmount.focus(); return; }
    let firstCell = document.querySelector(".cell-input");
    if (firstCell) { firstCell.focus(); return; }
    let purchaseQty = document.getElementById("purchaseQty");
    if (purchaseQty) { purchaseQty.focus(); return; }
  }
});

// Hook sidebar setup after pageshow
window.addEventListener("pageshow", function() {
  setTimeout(function() {
    addSearchButtonToSidebar();
    updateSidebarBadges();
  }, 60);
});
