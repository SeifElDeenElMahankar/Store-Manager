// ============================================
// ProductsAdjustScript.js - شاشة تعديل المخزون
// ============================================

let inventorySaveTimer = null;

window.addEventListener("pageshow", function() {
  loadAll();
  loadTotalProducts();
});

window.onDataReloaded = function() {
  loadTotalProducts();
};

function flushInventorySave() {
  if (inventorySaveTimer) {
    clearTimeout(inventorySaveTimer);
    inventorySaveTimer = null;
  }
  if (!saveAll()) {
    loadAll();
    loadTotalProducts();
    return false;
  }
  return true;
}

function scheduleInventorySave() {
  if (inventorySaveTimer) clearTimeout(inventorySaveTimer);
  inventorySaveTimer = setTimeout(function() {
    inventorySaveTimer = null;
    flushInventorySave();
  }, 500);
}

// لو التاب اتخفي أو الصفحة اتقفلت قبل ما الـ500ms تخلص، بنحفظ فوراً بدل ما التعديل يضيع
function flushInventorySaveIfPending() {
  if (!inventorySaveTimer) return;
  flushInventorySave();
}

window.addEventListener("pagehide", flushInventorySaveIfPending);
window.addEventListener("beforeunload", flushInventorySaveIfPending);
document.addEventListener("visibilitychange", function() {
  if (document.visibilityState === "hidden") flushInventorySaveIfPending();
});

function hasOtherProductWithName(name, exceptIndex) {
  let target = String(name || "").trim().toLowerCase();
  if (!target) return false;
  for (let i = 0; i < totalProducts.length; i++) {
    if (i === exceptIndex) continue;
    if (String(totalProducts[i].name || "").trim().toLowerCase() === target) return true;
  }
  return false;
}

function getUniqueNewProductName() {
  let base = t("inventory_new_product_name");
  if (!hasOtherProductWithName(base, -1)) return base;
  let n = 2;
  let candidate = base + " " + n;
  while (hasOtherProductWithName(candidate, -1)) {
    n++;
    candidate = base + " " + n;
  }
  return candidate;
}

function getUniqueNewProductId() {
  let maxId = 0;
  for (let i = 0; i < totalProducts.length; i++) {
    let id = Number(totalProducts[i] && totalProducts[i].id);
    if (Number.isFinite(id) && id > maxId) maxId = Math.floor(id);
  }
  let current = Number(nextProductId) || 0;
  if (current < maxId) current = maxId;
  nextProductId = current + 1;
  return nextProductId;
}

function getUniqueNewProductBarcode(preferredNumber) {
  let used = {};
  for (let i = 0; i < totalProducts.length; i++) {
    if (totalProducts[i] && totalProducts[i].barcode) used[String(totalProducts[i].barcode)] = true;
  }
  let n = Math.max(1, Math.floor(Number(preferredNumber) || 0));
  let code;
  do {
    code = "P" + String(n).padStart(4, "0");
    n++;
  } while (used[code]);
  nextProductId = Math.max(Number(nextProductId) || 0, n - 1);
  return code;
}

function loadTotalProducts() {
  let tbody = document.getElementById("productsBody");
  if (!tbody) return;
  tbody.innerHTML = "";

  if (totalProducts.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding: 20px; color: var(--text-muted);">' + escapePrint(t("inventory_empty")) + '</td></tr>';
    return;
  }

  let html = "";
  for (let i = 0; i < totalProducts.length; i++) {
    let p = totalProducts[i];
    html +=
      '<tr>' +
        '<td class="row-num">' + (i + 1) + '</td>' +
        '<td><input class="cell-input" data-index="' + i + '" data-field="name" value="' + escapeAttr(p.name) + '" placeholder="' + escapeAttr(t("inventory_product_name_ph")) + '"></td>' +
        '<td><input type="number" class="cell-input num-cell" data-index="' + i + '" data-field="count" value="' + (Number(p.count) || 0) + '" placeholder="0"></td>' +
        '<td><input type="number" class="cell-input num-cell" data-index="' + i + '" data-field="cost" value="' + round2(p.cost) + '" placeholder="0"></td>' +
        '<td><input type="number" class="cell-input num-cell" data-index="' + i + '" data-field="retailPrice" value="' + round2(p.retailPrice) + '" placeholder="0"></td>' +
        '<td><input type="number" class="cell-input num-cell" data-index="' + i + '" data-field="wholesalePrice" value="' + round2(p.wholesalePrice) + '" placeholder="0"></td>' +
        '<td><button class="barcode-row-btn" data-index="' + i + '" title="' + escapeAttr(t("barcode_btn")) + '">' + escapePrint(t("barcode_btn")) + '</button></td>' +
        '<td><button class="delete-row-btn" data-index="' + i + '" title="' + escapeAttr(t("btn_delete")) + '">✕</button></td>' +
      '</tr>';
  }
  tbody.innerHTML = html;
}

document.getElementById("productsBody").addEventListener("focusin", function(e) {
  let input = e.target;
  if (!input.classList || !input.classList.contains("cell-input")) return;
  input.setAttribute("data-original", input.value);
});

document.getElementById("productsBody").addEventListener("input", function(e) {
  let input = e.target;
  if (!input.classList.contains("cell-input")) return;

  let idx = Number(input.getAttribute("data-index"));
  let field = input.getAttribute("data-field");
  let product = totalProducts[idx];
  if (!product) return;

  if (field === "name") {
    // أثناء الكتابة بنعلّم بس إن الاسم غلط، التغيير الفعلي عند change/blur
    let val = input.value.trim();
    if (!val || hasOtherProductWithName(val, idx)) {
      input.classList.add("invalid");
      return;
    }
    input.classList.remove("invalid");
    return;
  }

  let raw = input.value.trim();
  let n = Number(raw);
  if (raw === "" || !Number.isFinite(n) || n < 0) {
    input.classList.add("invalid");
    return;
  }
  input.classList.remove("invalid");
  if (product[field] !== n) {
    product[field] = n;
    scheduleInventorySave();
  }
});

document.getElementById("productsBody").addEventListener("change", function(e) {
  let input = e.target;
  if (!input.classList.contains("cell-input")) return;
  let idx = Number(input.getAttribute("data-index"));
  let field = input.getAttribute("data-field");
  let product = totalProducts[idx];
  if (!product) return;

  if (input.classList.contains("invalid")) {
    input.classList.remove("invalid");
    input.value = field === "name" ? String(product.name || "") : String(Number(product[field]) || 0);
    input.setAttribute("data-original", input.value);
    return;
  }

  // تغيير الاسم بيتم مرة واحدة هنا، مش مع كل حرف — عشان الفواتير القديمة ماتتعدلش كل ضغطة
  if (field === "name") {
    let newName = input.value.trim();
    if (!newName || hasOtherProductWithName(newName, idx)) {
      input.value = String(product.name || "");
      input.setAttribute("data-original", input.value);
      return;
    }
    let oldName = product.name;
    input.value = newName;
    if (oldName === newName) {
      input.setAttribute("data-original", input.value);
      return;
    }
    // الاسم بيتغير على المنتج بس — الفواتير والمرتجعات القديمة بتفضل زي ما هي
    product.name = newName;
    input.setAttribute("data-original", input.value);
    if (!flushInventorySave()) return;
    addAudit("product_edit", t("audit_d_product_edit", { name: product.name }));
    return;
  }

  let original = input.hasAttribute("data-original") ? input.getAttribute("data-original") : "";
  let changed = original !== input.value;
  if (!changed) return;

  input.setAttribute("data-original", input.value);
  if (!flushInventorySave()) return;
  addAudit("product_edit", t("audit_d_product_edit", { name: product.name }));
});

document.getElementById("productsBody").addEventListener("click", function(e) {
  let btn = e.target;
  let idx = Number(btn.getAttribute("data-index"));

  if (btn.classList.contains("barcode-row-btn")) {
    openBarcodeModal(idx);
    return;
  }

  if (!btn.classList.contains("delete-row-btn")) return;

  let product = totalProducts[idx];
  if (!product) return;

  if (hasProductSales(product.name)) {
    showToast(t("inventory_delete_with_sales"), "warning");
    return;
  }

  showConfirm(t("inventory_confirm_delete", { name: product.name }), function() {
    let deletedName = product.name;
    totalProducts.splice(idx, 1);
    if (!saveAll()) {
      loadAll();
      loadTotalProducts();
      return;
    }
    addAudit("product_delete", t("audit_d_product_delete", { name: deletedName }));
    showToast(t("inventory_product_deleted"), "success");
    loadTotalProducts();
  });
});

document.getElementById("addProductBtn").addEventListener("click", function() {
  let name = getUniqueNewProductName();
  let id = getUniqueNewProductId();
  let barcode = getUniqueNewProductBarcode(id);
  let product = { id: id, name: name, barcode: barcode, count: 0, cost: 0, retailPrice: 0, wholesalePrice: 0 };
  totalProducts.push(product);
  if (!saveAll()) {
    loadAll();
    loadTotalProducts();
    return;
  }
  addAudit("product_add", t("audit_d_product_add", { name: product.name }));
  loadTotalProducts();

  let lastInput = document.querySelector('#productsBody tr:last-child input[data-field="name"]');
  if (lastInput) {
    lastInput.focus();
    lastInput.select();
  }
});

function exportInventoryCSV() {
  let rows = [];
  for (let i = 0; i < totalProducts.length; i++) {
    let p = totalProducts[i];
    rows.push({
      name: p.name,
      count: Number(p.count) || 0,
      cost: Number(p.cost) || 0,
      retailPrice: Number(p.retailPrice) || 0,
      wholesalePrice: Number(p.wholesalePrice) || 0
    });
  }
  let headers = {
    name: t("inventory_th_name"),
    count: t("inventory_th_qty"),
    cost: t("inventory_th_cost"),
    retailPrice: t("inventory_th_retail"),
    wholesalePrice: t("inventory_th_wholesale")
  };
  toCSVDownload("inventory_" + getTodayStr() + ".csv", rows, headers);
}

// ===== Barcode Modal & Labels =====
function getBarcodeCodeForProduct(product, index) {
  if (!product) return "P0001";
  let clean = sanitizeBarcodeText(product.barcode || "").trim();
  if (clean) return clean;

  let id = Number(product.id);
  if (!Number.isFinite(id) || id <= 0) id = getUniqueNewProductId();
  product.id = id;
  let barcode = getUniqueNewProductBarcode(id);
  product.barcode = barcode;
  if (typeof saveAll === "function") saveAll();
  return barcode;
}

function openBarcodeModal(idx) {
  let product = totalProducts[idx];
  if (!product) return;
  let code = getBarcodeCodeForProduct(product, idx);
  let svg = generateBarcodeSVG(code);
  if (!svg) svg = '<p>' + escapePrint(t("sale_not_found")) + '</p>';

  let overlay = document.createElement("div");
  overlay.className = "confirm-overlay";
  overlay.id = "barcodeModal";
  overlay.setAttribute("data-code", code);
  overlay.setAttribute("data-name", product.name);
  overlay.setAttribute("data-index", String(idx));
  overlay.innerHTML =
    '<div class="confirm-box barcode-modal-box">' +
      '<h2 class="card-title" style="margin-bottom:12px;">' + escapePrint(t("barcode_modal_title")) + '</h2>' +
      '<div style="text-align:center; margin-bottom:8px;">' +
        '<div style="font-weight:600; margin-bottom:8px;">' + escapePrint(product.name) + '</div>' +
        '<div class="barcode-preview">' + svg + '</div>' +
        '<div style="font-size:12px; color:var(--text-muted); font-family:var(--font-mono); margin-top:6px;">' +
          escapePrint(t("barcode_code_label", { code: code })) +
        '</div>' +
      '</div>' +
      '<div class="confirm-buttons" style="flex-wrap:wrap;">' +
        '<button class="btn-cancel" onclick="closeBarcodeModal()">' + escapePrint(t("btn_close")) + '</button>' +
        '<button class="btn-secondary" onclick="printBarcodeLabel(\'a4\')">' + escapePrint(t("barcode_print_a4")) + '</button>' +
        '<button class="btn-confirm" onclick="printBarcodeLabel(\'thermal\')">' + escapePrint(t("barcode_print_thermal")) + '</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(overlay);

  overlay.addEventListener("click", function(e) {
    if (e.target === overlay) overlay.remove();
  });
}

function closeBarcodeModal() {
  let modal = document.getElementById("barcodeModal");
  if (modal) modal.remove();
}

function printBarcodeLabel(mode) {
  let modal = document.getElementById("barcodeModal");
  if (!modal) return;
  let code = modal.getAttribute("data-code");
  let name = modal.getAttribute("data-name");
  let idx = Number(modal.getAttribute("data-index"));
  let product = totalProducts[idx];
  let svg = generateBarcodeSVG(code);
  let priceLine = "";
  if (product) {
    priceLine = t("receipt_total") + ": " + (Number(product.retailPrice) || 0) + " " + t("currency_" + getCurrencyCode());
  }

  if (mode === "thermal") {
    let html =
      '<div class="thermal-doc barcode-label">' +
        '<div class="th-shop">' + escapePrint(name) + '</div>' +
        '<div class="barcode-print-wrap">' + svg + '</div>' +
        '<div class="th-item-calc">' + escapePrint(code) + '</div>' +
        '<div class="th-total-row"><span>' + escapePrint(priceLine) + '</span></div>' +
      '</div>';
    printHtml("", html, "receipt");
  } else {
    let bodyHtml =
      '<div style="text-align:center; padding:20px;">' +
        '<h2 style="border:none; margin:0 0 12px;">' + escapePrint(name) + '</h2>' +
        '<div class="barcode-print-wrap">' + svg + '</div>' +
        '<p style="font-family:monospace; margin-top:8px;">' + escapePrint(code) + '</p>' +
        '<p style="margin-top:8px;">' + escapePrint(priceLine) + '</p>' +
      '</div>';
    printHtml(t("barcode_modal_title"), bodyHtml, "report");
  }
}
