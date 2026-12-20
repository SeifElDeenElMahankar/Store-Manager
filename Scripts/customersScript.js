// ============================================
// customersScript.js - إدارة العملاء
// ============================================

window.addEventListener("pageshow", function() {
  loadAll();
  resetCustomerForm();
  renderCustomers();
});

window.onDataReloaded = function() {
  renderCustomers();
};

function getCustomerStats(customer) {
  let unpaid = 0;
  let creditCount = 0;

  for (let i = 0; i < debts.length; i++) {
    let d = debts[i];
    if (d.paid) continue;
    let match = false;
    if (d.customerId !== null && d.customerId !== undefined) {
      match = Number(d.customerId) === Number(customer.id);
    } else {
      match = String(d.customer || "").trim().toLowerCase() === String(customer.name || "").trim().toLowerCase();
    }
    if (match) unpaid += getDebtRemaining(d);
  }

  for (let i = 0; i < invoices.length; i++) {
    let inv = invoices[i];
    if (!inv || inv.payment !== "credit") continue;
    let match = false;
    if (inv.customerId !== null && inv.customerId !== undefined) {
      match = Number(inv.customerId) === Number(customer.id);
    } else {
      match = String(inv.customer || "").trim().toLowerCase() === String(customer.name || "").trim().toLowerCase();
    }
    if (match) creditCount++;
  }

  return { unpaid: unpaid, creditCount: creditCount };
}

function renderCustomers() {
  let tbody = document.getElementById("customersBody");
  if (!tbody) return;
  let search = (document.getElementById("customerSearch").value || "").trim().toLowerCase();
  let currency = t("currency_" + getCurrencyCode());
  let storeName = localStorage.getItem("storeName") || t("app_name");

  let html = "";
  let shown = 0;

  for (let i = 0; i < customers.length; i++) {
    let c = customers[i];
    let nameLower = String(c.name || "").toLowerCase();
    let phoneLower = String(c.phone || "").toLowerCase();
    if (search && nameLower.indexOf(search) === -1 && phoneLower.indexOf(search) === -1) continue;

    shown++;
    let stats = getCustomerStats(c);
    let waLink = "";
    if (c.phone && stats.unpaid > 0) {
      waLink = buildWhatsAppLink(c.phone, stats.unpaid, storeName);
    }
    let waBtn = waLink
      ? '<a class="btn-whatsapp" href="' + escapeAttr(waLink) + '" target="_blank" rel="noopener" title="' + escapeAttr(t("customers_whatsapp_title")) + '">' + escapePrint(t("btn_whatsapp")) + '</a>'
      : '';

    html +=
      '<tr>' +
        '<td class="row-num">' + shown + '</td>' +
        '<td class="cell-text">' + escapePrint(c.name) + '</td>' +
        '<td class="cell-text mono">' + escapePrint(c.phone || "-") + '</td>' +
        '<td class="cell-text mono" style="color:var(--warning); font-weight:600;">' + formatNumber(stats.unpaid) + ' ' + escapePrint(currency) + '</td>' +
        '<td class="cell-text mono" style="text-align:center;">' + stats.creditCount + '</td>' +
        '<td class="cell-actions">' +
          '<button class="btn-small" onclick="editCustomer(' + Number(c.id) + ')">' + escapePrint(t("btn_edit")) + '</button>' +
          '<button class="btn-small btn-danger-ghost" onclick="deleteCustomer(' + Number(c.id) + ')">' + escapePrint(t("btn_delete")) + '</button>' +
          waBtn +
        '</td>' +
      '</tr>';
  }

  if (shown === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--text-muted);">' + escapePrint(t("customers_empty")) + '</td></tr>';
  } else {
    tbody.innerHTML = html;
  }
}

function resetCustomerForm() {
  let editId = document.getElementById("customerEditId");
  let nameInput = document.getElementById("customerNameInput");
  let phoneInput = document.getElementById("customerPhoneInput");
  let title = document.getElementById("customerFormTitle");
  let saveBtn = document.getElementById("saveCustomerBtn");
  let cancelBtn = document.getElementById("cancelEditBtn");
  if (!editId) return;

  editId.value = "";
  nameInput.value = "";
  phoneInput.value = "";
  title.setAttribute("data-i18n", "customers_add_title");
  title.textContent = t("customers_add_title");
  saveBtn.setAttribute("data-i18n", "customers_add_btn");
  saveBtn.textContent = t("customers_add_btn");
  cancelBtn.style.display = "none";
}

function saveCustomer() {
  let editId = document.getElementById("customerEditId").value;
  let name = document.getElementById("customerNameInput").value.trim();
  let phone = document.getElementById("customerPhoneInput").value.trim();

  if (!name) {
    showToast(t("customer_name_required"), "error");
    return;
  }
  if (!isValidPhone(phone)) {
    showToast(t("customer_invalid_phone"), "error");
    return;
  }
  if (isDuplicateCustomerName(name, editId || null)) {
    showToast(t("customer_duplicate_name"), "error");
    return;
  }

  if (editId) {
    let customer = findCustomerById(editId);
    if (customer) {
      let oldName = customer.name || "";
      let oldLower = oldName.trim().toLowerCase();
      customer.name = name;
      customer.phone = phone;
      for (let i = 0; i < debts.length; i++) {
        let matchesId = debts[i].customerId !== null && debts[i].customerId !== undefined &&
          Number(debts[i].customerId) === Number(customer.id);
        let legacyName = (debts[i].customerId === null || debts[i].customerId === undefined) &&
          String(debts[i].customer || "").trim().toLowerCase() === oldLower;
        if (matchesId || legacyName) {
          debts[i].customer = name;
          if (legacyName) debts[i].customerId = customer.id;
        }
      }
      for (let i = 0; i < invoices.length; i++) {
        let inv = invoices[i];
        if (!inv) continue;
        let matchesId = inv.customerId !== null && inv.customerId !== undefined &&
          Number(inv.customerId) === Number(customer.id);
        let legacyName = (inv.customerId === null || inv.customerId === undefined) &&
          String(inv.customer || "").trim().toLowerCase() === oldLower;
        if (matchesId || legacyName) {
          inv.customer = name;
          if (legacyName) inv.customerId = customer.id;
        }
      }
      if (!saveAll()) {
        loadAll();
        resetCustomerForm();
        renderCustomers();
        return;
      }
      addAudit("customer_edit", t("audit_d_customer_edit", { name: name }));
      showToast(t("customer_updated"), "success");
    }
  } else {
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
    showToast(t("customer_added"), "success");
  }

  resetCustomerForm();
  renderCustomers();
}

function editCustomer(id) {
  let customer = findCustomerById(id);
  if (!customer) return;
  document.getElementById("customerEditId").value = String(customer.id);
  document.getElementById("customerNameInput").value = customer.name || "";
  document.getElementById("customerPhoneInput").value = customer.phone || "";
  let title = document.getElementById("customerFormTitle");
  title.setAttribute("data-i18n", "customers_edit_title");
  title.textContent = t("customers_edit_title");
  let saveBtn = document.getElementById("saveCustomerBtn");
  saveBtn.setAttribute("data-i18n", "customers_save_btn");
  saveBtn.textContent = t("customers_save_btn");
  document.getElementById("cancelEditBtn").style.display = "inline-block";
  document.getElementById("customerNameInput").focus();
}

function deleteCustomer(id) {
  let customer = findCustomerById(id);
  if (!customer) return;

  let customerLower = String(customer.name || "").trim().toLowerCase();
  let hasUnpaid = false;
  for (let i = 0; i < debts.length; i++) {
    let d = debts[i];
    if (!d || getDebtRemaining(d) <= 0) continue;
    let matchesId = d.customerId !== null && d.customerId !== undefined && Number(d.customerId) === Number(id);
    let legacyName = (d.customerId === null || d.customerId === undefined) &&
      String(d.customer || "").trim().toLowerCase() === customerLower;
    if (matchesId || legacyName) { hasUnpaid = true; break; }
  }
  if (hasUnpaid) {
    showToast(t("customer_delete_with_debts"), "warning");
    return;
  }

  showConfirm(t("customers_confirm_delete", { name: customer.name }), function() {
    for (let i = customers.length - 1; i >= 0; i--) {
      if (Number(customers[i].id) === Number(id)) customers.splice(i, 1);
    }
    for (let i = 0; i < debts.length; i++) {
      if (debts[i].customerId !== null && debts[i].customerId !== undefined &&
          Number(debts[i].customerId) === Number(id)) {
        debts[i].customerId = null;
      }
    }
    for (let i = 0; i < invoices.length; i++) {
      let inv = invoices[i];
      if (inv && inv.customerId !== null && inv.customerId !== undefined &&
          Number(inv.customerId) === Number(id)) {
        inv.customerId = null;
      }
    }
    if (!saveAll()) {
      loadAll();
      resetCustomerForm();
      renderCustomers();
      return;
    }
    addAudit("customer_delete", t("audit_d_customer_delete", { name: customer.name }));
    showToast(t("customer_deleted"), "success");
    resetCustomerForm();
    renderCustomers();
  });
}

document.addEventListener("DOMContentLoaded", function() {
  let saveBtn = document.getElementById("saveCustomerBtn");
  if (saveBtn) saveBtn.addEventListener("click", saveCustomer);
  let cancelBtn = document.getElementById("cancelEditBtn");
  if (cancelBtn) cancelBtn.addEventListener("click", resetCustomerForm);
  let search = document.getElementById("customerSearch");
  if (search) search.addEventListener("input", renderCustomers);
  let phoneInput = document.getElementById("customerPhoneInput");
  if (phoneInput) {
    phoneInput.addEventListener("keydown", function(e) {
      if (e.key === "Enter") { e.preventDefault(); saveCustomer(); }
    });
  }
});
