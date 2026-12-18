// ============================================
// indexScript.js - شاشة البيع
// ============================================

window.addEventListener("pageshow", function() {
  loadAll();
  fillCustomerSelect();
  toggleCustomerField();
  toggleDiscountField();
  loadProducts();
});

window.onDataReloaded = function() {
  fillCustomerSelect();
  toggleCustomerField();
  toggleDiscountField();
  loadProducts();
};

function toggleCustomerField() {
  let paymentType = document.getElementById("paymentType").value;
  let field = document.getElementById("customerSelect");
  if (!field) return;
  if (paymentType === "credit") {
    field.style.display = "block";
  } else {
    field.style.display = "none";
    field.value = "";
  }
}

function toggleDiscountField() {
  let type = document.getElementById("discountType").value;
  let input = document.getElementById("discountValue");
  if (!input) return;
  if (type === "") {
    input.style.display = "none";
    input.value = "";
  } else {
    input.style.display = "block";
  }
}

function fillCustomerSelect(selectedId) {
  let select = document.getElementById("customerSelect");
  if (!select) return;
  select.innerHTML = "";

  let placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = t("sale_customer_select_ph");
  select.appendChild(placeholder);

  for (let i = 0; i < customers.length; i++) {
    let c = customers[i];
    let opt = document.createElement("option");
    opt.value = String(c.id);
    opt.textContent = c.name + (c.phone ? " - " + c.phone : "");
    select.appendChild(opt);
  }

  let newOpt = document.createElement("option");
  newOpt.value = "__new__";
  newOpt.textContent = t("sale_customer_new_option");
  select.appendChild(newOpt);

  if (selectedId !== undefined && selectedId !== null) {
    select.value = String(selectedId);
  }
}

function handleCustomerSelectChange() {
  let select = document.getElementById("customerSelect");
  if (!select) return;
  if (select.value === "__new__") {
    openNewCustomerModal();
  }
}

function openNewCustomerModal() {
  let overlay = document.createElement("div");
  overlay.className = "confirm-overlay";
  overlay.id = "newCustomerModal";
  overlay.innerHTML =
    '<div class="confirm-box">' +
      '<h2 class="card-title" style="margin-bottom:12px;">' + escapePrint(t("new_customer_title")) + '</h2>' +
      '<input type="text" id="newCustomerName" class="nameArea" placeholder="' + escapeAttr(t("customer_name_ph")) + '">' +
      '<input type="text" id="newCustomerPhone" class="nameArea" placeholder="' + escapeAttr(t("customer_phone_ph")) + '">' +
      '<p class="redAlert" id="newCustomerError"></p>' +
      '<div class="confirm-buttons">' +
        '<button class="btn-cancel" id="newCustomerCancel">' + escapePrint(t("btn_cancel")) + '</button>' +
        '<button class="btn-confirm" id="newCustomerSave">' + escapePrint(t("btn_save")) + '</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(overlay);

  let nameInput = document.getElementById("newCustomerName");
  let phoneInput = document.getElementById("newCustomerPhone");
  let errEl = document.getElementById("newCustomerError");
  let select = document.getElementById("customerSelect");

  function cancel() {
    overlay.remove();
    if (select) select.value = "";
  }

  function save() {
    let name = nameInput.value.trim();
    let phone = phoneInput.value.trim();
    if (!name) {
      errEl.textContent = t("customer_name_required");
      nameInput.focus();
      return;
    }
    if (!isValidPhone(phone)) {
      errEl.textContent = t("customer_invalid_phone");
      phoneInput.focus();
      return;
    }
    if (isDuplicateCustomerName(name, null)) {
      errEl.textContent = t("customer_duplicate_name");
      nameInput.focus();
      return;
    }
    let customer = {
      id: ++nextCustomerId,
      name: name,
      phone: phone,
      createdAt: new Date().toISOString()
    };
    customers.push(customer);
    if (!saveAll()) {
      customers.pop();
      if (nextCustomerId > 0) nextCustomerId--;
      return;
    }
    addAudit("customer_add", t("audit_d_customer_add", { name: name }));
    fillCustomerSelect(customer.id);
    overlay.remove();
    showToast(t("customer_added"), "success");
  }

  document.getElementById("newCustomerSave").addEventListener("click", save);
  document.getElementById("newCustomerCancel").addEventListener("click", cancel);
  phoneInput.addEventListener("keydown", function(e) {
    if (e.key === "Enter") { e.preventDefault(); save(); }
  });
  setTimeout(function() { nameInput.focus(); }, 50);
}

function buildSaleCard(sale) {
  let typeLabel = (sale.type === "wholesale") ? t("sale_type_label_wholesale") : t("sale_type_label_retail");
  let payLabel = (sale.payment === "credit")
    ? t("payment_label_credit") + " - " + (sale.customer || "")
    : t("payment_label_cash");
  let discountAmount = getSaleDiscount(sale);
  let discountHtml = "";
  if (discountAmount > 0) {
    discountHtml =
      '<span>' + escapePrint(t("sale_card_discount", {
        amount: discountAmount,
        currency: t("currency_" + getCurrencyCode())
      })) + '</span>';
  }

  return (
    '<div class="product">' +
      '<div class="product-details">' +
        '<span class="productName">' + escapePrint(sale.name) +
          ' <span style="font-size:10px; color:var(--text-muted);">(' +
          escapePrint(typeLabel) + ' - ' + escapePrint(payLabel) + ')</span></span>' +
        '<div class="product-meta">' +
          '<span>' + escapePrint(t("sale_card_qty", { num: sale.num })) + '</span>' +
          discountHtml +
          '<span>' + escapePrint(t("sale_card_total")) + ' <span class="productCost">' + escapePrint(sale.total) + ' ' + escapePrint(t("currency_" + getCurrencyCode())) + '</span></span>' +
        '</div>' +
      '</div>' +
      '<div class="product-actions">' +
        '<button class="printBtn" onclick="printReceiptById(' + Number(sale.id) + ')">' + escapePrint(t("btn_print")) + '</button>' +
        '<button class="deleteBtn" data-id="' + Number(sale.id) + '" onclick="returnSale(this)">' + escapePrint(t("btn_return")) + '</button>' +
      '</div>' +
    '</div>'
  );
}

function loadProducts() {
  let container = document.getElementById("byedProducts");
  if (!container) return;

  let reversed = products.slice().reverse();
  let html = "";
  for (let i = 0; i < reversed.length; i++) {
    html += buildSaleCard(reversed[i]);
  }
  container.innerHTML = html;
}

function buy() {
  sendAlert("buyAlert", "");

  let name = document.getElementById("nameArea").value.trim();
  let numRaw = document.getElementById("numArea").value.trim();
  let saleType = document.getElementById("saleType").value;
  let paymentType = document.getElementById("paymentType").value;
  let customerSelect = document.getElementById("customerSelect");
  let discountType = document.getElementById("discountType").value;
  let discountValueRaw = document.getElementById("discountValue").value.trim();

  if (!name) { sendAlert("buyAlert", t("err_product_name_required")); return false; }
  if (!numRaw) { sendAlert("buyAlert", t("err_qty_required")); return false; }

  let num = Number(numRaw);
  if (!Number.isFinite(num) || num <= 0) {
    sendAlert("buyAlert", t("err_qty_positive"));
    return false;
  }

  if (!searchForName(totalProducts, name)) {
    sendAlert("buyAlert", t("err_product_not_found", { name: name }));
    return false;
  }

  let totalStock = searchForCount(totalProducts, name);
  if (totalStock < num) {
    sendAlert("buyAlert", t("err_stock_not_enough", { count: totalStock }));
    return false;
  }

  let customer = null;
  if (paymentType === "credit") {
    let selectedId = customerSelect ? customerSelect.value : "";
    customer = (selectedId && selectedId !== "__new__") ? findCustomerById(selectedId) : null;
    if (!customer) {
      sendAlert("buyAlert", t("err_customer_required"));
      return false;
    }
  }

  let discountValue = 0;
  if (discountType !== "") {
    discountValue = Number(discountValueRaw);
    if (!Number.isFinite(discountValue) || discountValue < 0 ||
        (discountType === "percent" && discountValue > 100)) {
      sendAlert("buyAlert", t("err_discount_invalid"));
      return false;
    }
  }

  let cost = searchForCost(totalProducts, name);
  let price = (saleType === "wholesale")
    ? searchForWholesalePrice(totalProducts, name)
    : searchForRetailPrice(totalProducts, name);

  let subtotal = Math.round(num * price * 100) / 100;
  let discountResult = calculateDiscount(subtotal, discountType || null, discountValue);

  let sale = {
    id: ++nextSaleId,
    name: name,
    num: num,
    cost: cost,
    price: price,
    subtotal: subtotal,
    discountType: discountType || null,
    discountValue: discountType ? discountValue : 0,
    discountAmount: discountResult.discountAmount,
    total: discountResult.total,
    type: saleType,
    payment: paymentType,
    customer: (paymentType === "credit" && customer) ? customer.name : null,
    customerId: (paymentType === "credit" && customer) ? customer.id : null,
    date: new Date().toISOString()
  };

  products.push(sale);
  decreaseCount(totalProducts, name, num);

  if (paymentType === "credit" && customer) {
    debts.push({
      id: ++nextDebtId,
      saleId: sale.id,
      customerId: customer.id,
      customer: customer.name,
      amount: sale.total,
      date: sale.date,
      paid: false,
      paidDate: null
    });
  }

  if (!saveAll()) {
    loadAll();
    fillCustomerSelect();
    toggleCustomerField();
    loadProducts();
    return false;
  }
  addAudit("sale_add", t("audit_d_sale_add", {
    product: name,
    num: num,
    total: sale.total,
    currency: t("currency_" + getCurrencyCode()),
    payment: paymentType === "credit" ? t("payment_label_credit") : t("payment_label_cash")
  }));

  let container = document.getElementById("byedProducts");
  if (container) container.insertAdjacentHTML("afterbegin", buildSaleCard(sale));

  document.getElementById("nameArea").value = "";
  document.getElementById("numArea").value = "";
  document.getElementById("discountType").value = "";
  document.getElementById("discountValue").value = "";
  toggleDiscountField();
  if (customerSelect) customerSelect.value = "";
  document.getElementById("nameArea").focus();

  let remainingStock = totalStock - num;
  if (remainingStock <= 5) {
    setTimeout(function() {
      sendAlert("buyAlert", t("toast_remaining_low", { name: name, count: remainingStock }));
    }, 100);
  }

  showToast(t("toast_sale_added"), "success");
  if (paymentType === "credit" && customer) {
    showToast(t("toast_debt_created", {
      amount: sale.total,
      currency: t("currency_" + getCurrencyCode()),
      customer: customer.name
    }), "warning");
  }

  return true;
}

// ===== Return Dialog =====
function returnSale(btn) {
  let id = Number(btn.getAttribute("data-id"));
  openReturnSaleDialog(id, function() {
    loadProducts();
  });
}

// ===== Enter shortcut for buy() =====
document.addEventListener("keydown", function(e) {
  if (e.key !== "Enter") return;
  if (!document.getElementById("buyAlert")) return;
  if (document.querySelector(".confirm-overlay")) return;
  if (document.activeElement && document.activeElement.tagName === "BUTTON") return;
  if (document.activeElement && document.activeElement.tagName === "SELECT") return;

  let nameVal = document.getElementById("nameArea").value.trim();
  if (!nameVal) return;

  e.preventDefault();
  buy();
});
