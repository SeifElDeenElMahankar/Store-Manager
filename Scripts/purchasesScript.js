// ============================================
// purchasesScript.js
// ============================================

window.addEventListener("pageshow", function() {
  loadAll();
  fillProductSelect();
  updateProductInfo();
  renderPurchases();
});

window.onDataReloaded = function() {
  fillProductSelect();
  updateProductInfo();
  renderPurchases();
};

function fillProductSelect() {
  let select = document.getElementById("purchaseProduct");
  let previous = select.value;
  select.innerHTML = "";
  for (let i = 0; i < totalProducts.length; i++) {
    let p = totalProducts[i];
    let opt = document.createElement("option");
    opt.value = p.name;
    opt.textContent = p.name;
    select.appendChild(opt);
  }
  if (previous) select.value = previous;
}

function updateProductInfo() {
  let select = document.getElementById("purchaseProduct");
  let name = select.value;
  let info = document.getElementById("productInfo");
  if (!name) { info.textContent = ""; return; }

  let product = null;
  for (let i = 0; i < totalProducts.length; i++) {
    if (totalProducts[i].name === name) { product = totalProducts[i]; break; }
  }
  if (!product) { info.textContent = ""; return; }

  info.textContent = t("purchases_info", {
    count: product.count,
    cost: round2(product.cost),
    currency: t("currency_" + getCurrencyCode())
  });
}

function addPurchaseUI() {
  let name = document.getElementById("purchaseProduct").value;
  let qty = Number(document.getElementById("purchaseQty").value);
  let unitCost = Number(document.getElementById("purchaseUnitCost").value);
  let supplier = document.getElementById("purchaseSupplier").value.trim();
  let note = document.getElementById("purchaseNote").value.trim();

  if (!name) { showToast(t("purchases_err_product"), "error"); return; }
  if (!Number.isFinite(qty) || qty <= 0) { showToast(t("purchases_err_qty"), "error"); return; }
  if (!Number.isFinite(unitCost) || unitCost < 0) { showToast(t("purchases_err_cost"), "error"); return; }

  if (addPurchase(name, qty, unitCost, supplier, note)) {
    if (!saveAll()) {
      loadAll();
      fillProductSelect();
      updateProductInfo();
      renderPurchases();
      return;
    }
    addAudit("purchase_add", t("audit_d_purchase_add", {
      product: name,
      qty: qty,
      cost: unitCost,
      currency: t("currency_" + getCurrencyCode())
    }));
    fillProductSelect();
    document.getElementById("purchaseProduct").value = name;
    renderPurchases();
    updateProductInfo();

    document.getElementById("purchaseQty").value = "";
    document.getElementById("purchaseUnitCost").value = "";
    document.getElementById("purchaseSupplier").value = "";
    document.getElementById("purchaseNote").value = "";

    showToast(t("purchases_added"), "success");
  } else {
    showToast(t("purchases_failed"), "error");
  }
}

function renderPurchases() {
  let tbody = document.getElementById("purchasesBody");
  tbody.innerHTML = "";
  let currency = t("currency_" + getCurrencyCode());

  if (purchases.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:24px; color: var(--text-muted);">' + escapePrint(t("purchases_empty")) + '</td></tr>';
    document.getElementById("totalPurchases").textContent = formatNumber(0);
    return;
  }

  let sorted = purchases.slice().reverse();
  let total = 0;
  let html = "";

  for (let i = 0; i < sorted.length; i++) {
    let p = sorted[i];
    total += Number(p.total) || 0;
    let dateStr = p.date ? formatDateShort(p.date) : "-";

    html +=
      '<tr>' +
        '<td class="row-num">' + (i + 1) + '</td>' +
        '<td class="cell-text" style="font-weight:600;">' + escapePrint(p.productName) + '</td>' +
        '<td class="cell-text mono" style="text-align:center;">' + escapePrint(p.qty) + '</td>' +
        '<td class="cell-text mono" style="text-align:center;">' + escapePrint(p.unitCost) + '</td>' +
        '<td class="cell-text mono" style="text-align:center; color: var(--success); font-weight:600;">' + formatNumber(p.total) + ' ' + escapePrint(currency) + '</td>' +
        '<td class="cell-text mono" style="font-size:12px; color:var(--text-muted); text-align:center;">' + escapePrint(dateStr) + '</td>' +
        '<td class="cell-text" style="color:var(--text-muted);">' + escapePrint(p.supplier || "-") + '</td>' +
      '</tr>';
  }

  tbody.innerHTML = html;
  document.getElementById("totalPurchases").textContent = formatNumber(total);
}
