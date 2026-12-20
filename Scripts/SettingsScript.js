// ============================================
// SettingsScript.js - الإعدادات
// ============================================

window.addEventListener("pageshow", function() {
  loadAll();

  document.getElementById("themeToggle").checked = localStorage.getItem("theme") === "dark";

  let storeName = localStorage.getItem("storeName");
  if (storeName) document.getElementById("storeName").value = storeName;

  let currency = localStorage.getItem("storeCurrency");
  if (currency) document.getElementById("storeCurrency").value = currency;

  let countryCode = localStorage.getItem("countryCode") || "20";
  document.getElementById("countryCode").value = countryCode;

  document.getElementById("languageSelect").value = getLang();
  updatePinUI();
});

window.onDataReloaded = function() {
  if (typeof applyGlobalTheme === "function") applyGlobalTheme();
  document.getElementById("themeToggle").checked = localStorage.getItem("theme") === "dark";
  document.getElementById("storeName").value = localStorage.getItem("storeName") || "";
  let currency = localStorage.getItem("storeCurrency");
  if (currency) document.getElementById("storeCurrency").value = currency;
  document.getElementById("countryCode").value = localStorage.getItem("countryCode") || "20";
  document.getElementById("languageSelect").value = getLang();
  updatePinUI();
};

function logSettingChange(detail) {
  addAudit("settings_change", t("audit_d_settings_change", { detail: detail }));
}

// ===== اللغة =====
document.getElementById("languageSelect").addEventListener("change", function() {
  setLanguage(this.value);
  logSettingChange(t("settings_language") + ": " + this.value);
  updatePinUI();
});

// ===== الوضع الليلي =====
document.getElementById("themeToggle").addEventListener("change", function() {
  let themeValue = this.checked ? "dark" : "light";
  if (this.checked) document.body.classList.add("dark-theme");
  else document.body.classList.remove("dark-theme");
  localStorage.setItem("theme", themeValue);
  logSettingChange(t("settings_dark") + ": " + themeValue);
});

// ===== اسم المتجر =====
document.getElementById("storeName").addEventListener("input", function() {
  localStorage.setItem("storeName", this.value.trim());
});

document.getElementById("storeName").addEventListener("change", function() {
  logSettingChange(t("settings_store_name") + ": " + this.value.trim());
});

// ===== العملة =====
document.getElementById("storeCurrency").addEventListener("change", function() {
  localStorage.setItem("storeCurrency", this.value);
  logSettingChange(t("settings_currency") + ": " + this.value);
  applyTranslations();
  refreshSidebarChrome();
  try {
    window.dispatchEvent(new CustomEvent("languagechanged", { detail: { lang: getLang(), currency: this.value } }));
  } catch (e) {}
});

// ===== كود الدولة (واتساب) =====
document.getElementById("countryCode").addEventListener("change", function() {
  let digits = String(this.value || "").replace(/\D/g, "");
  if (!digits) digits = "20";
  this.value = digits;
  localStorage.setItem("countryCode", digits);
  logSettingChange(t("country_code") + ": " + digits);
});

// ===== PIN =====
function updatePinUI() {
  let pin = localStorage.getItem("pin");
  let statusEl = document.getElementById("pinStatus");
  let setBtn = document.getElementById("pinSetBtn");
  let removeBtn = document.getElementById("pinRemoveBtn");
  let lockBtn = document.getElementById("pinLockBtn");

  if (statusEl) statusEl.textContent = pin ? t("settings_pin_set") : t("settings_pin_not_set");
  if (setBtn) {
    setBtn.setAttribute("data-i18n", pin ? "settings_pin_change_btn" : "settings_pin_set_btn");
    setBtn.textContent = pin ? t("settings_pin_change_btn") : t("settings_pin_set_btn");
  }
  if (removeBtn) removeBtn.style.display = pin ? "inline-block" : "none";
  if (lockBtn) lockBtn.style.display = pin ? "inline-block" : "none";
}

function askCurrentPin(onValid) {
  let overlay = document.createElement("div");
  overlay.className = "confirm-overlay";
  overlay.innerHTML =
    '<div class="confirm-box">' +
      '<p></p>' +
      '<input type="password" id="currentPinInput" class="nameArea" inputmode="numeric" maxlength="6" autocomplete="off">' +
      '<div class="confirm-buttons">' +
        '<button class="btn-cancel"></button>' +
        '<button class="btn-confirm"></button>' +
      '</div>' +
    '</div>';
  overlay.querySelector("p").textContent = t("settings_pin_enter_current");
  overlay.querySelector("#currentPinInput").placeholder = t("pin_lock_placeholder");
  overlay.querySelector(".btn-cancel").textContent = t("btn_cancel");
  overlay.querySelector(".btn-confirm").textContent = t("btn_confirm");
  document.body.appendChild(overlay);

  let input = overlay.querySelector("#currentPinInput");
  let finish = function(ok) {
    if (!ok) { overlay.remove(); return; }
    let saved = localStorage.getItem("pin") || "";
    if (!saved || input.value.trim() !== saved) {
      showToast(t("settings_pin_wrong"), "error");
      input.value = "";
      input.focus();
      return;
    }
    overlay.remove();
    onValid();
  };
  overlay.querySelector(".btn-confirm").addEventListener("click", function() { finish(true); });
  overlay.querySelector(".btn-cancel").addEventListener("click", function() { finish(false); });
  overlay._cancel = function() { finish(false); };
  input.addEventListener("keydown", function(e) {
    if (e.key === "Enter") { e.preventDefault(); finish(true); }
  });
  setTimeout(function() { input.focus(); }, 50);
}

function commitPinSet(value, hadPin) {
  localStorage.setItem("pin", value);
  sessionStorage.setItem("pinUnlocked", "1");
  logSettingChange(t(hadPin ? "settings_pin_change_btn" : "settings_pin_set_btn"));
  document.getElementById("pinInput").value = "";
  updatePinUI();
  showToast(t("settings_pin_saved"), "success");
}

document.getElementById("pinSetBtn").addEventListener("click", function() {
  let input = document.getElementById("pinInput");
  let value = input.value.trim();
  if (!/^\d{4,6}$/.test(value)) {
    showToast(t("settings_pin_invalid"), "error");
    input.focus();
    return;
  }
  let hadPin = !!localStorage.getItem("pin");
  if (hadPin) {
    askCurrentPin(function() { commitPinSet(value, true); });
  } else {
    commitPinSet(value, false);
  }
});

document.getElementById("pinLockBtn").addEventListener("click", function() {
  if (!localStorage.getItem("pin")) {
    showToast(t("settings_pin_no_pin"), "info");
    return;
  }
  sessionStorage.removeItem("pinUnlocked");
  window.location.reload();
});

document.getElementById("pinRemoveBtn").addEventListener("click", function() {
  if (!localStorage.getItem("pin")) {
    showToast(t("settings_pin_no_pin"), "info");
    return;
  }
  askCurrentPin(function() {
    localStorage.removeItem("pin");
    sessionStorage.removeItem("pinUnlocked");
    logSettingChange(t("settings_pin_remove_btn"));
    updatePinUI();
    showToast(t("settings_pin_removed"), "success");
  });
});

// ===== تصدير البيانات =====
document.getElementById("exportBtn").addEventListener("click", function() {
  let backupData = {};
  for (let i = 0; i < localStorage.length; i++) {
    let key = localStorage.key(i);
    // الـPIN مش بيتصدّر في النسخة الاحتياطية
    if (key === "pin") continue;
    backupData[key] = localStorage.getItem(key);
  }
  let dataStr = JSON.stringify(backupData, null, 2);
  let blob = new Blob([dataStr], { type: "application/json" });
  let url = URL.createObjectURL(blob);

  let a = document.createElement("a");
  a.href = url;
  a.download = "backup_" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
});

// ===== استيراد البيانات =====
function validateBackupData(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  let keys = Object.keys(data);
  for (let i = 0; i < keys.length; i++) {
    if (typeof data[keys[i]] !== "string") return false;
  }
  let arrayKeys = ["invoices", "products", "totalProducts", "expenses", "debts", "purchases", "returns", "closings", "customers", "auditLog"];
  for (let i = 0; i < arrayKeys.length; i++) {
    let key = arrayKeys[i];
    if (data[key] === undefined) continue;
    let parsed;
    try { parsed = JSON.parse(data[key]); } catch (e) { return false; }
    if (!Array.isArray(parsed)) return false;
  }
  if (data.totalProducts === undefined) return false;
  if (data.invoices === undefined && data.products === undefined) return false;
  let numberKeys = ["nextProductId", "nextInvoiceId", "nextSaleId", "nextExpenseId", "nextDebtId", "nextPurchaseId", "nextReturnId", "nextClosingId", "nextCustomerId", "nextAuditId"];
  for (let i = 0; i < numberKeys.length; i++) {
    let key = numberKeys[i];
    if (data[key] === undefined) continue;
    let parsed;
    try { parsed = JSON.parse(data[key]); } catch (e) { return false; }
    if (typeof parsed !== "number" || !Number.isFinite(parsed)) return false;
  }
  if (data.schema_version !== undefined) {
    let parsed;
    try { parsed = JSON.parse(data.schema_version); } catch (e) { return false; }
    if (typeof parsed !== "number" && typeof parsed !== "string") return false;
    if (!Number.isFinite(Number(parsed))) return false;
  }
  return true;
}

function importBackupData(data, fileName) {
  let oldEntries = [];
  for (let i = 0; i < localStorage.length; i++) {
    let key = localStorage.key(i);
    oldEntries.push([key, localStorage.getItem(key)]);
  }
  let ok = true;
  try {
    localStorage.clear();
    for (let key in data) {
      if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
      localStorage.setItem(key, data[key]);
    }
  } catch (e) {
    ok = false;
  }
  if (!ok) {
    try {
      localStorage.clear();
      for (let i = 0; i < oldEntries.length; i++) {
        localStorage.setItem(oldEntries[i][0], oldEntries[i][1]);
      }
    } catch (e) {
      console.error("Failed to restore previous data after import failure", e);
    }
    showToast(t("settings_import_invalid"), "error");
    return;
  }
  sessionStorage.removeItem("pinUnlocked");
  loadAll();
  addAudit("import_backup", t("audit_d_import_backup", { name: fileName || "" }));
  showToast(t("settings_import_success"), "success");
  setTimeout(function() { window.location.href = "index.html"; }, 700);
}

document.getElementById("importBtn").addEventListener("click", function() {
  document.getElementById("importFile").click();
});

document.getElementById("importFile").addEventListener("change", function(e) {
  let file = e.target.files[0];
  if (!file) return;

  let reader = new FileReader();
  reader.onload = function(event) {
    let data = null;
    try {
      data = JSON.parse(event.target.result);
    } catch (err) {
      showToast(t("settings_import_invalid"), "error");
      e.target.value = "";
      return;
    }
    if (!validateBackupData(data)) {
      showToast(t("settings_import_invalid"), "error");
      e.target.value = "";
      return;
    }
    showConfirm(t("settings_import_confirm"), function() {
      importBackupData(data, file.name);
    }, function() {
      e.target.value = "";
    });
    e.target.value = "";
  };
  reader.readAsText(file);
});

// ===== مسح البيانات =====
document.getElementById("resetBtn").addEventListener("click", function() {
  showConfirm(t("settings_reset_confirm"), function() {
    localStorage.clear();
    sessionStorage.removeItem("pinUnlocked");

    // بنفضّي البيانات من الذاكرة كمان، وإلا saveAll هترجّع المنتجات التجريبية تاني
    invoices = [];
    nextInvoiceId = 0;
    expenses = [];
    nextExpenseId = 0;
    debts = [];
    nextDebtId = 0;
    purchases = [];
    nextPurchaseId = 0;
    returns = [];
    nextReturnId = 0;
    closings = [];
    nextClosingId = 0;
    customers = [];
    nextCustomerId = 0;
    totalProducts = [];
    nextProductId = 0;
    auditLog = [];
    nextAuditId = 0;

    // بنحفظ الحالة الفاضية عشان المحل يبدأ فاضي مش بالمنتجات التجريبية
    saveAll();
    addAudit("settings_change", t("audit_d_settings_change", { detail: t("settings_reset") }));
    showToast(t("settings_reset_done"), "success");
    setTimeout(function() { window.location.reload(); }, 600);
  });
});
