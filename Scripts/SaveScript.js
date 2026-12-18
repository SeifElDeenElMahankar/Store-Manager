// ============================================
// SaveScript.js - حفظ/تحميل البيانات + الترحيل
// ============================================

let CURRENT_SCHEMA_VERSION = "3";

function safeSetItem(key, value, silent) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    console.error("localStorage.setItem failed for key: " + key, e);
    if (!silent && typeof showToast === "function" && typeof t === "function") {
      showToast(t("storage_full_warning"), "error");
    }
    return false;
  }
}

function saveAll() {
  let items = [
    ["products", JSON.stringify(products)],
    ["totalProducts", JSON.stringify(totalProducts)],
    ["nextProductId", JSON.stringify(nextProductId)],
    ["nextSaleId", JSON.stringify(nextSaleId)],
    ["expenses", JSON.stringify(expenses)],
    ["nextExpenseId", JSON.stringify(nextExpenseId)],
    ["debts", JSON.stringify(debts)],
    ["nextDebtId", JSON.stringify(nextDebtId)],
    ["purchases", JSON.stringify(purchases)],
    ["nextPurchaseId", JSON.stringify(nextPurchaseId)],
    ["returns", JSON.stringify(returns)],
    ["nextReturnId", JSON.stringify(nextReturnId)],
    ["closings", JSON.stringify(closings)],
    ["nextClosingId", JSON.stringify(nextClosingId)],
    ["customers", JSON.stringify(customers)],
    ["nextCustomerId", JSON.stringify(nextCustomerId)],
    ["auditLog", JSON.stringify(auditLog)],
    ["nextAuditId", JSON.stringify(nextAuditId)],
    ["schema_version", CURRENT_SCHEMA_VERSION]
  ];

  let snapshot = [];
  let failed = [];
  for (let i = 0; i < items.length; i++) {
    let key = items[i][0];
    let prev = null;
    let had = false;
    try {
      prev = localStorage.getItem(key);
      had = prev !== null;
    } catch (e) {
      prev = null;
      had = false;
    }
    snapshot.push({ key: key, prev: prev, had: had });
    if (!safeSetItem(key, items[i][1], true)) {
      failed.push(key);
    }
  }

  if (failed.length > 0) {
    // استرجع القيم السابقة لكل المفاتيح حتى لا تبقى الكتابة جزئية
    for (let i = snapshot.length - 1; i >= 0; i--) {
      let s = snapshot[i];
      try {
        if (s.had) localStorage.setItem(s.key, s.prev);
        else localStorage.removeItem(s.key);
      } catch (e) {
        console.error("saveAll rollback failed for key: " + s.key, e);
      }
    }
    if (typeof showToast === "function" && typeof t === "function") {
      showToast(t("storage_full_warning"), "error");
    }
    return false;
  }

  if (typeof updateSidebarBadges === "function") updateSidebarBadges();
  return true;
}

function readSavedValue(key, fallback, expectedType) {
  let raw;
  try {
    raw = localStorage.getItem(key);
  } catch (e) {
    return fallback;
  }
  if (raw === null || raw === "") return fallback;
  let value;
  try {
    value = JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
  if (value === null || value === undefined) return fallback;
  if (expectedType === "array") {
    return Array.isArray(value) ? value : fallback;
  }
  if (expectedType === "number") {
    let n = Number(value);
    return (Number.isFinite(n) && n >= 0) ? n : fallback;
  }
  return value;
}

function getSchemaVersion() {
  let raw = null;
  try {
    raw = localStorage.getItem("schema_version");
  } catch (e) {
    raw = null;
  }
  if (raw === null || raw === "") return 1;
  let clean = String(raw).replace(/^"|"$/g, "");
  let num = Number(clean);
  return (isFinite(num) && num > 0) ? num : 1;
}

// ترحيل البيانات القديمة إلى schema_version = 3
function migrateIfNeeded() {
  let version = getSchemaVersion();
  if (version >= 3) return false;

  if (version < 2) {
    // المنتجات: التأكد من وجود حقول الأسعار/الكمية الافتراضية
    if (Array.isArray(totalProducts)) {
      for (let i = 0; i < totalProducts.length; i++) {
        let p = totalProducts[i];
        if (!p) continue;
        if (p.count === undefined || p.count === null) p.count = 0;
        if (p.cost === undefined || p.cost === null) p.cost = 0;
        if (p.retailPrice === undefined || p.retailPrice === null) p.retailPrice = 0;
        if (p.wholesalePrice === undefined || p.wholesalePrice === null) p.wholesalePrice = 0;
      }
    }

    // المبيعات القديمة: إضافة حقول الخصم/العميل/سعر الوحدة بقيم افتراضية
    if (Array.isArray(products)) {
      for (let i = 0; i < products.length; i++) {
        let s = products[i];
        if (!s) continue;
        let num = Number(s.num) || 0;
        let total = Number(s.total) || 0;
        if (s.price === undefined || s.price === null) {
          s.price = num > 0 ? Math.round((total / num) * 100) / 100 : 0;
        }
        if (s.subtotal === undefined || s.subtotal === null) s.subtotal = total;
        if (s.discountType === undefined) s.discountType = null;
        if (s.discountValue === undefined || s.discountValue === null) s.discountValue = 0;
        if (s.discountAmount === undefined || s.discountAmount === null) s.discountAmount = 0;
        if (s.customerId === undefined) s.customerId = null;
      }
    }

    // الديون القديمة: ربط العميل/حالة السداد الافتراضية
    if (Array.isArray(debts)) {
      for (let i = 0; i < debts.length; i++) {
        let d = debts[i];
        if (!d) continue;
        if (d.customerId === undefined) d.customerId = null;
        if (d.paid === undefined) d.paid = false;
        if (d.paidDate === undefined) d.paidDate = null;
      }
    }
  }

  if (version < 3) {
    // v3: معرّف وباركود ثابتان لكل منتج
    let currentNext = Number(nextProductId);
    if (!Number.isFinite(currentNext) || currentNext < 0) currentNext = 0;
    nextProductId = Math.floor(currentNext);
    if (Array.isArray(totalProducts)) {
      let maxId = 0;
      for (let i = 0; i < totalProducts.length; i++) {
        let p = totalProducts[i];
        if (!p) continue;
        let pid = Number(p.id);
        if (Number.isFinite(pid) && pid > maxId) maxId = Math.floor(pid);
      }
      if (nextProductId < maxId) nextProductId = maxId;
      for (let i = 0; i < totalProducts.length; i++) {
        let p = totalProducts[i];
        if (!p) continue;
        let pid = Number(p.id);
        if (p.id === undefined || p.id === null || !Number.isFinite(pid) || pid <= 0) {
          p.id = ++nextProductId;
        }
        if (!p.barcode) {
          p.barcode = "P" + String(p.id).padStart(4, "0");
        }
      }
    }
  }

  saveAll();
  return true;
}

function loadAll() {
  products = readSavedValue("products", [], "array");
  totalProducts = readSavedValue("totalProducts", totalProducts, "array");
  if (!Array.isArray(totalProducts)) totalProducts = [];
  nextProductId = readSavedValue("nextProductId", 0, "number");
  nextSaleId = readSavedValue("nextSaleId", 0, "number");

  expenses = readSavedValue("expenses", [], "array");
  nextExpenseId = readSavedValue("nextExpenseId", 0, "number");

  debts = readSavedValue("debts", [], "array");
  nextDebtId = readSavedValue("nextDebtId", 0, "number");

  purchases = readSavedValue("purchases", [], "array");
  nextPurchaseId = readSavedValue("nextPurchaseId", 0, "number");

  returns = readSavedValue("returns", [], "array");
  nextReturnId = readSavedValue("nextReturnId", 0, "number");

  closings = readSavedValue("closings", [], "array");
  nextClosingId = readSavedValue("nextClosingId", 0, "number");

  customers = readSavedValue("customers", [], "array");
  nextCustomerId = readSavedValue("nextCustomerId", 0, "number");

  auditLog = readSavedValue("auditLog", [], "array");
  nextAuditId = readSavedValue("nextAuditId", 0, "number");

  migrateIfNeeded();

  if (typeof updateSidebarBadges === "function") updateSidebarBadges();
}

// ===== مزامنة عدة تبويبات =====
let storageSyncTimer = null;
window.addEventListener("storage", function(e) {
  if (!e) return;
  if (e.storageArea && e.storageArea !== localStorage) return;
  if (storageSyncTimer) clearTimeout(storageSyncTimer);
  storageSyncTimer = setTimeout(function() {
    storageSyncTimer = null;
    loadAll();
    if (typeof window.onDataReloaded === "function") {
      try {
        window.onDataReloaded();
      } catch (err) {
        console.error("onDataReloaded failed", err);
      }
    }
    if (typeof showToast === "function" && typeof t === "function") {
      showToast(t("data_reloaded_other_tab"), "info");
    }
  }, 80);
});
