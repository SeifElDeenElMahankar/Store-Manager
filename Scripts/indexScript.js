// ============================================
// indexScript.js - شاشة البيع (سلة + فواتير متعددة الأصناف)
// ============================================

let saleCart = [];

window.addEventListener("pageshow", function() {
  loadAll();
  fillCustomerSelect();
  toggleCustomerField();
  toggleDiscountField();
  renderCart();
  loadInvoices();
});

window.onDataReloaded = function() {
  fillCustomerSelect();
  toggleCustomerField();
  toggleDiscountField();
  renderCart();
  loadInvoices();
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

function getCartSubtotal() {
  let total = 0;
  for (let i = 0; i < saleCart.length; i++) {
    total += getItemSubtotal(saleCart[i]);
  }
  return Math.round(total * 100) / 100;
}

function getCartQtyFor(name) {
  let qty = 0;
  for (let i = 0; i < saleCart.length; i++) {
    if (saleCart[i].name === name) qty += Number(saleCart[i].num) || 0;
  }
  return qty;
}

function renderCart() {
  let container = document.getElementById("cartItems");
  if (!container) return;
  let currency = t("currency_" + getCurrencyCode());

  if (saleCart.length === 0) {
    container.innerHTML = '<p style="font-size:13px; color:var(--text-muted); text-align:center; padding:12px 0;">' +
      escapePrint(t("sale_cart_empty")) + '</p>';
  } else {
    let html = "";
    for (let i = 0; i < saleCart.length; i++) {
      let item = saleCart[i];
      let itemSub = getItemSubtotal(item);
      html +=
        '<div class="product cart-item">' +
          '<div class="product-details">' +
            '<span class="productName">' + escapePrint(item.name) + '</span>' +
            '<div class="product-meta">' +
              '<span>' + escapePrint(t("sale_card_qty", { num: item.num })) + '</span>' +
              '<span>' + escapePrint(getItemPrice(item).toFixed(2)) + ' × ' + escapePrint(item.num) + ' = ' + escapePrint(itemSub.toFixed(2)) + ' ' + escapePrint(currency) + '</span>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="deleteBtn" onclick="removeCartItem(' + i + ')">' + escapePrint(t("sale_cart_remove")) + '</button>' +
        '</div>';
    }
    container.innerHTML = html;
  }

  let totalEl = document.getElementById("cartTotal");
  if (totalEl) totalEl.textContent = formatNumber(getCartSubtotal()) + " " + currency;
}

function removeCartItem(index) {
  if (index < 0 || index >= saleCart.length) return false;
  saleCart.splice(index, 1);
  renderCart();
  showToast(t("sale_cart_item_removed"), "info");
  return true;
}

function pushCurrentProductToCart() {
  sendAlert("buyAlert", "");

  let name = document.getElementById("nameArea").value.trim();
  let numRaw = document.getElementById("numArea").value.trim();
  let saleType = document.getElementById("saleType").value;

  if (!name) { sendAlert("buyAlert", t("err_product_name_required")); return { ok: false }; }
  if (!numRaw) { sendAlert("buyAlert", t("err_qty_required")); return { ok: false }; }

  let num = Number(numRaw);
  if (!Number.isFinite(num) || num <= 0) {
    sendAlert("buyAlert", t("err_qty_positive"));
    return { ok: false };
  }

  if (!searchForName(totalProducts, name)) {
    sendAlert("buyAlert", t("err_product_not_found", { name: name }));
    return { ok: false };
  }

  let totalStock = searchForCount(totalProducts, name);
  let available = totalStock - getCartQtyFor(name);
  if (available < num) {
    sendAlert("buyAlert", t("err_stock_not_enough", { count: available }));
    return { ok: false };
  }

  let cost = searchForCost(totalProducts, name);
  let price = (saleType === "wholesale")
    ? searchForWholesalePrice(totalProducts, name)
    : searchForRetailPrice(totalProducts, name);
  let subtotal = Math.round(num * price * 100) / 100;

  let existing = -1;
  for (let i = 0; i < saleCart.length; i++) {
    if (saleCart[i].name === name && saleCart[i].type === saleType && Number(saleCart[i].price) === Number(price)) {
      existing = i;
      break;
    }
  }
  if (existing >= 0) {
    saleCart[existing].num = (Number(saleCart[existing].num) || 0) + num;
    saleCart[existing].subtotal = Math.round(saleCart[existing].num * Number(saleCart[existing].price) * 100) / 100;
  } else {
    saleCart.push({ name: name, num: num, cost: cost, price: price, subtotal: subtotal, type: saleType });
  }
  return { ok: true, name: name, num: num, type: saleType };
}

function addToCart() {
  let res = pushCurrentProductToCart();
  if (!res.ok) return false;
  document.getElementById("nameArea").value = "";
  document.getElementById("numArea").value = "";
  renderCart();
  showToast(t("sale_cart_item_added"), "success");
  document.getElementById("nameArea").focus();
  return true;
}

function buildInvoiceCard(invoice) {
  let currency = t("currency_" + getCurrencyCode());
  let typeLabel = (invoice.type === "wholesale") ? t("sale_type_label_wholesale") : t("sale_type_label_retail");
  let payLabel = (invoice.payment === "credit")
    ? t("payment_label_credit") + " - " + (invoice.customer || "")
    : t("payment_label_cash");
  let discountAmount = getInvoiceDiscount(invoice);
  let discountHtml = "";
  if (discountAmount > 0) {
    discountHtml =
      '<span>' + escapePrint(t("sale_card_discount", {
        amount: discountAmount,
        currency: currency
      })) + '</span>';
  }

  // المرتجع بيتخصم من الكارت، لكن الفاتورة نفسها بتفضل زي ما اتطبع
  let returnsTotal = getInvoiceReturnsTotal(invoice.id);
  let returnsHtml = "";
  if (returnsTotal > 0) {
    let returnLabel = invoice.payment === "credit" ? t("z_returns_credit") : t("z_returns_cash");
    returnsHtml = '<span style="color:var(--warning);">' + escapePrint(returnLabel) + ': -' + returnsTotal.toFixed(2) + ' ' + escapePrint(currency) + '</span>';
  }
  let netTotal = getInvoiceNetTotal(invoice);

  let itemsHtml = "";
  if (Array.isArray(invoice.items)) {
    for (let i = 0; i < invoice.items.length; i++) {
      let item = invoice.items[i];
      itemsHtml +=
        '<div class="invoice-item-line">' +
          '<span>' + escapePrint(item.name) + '</span>' +
          '<span>' + escapePrint(item.num) + ' × ' + getItemPrice(item).toFixed(2) + ' = ' + getItemSubtotal(item).toFixed(2) + ' ' + escapePrint(currency) + '</span>' +
        '</div>';
    }
  }

  return (
    '<div class="product">' +
      '<div class="product-details" style="flex:1; min-width:0;">' +
        '<span class="productName">#' + escapePrint(invoice.id) +
          ' <span style="font-size:10px; color:var(--text-muted);">(' +
          escapePrint(typeLabel) + ' - ' + escapePrint(payLabel) + ')</span></span>' +
        itemsHtml +
        '<div class="product-meta" style="flex-wrap:wrap;">' +
          '<span class="invoice-date">' + escapePrint(formatDateTimeShort(invoice.date)) + '</span>' +
          discountHtml +
          returnsHtml +
          '<span>' + escapePrint(t("sale_card_total")) + ' <span class="productCost">' + escapePrint(netTotal.toFixed(2)) + ' ' + escapePrint(currency) + '</span></span>' +
        '</div>' +
      '</div>' +
      '<div class="product-actions">' +
        '<button class="printBtn" onclick="printReceiptById(' + Number(invoice.id) + ')">' + escapePrint(t("btn_print")) + '</button>' +
        '<button class="deleteBtn" data-id="' + Number(invoice.id) + '" onclick="returnInvoice(this)">' + escapePrint(t("btn_return")) + '</button>' +
      '</div>' +
    '</div>'
  );
}

function loadInvoices() {
  let container = document.getElementById("byedProducts");
  if (!container) return;

  let reversed = invoices.slice().reverse();
  let html = "";
  for (let i = 0; i < reversed.length; i++) {
    html += buildInvoiceCard(reversed[i]);
  }
  container.innerHTML = html;
}

function buy() {
  sendAlert("buyAlert", "");

  // دعم الإدخال السريع: لو الحقول فيها بيانات، أضفها للسلة أولاً
  let nameVal = document.getElementById("nameArea").value.trim();
  let numVal = document.getElementById("numArea").value.trim();
  if (nameVal !== "" || numVal !== "") {
    let res = pushCurrentProductToCart();
    if (!res.ok) return false;
    document.getElementById("nameArea").value = "";
    document.getElementById("numArea").value = "";
    renderCart();
  }

  if (saleCart.length === 0) {
    sendAlert("buyAlert", t("sale_cart_empty_err"));
    return false;
  }

  let saleType = document.getElementById("saleType").value;
  let paymentType = document.getElementById("paymentType").value;
  let customerSelect = document.getElementById("customerSelect");
  let discountType = document.getElementById("discountType").value;
  let discountValueRaw = document.getElementById("discountValue").value.trim();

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

  let cartSubtotal = getCartSubtotal();
  let discountResult = calculateDiscount(cartSubtotal, discountType || null, discountValue);

  let itemsCopy = [];
  let totalQty = 0;
  let names = [];
  for (let i = 0; i < saleCart.length; i++) {
    let item = saleCart[i];
    itemsCopy.push({
      name: item.name,
      num: item.num,
      cost: item.cost,
      price: item.price,
      subtotal: getItemSubtotal(item),
      type: item.type
    });
    totalQty += Number(item.num) || 0;
    names.push(item.name);
  }

  let invoice = {
    id: ++nextInvoiceId,
    items: itemsCopy,
    subtotal: cartSubtotal,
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

  invoices.push(invoice);
  for (let i = 0; i < itemsCopy.length; i++) {
    decreaseCount(totalProducts, itemsCopy[i].name, itemsCopy[i].num);
  }

  if (paymentType === "credit" && customer) {
    debts.push({
      id: ++nextDebtId,
      invoiceId: invoice.id,
      customerId: customer.id,
      customer: customer.name,
      amount: invoice.total,
      payments: [],
      date: invoice.date,
      paid: false,
      paidDate: null
    });
  }

  if (!saveAll()) {
    loadAll();
    fillCustomerSelect();
    toggleCustomerField();
    toggleDiscountField();
    renderCart();
    loadInvoices();
    return false;
  }

  addAudit("sale_add", t("audit_d_sale_add", {
    product: names.join("، "),
    num: totalQty,
    total: invoice.total,
    currency: t("currency_" + getCurrencyCode()),
    payment: paymentType === "credit" ? t("payment_label_credit") : t("payment_label_cash")
  }));

  saleCart = [];
  renderCart();
  loadInvoices();

  document.getElementById("nameArea").value = "";
  document.getElementById("numArea").value = "";
  document.getElementById("discountType").value = "";
  document.getElementById("discountValue").value = "";
  toggleDiscountField();
  if (customerSelect) customerSelect.value = "";
  document.getElementById("nameArea").focus();

  let lowItem = null;
  let lowCount = 0;
  for (let i = 0; i < itemsCopy.length; i++) {
    let remaining = searchForCount(totalProducts, itemsCopy[i].name);
    if (remaining <= 5) { lowItem = itemsCopy[i].name; lowCount = remaining; break; }
  }
  if (lowItem) {
    setTimeout(function() {
      sendAlert("buyAlert", t("toast_remaining_low", { name: lowItem, count: lowCount }));
    }, 100);
  }

  showToast(t("toast_sale_added"), "success");
  if (paymentType === "credit" && customer) {
    showToast(t("toast_debt_created", {
      amount: invoice.total,
      currency: t("currency_" + getCurrencyCode()),
      customer: customer.name
    }), "warning");
  }

  return true;
}

// ===== Return Dialog =====
function returnInvoice(btn) {
  let id = Number(btn.getAttribute("data-id"));
  openReturnInvoiceDialog(id, function() {
    loadInvoices();
    renderCart();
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
