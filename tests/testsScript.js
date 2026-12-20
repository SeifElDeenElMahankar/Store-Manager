// ============================================
// testsScript.js - اختبارات منطقية + snapshot/restore
// ملاحظة: مجلد tests/ غير مربوط بالواجهة ويُستثنى من حزمة Desktop النهائية.
// ============================================
(function() {
  function snapshotLocalStorage() {
    let snap = {};
    for (let i = 0; i < localStorage.length; i++) {
      let key = localStorage.key(i);
      snap[key] = localStorage.getItem(key);
    }
    return snap;
  }

  function restoreLocalStorage(snap) {
    localStorage.clear();
    for (let key in snap) {
      if (Object.prototype.hasOwnProperty.call(snap, key)) {
        localStorage.setItem(key, snap[key]);
      }
    }
  }

  function resetState() {
    localStorage.clear();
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
    auditLog = [];
    nextAuditId = 0;
    totalProducts = [];
  }

  function assert(cond, message) {
    if (!cond) throw new Error(message || "assertion failed");
  }

  function approx(a, b, eps) {
    eps = eps === undefined ? 0.0001 : eps;
    return Math.abs(a - b) <= eps;
  }

  function makeItem(overrides) {
    let item = {
      name: "Test Product",
      num: 3,
      cost: 5,
      price: 10,
      subtotal: 30,
      type: "retail"
    };
    if (overrides) {
      for (let k in overrides) item[k] = overrides[k];
    }
    return item;
  }

  function makeInvoice(overrides) {
    let invoice = {
      id: 1,
      items: [makeItem()],
      subtotal: 30,
      discountType: null,
      discountValue: 0,
      discountAmount: 0,
      total: 30,
      type: "retail",
      payment: "cash",
      customer: null,
      customerId: null,
      date: new Date().toISOString()
    };
    if (overrides) {
      for (let k in overrides) invoice[k] = overrides[k];
    }
    return invoice;
  }

  // محاكاة QuotaExceededError على localStorage.setItem مع استرجاع آمن
  function withStorageQuotaError(callback) {
    let storage = localStorage;
    let original = storage.setItem;
    let patched = false;
    function fakeSetItem() {
      let err = new Error("QuotaExceededError");
      err.name = "QuotaExceededError";
      throw err;
    }

    try {
      storage.setItem = fakeSetItem;
      patched = (storage.setItem === fakeSetItem);
    } catch (e) {
      patched = false;
    }
    if (!patched) {
      try {
        Object.defineProperty(storage, "setItem", { value: fakeSetItem, configurable: true, writable: true });
        patched = (storage.setItem === fakeSetItem);
      } catch (e) {
        patched = false;
      }
    }
    if (!patched) throw new Error("Could not mock localStorage.setItem");

    try {
      return callback();
    } finally {
      try { storage.setItem = original; } catch (e) {}
      try {
        if (storage.setItem !== original) delete storage.setItem;
      } catch (e) {}
    }
  }

  let tests = [
    {
      name: "calculateDiscount",
      run: function() {
        let p = calculateDiscount(200, "percent", 10);
        assert(p.discountAmount === 20 && p.total === 180, "percent 10% of 200");

        let pClamp = calculateDiscount(200, "percent", 150);
        assert(pClamp.discountAmount === 200 && pClamp.total === 0, "percent clamped to 100%");

        let f = calculateDiscount(120, "fixed", 50);
        assert(f.discountAmount === 50 && f.total === 70, "fixed 50 off 120");

        let fClamp = calculateDiscount(40, "fixed", 100);
        assert(fClamp.discountAmount === 40 && fClamp.total === 0, "fixed clamped to subtotal");

        let none = calculateDiscount(100, null, 10);
        assert(none.discountAmount === 0 && none.total === 100, "no discount type");

        let neg = calculateDiscount(100, "fixed", -5);
        assert(neg.discountAmount === 0 && neg.total === 100, "negative fixed clamped to 0");

        return "percent/fixed/clamping OK";
      }
    },
    {
      name: "addPurchase (weighted average cost)",
      run: function() {
        resetState();
        totalProducts.push({ name: "Potato", count: 10, cost: 4, retailPrice: 8, wholesalePrice: 6 });
        let ok = addPurchase("Potato", 10, 6, "Supplier A", "restock");
        assert(ok === true, "addPurchase should succeed");
        let p = totalProducts[0];
        assert(p.count === 20, "stock count should be 20, got " + p.count);
        assert(approx(p.cost, 5), "weighted cost should be 5, got " + p.cost);
        assert(purchases.length === 1, "one purchase record");
        assert(purchases[0].total === 60, "purchase total 60");
        assert(purchases[0].supplier === "Supplier A", "supplier saved");
        assert(nextPurchaseId === 1, "nextPurchaseId incremented");

        assert(addPurchase("Potato", 0, 5, "", "") === false, "qty 0 rejected");
        assert(addPurchase("Potato", -2, 5, "", "") === false, "negative qty rejected");
        assert(addPurchase("Missing", 1, 5, "", "") === false, "unknown product rejected");
        assert(addPurchase("Potato", 1, -1, "", "") === false, "negative cost rejected");
        assert(purchases.length === 1, "invalid purchases not recorded");
        return "avg cost=5, count=20, invalid rejected";
      }
    },
    {
      name: "returnItemById (full return)",
      run: function() {
        resetState();
        totalProducts.push({ name: "Test Product", count: 7, cost: 5, retailPrice: 10, wholesalePrice: 8 });
        invoices.push(makeInvoice({
          id: 1, items: [makeItem({ num: 3 })], payment: "credit",
          customer: "Ahmed", customerId: 1
        }));
        debts.push({ id: 1, invoiceId: 1, customer: "Ahmed", customerId: 1, amount: 30, paid: false });
        nextInvoiceId = 1;
        nextDebtId = 1;

        let ok = returnItemById(1, 0, 3);
        assert(ok === true, "full return should succeed");
        // الفاتورة ثابتة: بتفضل كما اتطبع، وصافيها هو اللي بيبقى صفر
        assert(invoices.length === 1, "invoice stays (immutable), got " + invoices.length);
        assert(invoices[0].total === 30, "printed total untouched, got " + invoices[0].total);
        assert(getInvoiceNetTotal(invoices[0]) === 0, "net total 0, got " + getInvoiceNetTotal(invoices[0]));
        assert(totalProducts[0].count === 10, "stock restored fully, got " + totalProducts[0].count);
        assert(debts.length === 0, "linked credit debt removed");
        assert(returns.length === 1 && returns[0].qty === 3, "return record qty 3");
        assert(returns[0].amount === 30 && returns[0].wasCredit === true, "return amount/credit flag");
        assert(returns[0].invoiceId === 1 && returns[0].itemName === "Test Product", "return invoiceId/itemName");
        assert(returns[0].itemIndex === 0, "return itemIndex stored");
        assert(nextReturnId === 1, "nextReturnId incremented");

        assert(returnItemById(999, 0, 1) === false, "unknown invoice fails");
        assert(returnItemById(1, 0, 1) === false, "already fully returned fails");
        return "invoice kept with net 0, stock=10, debt removed";
      }
    },
    {
      name: "returnItemById (partial with discount)",
      run: function() {
        resetState();
        totalProducts.push({ name: "Test Product", count: 5, cost: 5, retailPrice: 10, wholesalePrice: 8 });
        invoices.push(makeInvoice({
          id: 1, items: [makeItem({ num: 5, subtotal: 50 })], subtotal: 50,
          discountType: "fixed", discountValue: 10, discountAmount: 10, total: 40,
          payment: "credit", customer: "Ahmed", customerId: 1
        }));
        debts.push({ id: 1, invoiceId: 1, customer: "Ahmed", customerId: 1, amount: 40, paid: false });
        nextInvoiceId = 1;
        nextDebtId = 1;

        let ok = returnItemById(1, 0, 2);
        assert(ok === true, "partial return should succeed");
        let inv = invoices[0];
        assert(inv.items[0].num === 5, "invoice quantity untouched, got " + inv.items[0].num);
        assert(approx(inv.total, 40), "printed total untouched (40), got " + inv.total);
        assert(approx(inv.subtotal, 50), "subtotal untouched (50), got " + inv.subtotal);
        assert(approx(inv.discountAmount, 10), "discount untouched (10), got " + inv.discountAmount);
        assert(totalProducts[0].count === 7, "stock increased by 2, got " + totalProducts[0].count);
        assert(debts.length === 1 && approx(debts[0].amount, 24), "debt updated to 24, got " + debts[0].amount);
        assert(returns.length === 1 && approx(returns[0].amount, 16), "refund amount 16, got " + returns[0].amount);
        assert(approx(getInvoiceNetTotal(inv), 24), "net = 40-16 = 24, got " + getInvoiceNetTotal(inv));

        assert(returnItemById(1, 0, 0) === false, "qty 0 rejected");
        assert(returnItemById(1, 0, 99) === false, "qty > remaining rejected");
        return "invoice untouched, net=24, debt=24, refund=16";
      }
    },
    {
      name: "returnItemById (legacy item without price/subtotal)",
      run: function() {
        resetState();
        totalProducts.push({ name: "Old Product", count: 0, cost: 4, retailPrice: 8, wholesalePrice: 7 });
        invoices.push(makeInvoice({
          id: 7,
          items: [{ name: "Old Product", num: 4, total: 40, type: "retail" }],
          subtotal: undefined,
          total: 40
        }));

        assert(returnItemById(7, 0, 1) === true, "legacy partial return succeeds");
        let inv = invoices[0];
        assert(inv.items[0].num === 4, "legacy invoice quantity untouched, got " + inv.items[0].num);
        assert(approx(inv.total, 40), "legacy printed total untouched, got " + inv.total);
        assert(returns[0].amount === 10, "legacy refund 10, got " + returns[0].amount);
        assert(approx(getInvoiceNetTotal(inv), 30), "legacy net 30, got " + getInvoiceNetTotal(inv));
        return "legacy net=30, refund=10";
      }
    },
    {
      name: "deleteInvoiceById erases invoice and restores stock",
      run: function() {
        resetState();
        totalProducts.push({ name: "Test Product", count: 2, cost: 5, retailPrice: 10, wholesalePrice: 8 });
        invoices.push(makeInvoice({ id: 5, items: [makeItem({ num: 2, subtotal: 20 })], subtotal: 20, total: 20, payment: "cash" }));
        invoices.push(makeInvoice({ id: 6, items: [makeItem({ num: 1, subtotal: 30, price: 30 })], subtotal: 30, total: 30, payment: "credit", customer: "Ali", customerId: 2 }));
        debts.push({ id: 1, invoiceId: 6, customer: "Ali", customerId: 2, amount: 30, paid: false });

        assert(deleteInvoiceById(5) === true, "cash invoice delete succeeds");
        assert(invoices.length === 1 && invoices[0].id === 6, "cash invoice removed, credit remains");
        assert(totalProducts[0].count === 4, "stock restored by 2, got " + totalProducts[0].count);
        // الحذف إزالة كاملة: مفيش مرتجع وهمي بيتسجل، فالكاش مابيتأثرش
        assert(returns.length === 0, "no phantom return recorded, got " + returns.length);
        let summary = getDaySummary(getTodayStr());
        assert(approx(summary.returnsCash, 0), "Z-report cash unaffected, got " + summary.returnsCash);

        assert(deleteInvoiceById(6) === true, "credit invoice delete succeeds");
        assert(invoices.length === 0, "credit invoice removed");
        assert(debts.length === 0, "linked debt removed");
        assert(returns.length === 0, "still no return rows");
        assert(deleteInvoiceById(999) === false, "unknown invoice returns false");
        return "delete erases invoice, stock restored, no cash movement";
      }
    },
    {
      name: "getDaySummary",
      run: function() {
        resetState();
        let today = getTodayStr();
        let yesterday = new Date(Date.now() - 86400000).toISOString();

        invoices.push(makeInvoice({
          id: 1, total: 90, subtotal: 100, discountAmount: 10,
          payment: "cash", date: new Date().toISOString()
        }));
        invoices.push(makeInvoice({
          id: 2, total: 50, subtotal: 50, discountAmount: 0,
          payment: "credit", date: new Date().toISOString()
        }));
        invoices.push(makeInvoice({
          id: 3, total: 500, subtotal: 500, payment: "cash", date: yesterday
        }));

        debts.push({ id: 1, amount: 70, paid: true, paidDate: new Date().toISOString() });
        debts.push({ id: 2, amount: 40, paid: true, paidDate: yesterday });
        debts.push({ id: 3, amount: 30, paid: false, paidDate: null });

        returns.push({ id: 1, amount: 15, wasCredit: false, date: new Date().toISOString() });
        returns.push({ id: 2, amount: 20, wasCredit: true, date: new Date().toISOString() });
        returns.push({ id: 3, amount: 99, wasCredit: false, date: yesterday });

        expenses.push({ id: 1, amount: 25, date: new Date().toISOString() });
        expenses.push({ id: 2, amount: 77, date: yesterday });

        let s = getDaySummary(today);
        assert(approx(s.salesCash, 90), "salesCash 90, got " + s.salesCash);
        assert(approx(s.salesCredit, 50), "salesCredit 50, got " + s.salesCredit);
        assert(approx(s.discounts, 10), "discounts 10, got " + s.discounts);
        assert(approx(s.collections, 70), "collections 70, got " + s.collections);
        assert(approx(s.returnsCash, 15), "returnsCash 15, got " + s.returnsCash);
        assert(approx(s.returnsCredit, 20), "returnsCredit 20, got " + s.returnsCredit);
        assert(approx(s.expenses, 25), "expenses 25, got " + s.expenses);
        return "cash=90 credit=50 disc=10 collections=70 returns=15/20 expenses=25";
      }
    },
    {
      name: "markDebtPaid",
      run: function() {
        resetState();
        debts.push({ id: 5, amount: 100, paid: false, paidDate: null });
        let before = Date.now();
        assert(markDebtPaid(5) === true, "existing debt marked");
        assert(debts[0].paid === true, "paid flag true");
        assert(typeof debts[0].paidDate === "string", "paidDate is string");
        assert(new Date(debts[0].paidDate).getTime() >= before, "paidDate is now");
        assert(markDebtPaid(999) === false, "unknown debt returns false");
        return "paid=true, paidDate set, unknown=false";
      }
    },
    {
      name: "getGrossProfit (multi-item invoices)",
      run: function() {
        resetState();
        invoices = [
          makeInvoice({
            id: 1,
            items: [
              makeItem({ name: "Legacy", num: 2, cost: 6, price: 10, subtotal: 20 }),
              makeItem({ name: "Legacy2", num: 3, cost: 5, price: 10, subtotal: 30 })
            ],
            subtotal: 50, total: 50
          })
        ];
        assert(approx(getGrossProfit(), 23), "multi-item gross profit should be 23, got " + getGrossProfit());
        invoices.push(makeInvoice({
          id: 2,
          items: [makeItem({ name: "Priced", num: 1, cost: 4, price: 10, subtotal: 10 })],
          subtotal: 10, total: 10
        }));
        assert(approx(getGrossProfit(), 29), "added invoice profit 6 -> 29, got " + getGrossProfit());
        return "multi-item cost/revenue profit=29";
      }
    },
    {
      name: "escapePrint",
      run: function() {
        assert(escapePrint("<b>A & B</b>") === "&lt;b&gt;A &amp; B&lt;/b&gt;", "escapes < > &");
        assert(escapePrint(123) === "123", "number stringified");
        return "&, <, > escaped";
      }
    },
    {
      name: "CSV export (escape + BOM + headers)",
      run: function() {
        resetState();
        assert(csvEscape("plain") === "plain", "plain unchanged");
        assert(csvEscape("a,b") === '"a,b"', "comma quoted");
        assert(csvEscape('say "hi"') === '"say ""hi"""', "quotes doubled");
        assert(csvEscape("line1\nline2") === '"line1\nline2"', "newline quoted");

        let csv = buildCSV(
          [{ name: 'A, "B"', amount: 10 }, { name: "سطر\nجديد", amount: 20 }],
          { name: "Name", amount: "Amount" }
        );
        assert(csv.charCodeAt(0) === 0xFEFF, "UTF-8 BOM at start");
        assert(csv.indexOf("Name,Amount") !== -1, "headers included");
        assert(csv.indexOf('"A, ""B""",10') !== -1, "row escaping applied");
        assert(csv.indexOf('"سطر\nجديد",20') !== -1, "UTF-8 content preserved");
        assert(typeof toCSVDownload === "function", "toCSVDownload exists");

        resetState();
        saveAll();
        assert(localStorage.getItem("invoices") === "[]", "saveAll writes invoices");
        assert(localStorage.getItem("customers") === "[]", "saveAll writes customers");
        assert(localStorage.getItem("auditLog") === "[]", "saveAll writes auditLog");
        assert(JSON.parse(localStorage.getItem("nextInvoiceId")) === 0, "saveAll writes nextInvoiceId");
        assert(localStorage.getItem("schema_version") === "4", "saveAll writes schema_version 4");
        loadAll();
        assert(Array.isArray(customers) && Array.isArray(auditLog), "loadAll loads new arrays");
        return "BOM, escaping, headers, saveAll/loadAll new keys OK";
      }
    },
    {
      name: "t() translation + fallback",
      run: function() {
        let originalLang = localStorage.getItem("lang");
        try {
          localStorage.setItem("lang", "ar");
          assert(t("app_name") === "نظام الإدارة", "Arabic default");
          assert(t("sale_card_total", { amount: 5 }) !== "sale_card_total", "interpolation/key lookup");

          let msg = t("wa_message", { amount: 50, currency: t("currency"), store: "Shop" });
          assert(msg.indexOf("50") !== -1 && msg.indexOf("Shop") !== -1 &&
                 msg.indexOf("{") === -1, "vars replaced: " + msg);

          assert(t("__missing_key__") === "__missing_key__", "missing key falls back to key");

          localStorage.setItem("lang", "en");
          assert(t("app_name") === "Store Manager", "English lookup");
          assert(t("currency") === "EGP", "English currency");

          I18N.__fallback_test = { ar: "عربي فقط" };
          localStorage.setItem("lang", "en");
          assert(t("__fallback_test") === "عربي فقط", "missing en falls back to ar");
          delete I18N.__fallback_test;

          assert(typeof applyTranslations === "function" && typeof setLanguage === "function", "i18n API present");
        } finally {
          if (originalLang === null) localStorage.removeItem("lang");
          else localStorage.setItem("lang", originalLang);
        }
        return "ar/en, vars, missing key, en→ar fallback OK";
      }
    },
    {
      name: "currency dynamic (storeCurrency -> t)",
      run: function() {
        let originalCur = localStorage.getItem("storeCurrency");
        let originalLang = localStorage.getItem("lang");
        try {
          localStorage.setItem("lang", "ar");
          localStorage.setItem("storeCurrency", "SAR");
          assert(getCurrencyCode() === "SAR", "getCurrencyCode returns SAR");
          assert(t("currency_SAR") === "ر.س", "t(currency_SAR) Arabic symbol");
          assert(t("currency") === "ر.س", "t(currency) follows storeCurrency (ar)");

          localStorage.setItem("lang", "en");
          assert(t("currency_SAR") === "SAR", "t(currency_SAR) English code");
          assert(t("currency") === "SAR", "t(currency) follows storeCurrency (en)");

          localStorage.setItem("storeCurrency", "USD");
          localStorage.setItem("lang", "ar");
          assert(t("currency_USD") === "$", "USD Arabic symbol");
          assert(t("currency") === "$", "t(currency) = $");
          localStorage.setItem("lang", "en");
          assert(t("currency_USD") === "USD", "USD English code");
          assert(t("currency") === "USD", "t(currency) = USD (en)");

          localStorage.setItem("lang", "ar");
          localStorage.setItem("storeCurrency", "EGP");
          assert(t("currency_EGP") === "ج.م", "EGP Arabic symbol");
          assert(t("currency") === "ج.م", "t(currency) = EGP default");
        } finally {
          if (originalCur === null) localStorage.removeItem("storeCurrency");
          else localStorage.setItem("storeCurrency", originalCur);
          if (originalLang === null) localStorage.removeItem("lang");
          else localStorage.setItem("lang", originalLang);
        }
        return "SAR/USD/EGP dynamic currency OK";
      }
    },
    {
      name: "addAudit + saveAll/loadAll (no lost logs)",
      run: function() {
        resetState();
        addAudit("sale_add", "first");
        addAudit("sale_return", "second");
        assert(auditLog.length === 2, "auditLog memory length 2");
        assert(nextAuditId === 2, "nextAuditId memory 2");

        assert(saveAll() !== false, "saveAll succeeds");
        let stored = JSON.parse(localStorage.getItem("auditLog") || "[]");
        assert(stored.length === 2, "localStorage auditLog length 2");

        auditLog = [];
        nextAuditId = 0;
        loadAll();
        assert(auditLog.length === 2, "loadAll restores 2 audit entries, got " + auditLog.length);
        assert(auditLog[0].details === "first" && auditLog[1].details === "second", "audit details preserved");
        assert(nextAuditId === 2, "nextAuditId loaded 2");
        return "2 audit entries survive saveAll + loadAll";
      }
    },
    {
      name: "addAudit + new customer keys",
      run: function() {
        resetState();
        addAudit("sale_add", "details here");
        assert(auditLog.length === 1, "auditLog length 1");
        assert(auditLog[0].id === 1 && auditLog[0].action === "sale_add", "audit entry fields");
        let saved = JSON.parse(localStorage.getItem("auditLog") || "[]");
        assert(saved.length === 1 && saved[0].details === "details here", "audit written directly to localStorage");
        assert(JSON.parse(localStorage.getItem("nextAuditId")) === 1, "nextAuditId persisted");

        let c = { id: ++nextCustomerId, name: "Ali", phone: "01000000000", createdAt: new Date().toISOString() };
        customers.push(c);
        saveAll();
        assert(JSON.parse(localStorage.getItem("customers"))[0].name === "Ali", "customer saved");
        assert(JSON.parse(localStorage.getItem("nextCustomerId")) === 1, "nextCustomerId saved");
        assert(findCustomerById(1).name === "Ali", "findCustomerById works");
        return "audit persisted, customers/nextCustomerId OK";
      }
    },
    {
      name: "saveAll handles QuotaExceededError",
      run: function() {
        resetState();
        let originalToast = showToast;
        let toasts = [];
        try {
          showToast = function(msg) { toasts.push(msg); };
          let result = null;
          let thrown = false;
          withStorageQuotaError(function() {
            try {
              result = saveAll();
            } catch (e) {
              thrown = true;
            }
          });
          assert(thrown === false, "saveAll must not throw uncaught exception");
          assert(result === false, "saveAll returns false when quota fails");
          assert(toasts.length >= 1, "toast notification called");
          assert(toasts[0].indexOf("المساحة") !== -1 || toasts[0].indexOf("Storage") !== -1, "storage warning text: " + toasts[0]);
        } finally {
          showToast = originalToast;
        }
        return "QuotaExceeded caught + warning toast";
      }
    },
    {
      name: "schema migration (legacy data -> v4)",
      run: function() {
        resetState();
        localStorage.clear();
        localStorage.setItem("products", JSON.stringify([{
          id: 1, name: "Legacy", num: 2, total: 20,
          type: "retail", payment: "cash", date: new Date().toISOString()
        }]));
        localStorage.setItem("nextSaleId", JSON.stringify(1));
        localStorage.setItem("totalProducts", JSON.stringify([{ name: "Legacy", count: 5 }]));
        localStorage.setItem("debts", JSON.stringify([{ id: 1, saleId: 1, customer: "Omar", amount: 10 }]));
        localStorage.setItem("returns", JSON.stringify([{ id: 1, saleId: 1, productName: "Legacy", qty: 1, amount: 10, date: new Date().toISOString() }]));
        assert(localStorage.getItem("schema_version") === null, "legacy data has no schema_version");

        loadAll();
        assert(localStorage.getItem("schema_version") === "4", "schema_version upgraded to 4");
        assert(getSchemaVersion() === 4, "getSchemaVersion returns 4");
        assert(invoices.length === 1, "legacy sale converted to invoice");
        let inv = invoices[0];
        assert(inv.id === 1 && inv.items.length === 1, "invoice id/items preserved");
        assert(inv.items[0].name === "Legacy" && inv.items[0].num === 2, "item fields migrated");
        assert(inv.items[0].price === 10, "legacy price derived = 10, got " + inv.items[0].price);
        assert(inv.items[0].subtotal === 20, "legacy subtotal initialized");
        assert(inv.subtotal === 20 && inv.total === 20, "invoice totals migrated");
        assert(inv.discountType === null && inv.discountValue === 0 && inv.discountAmount === 0, "legacy discount defaults");
        assert(inv.customerId === null, "legacy customerId null");
        assert(totalProducts[0].cost === 0 && totalProducts[0].retailPrice === 0 && totalProducts[0].wholesalePrice === 0, "product defaults added");
        assert(totalProducts[0].id === 1 && totalProducts[0].barcode === "P0001", "v3 product id/barcode added");
        assert(debts[0].customerId === null && debts[0].paid === false && debts[0].paidDate === null, "debt defaults added");
        assert(debts[0].invoiceId === 1 && debts[0].saleId === undefined, "debt saleId -> invoiceId");
        assert(returns[0].invoiceId === 1 && returns[0].saleId === undefined, "return saleId -> invoiceId");
        assert(returns[0].itemName === "Legacy", "return itemName added");
        assert(nextInvoiceId === 1, "nextInvoiceId migrated from nextSaleId, got " + nextInvoiceId);
        let savedInvoices = JSON.parse(localStorage.getItem("invoices"));
        assert(savedInvoices.length === 1 && savedInvoices[0].items[0].price === 10, "migration saved invoices");
        assert(localStorage.getItem("products") === null, "legacy products key removed after save");
        assert(localStorage.getItem("nextSaleId") === null, "legacy nextSaleId key removed after save");
        return "missing schema_version -> migrated & saved v4 invoices";
      }
    },
    {
      name: "WhatsApp countryCode (20/966/971)",
      run: function() {
        let originalCode = localStorage.getItem("countryCode");
        try {
          localStorage.removeItem("countryCode");
          assert(normalizePhoneForWhatsApp("01012345678") === "201012345678", "default countryCode 20");

          localStorage.setItem("countryCode", "20");
          assert(normalizePhoneForWhatsApp("01012345678") === "201012345678", "countryCode 20");

          localStorage.setItem("countryCode", "966");
          assert(normalizePhoneForWhatsApp("0501234567") === "966501234567", "countryCode 966: " + normalizePhoneForWhatsApp("0501234567"));
          assert(normalizePhoneForWhatsApp("+966 50 123 4567") === "966501234567", "already international 966 kept");

          localStorage.setItem("countryCode", "971");
          assert(normalizePhoneForWhatsApp("0501234567") === "971501234567", "countryCode 971: " + normalizePhoneForWhatsApp("0501234567"));

          localStorage.setItem("countryCode", "20");
          assert(normalizePhoneForWhatsApp("+20 1012345678") === "201012345678", "digits only + 20");
          assert(normalizePhoneForWhatsApp("") === "", "empty phone -> empty");
        } finally {
          if (originalCode === null) localStorage.removeItem("countryCode");
          else localStorage.setItem("countryCode", originalCode);
        }
        return "20/966/971 country codes normalized";
      }
    },
    {
      name: "WhatsApp + Code128B barcode",
      run: function() {
        let originalCode = localStorage.getItem("countryCode");
        try {
          localStorage.removeItem("countryCode");
          assert(normalizePhoneForWhatsApp("01012345678") === "201012345678", "0→20 normalization");
          assert(normalizePhoneForWhatsApp("+20 1012345678") === "201012345678", "digits only");
          let link = buildWhatsAppLink("01012345678", 25, "MyShop");
          assert(link.indexOf("https://wa.me/201012345678?text=") === 0, "wa.me link: " + link);
          let decoded = decodeURIComponent(link.split("?text=")[1]);
          assert(decoded.indexOf("25") !== -1 && decoded.indexOf("MyShop") !== -1, "message has amount/store");
        } finally {
          if (originalCode === null) localStorage.removeItem("countryCode");
          else localStorage.setItem("countryCode", originalCode);
        }

        let svg = generateBarcodeSVG("ABC-123");
        assert(svg.indexOf("<svg") === 0 && svg.indexOf("<rect") !== -1, "SVG generated");
        assert(svg.indexOf("ABC-123") !== -1, "label text included");
        let svg2 = generateBarcodeSVG("ABC-123");
        assert(svg === svg2, "deterministic output");
        assert(generateBarcodeSVG("") === "", "empty input returns empty");
        return "phone=201012345678, svg bars=" + (svg.match(/<rect/g) || []).length;
      }
    },
    {
      name: "escapePrint/escapeAttr quotes + formatNumber",
      run: function() {
        assert(escapePrint('a"b\'c') === "a&quot;b&#39;c", "escapePrint quotes: " + escapePrint('a"b\'c'));
        assert(escapeAttr('a"b\'c') === "a&quot;b&#39;c", "escapeAttr quotes: " + escapeAttr('a"b\'c'));
        let originalLang = localStorage.getItem("lang");
        try {
          localStorage.setItem("lang", "en");
          assert(formatNumber(1234.5) === "1,234.5", "en formatNumber commas: " + formatNumber(1234.5));
          assert(formatNumber(1234.5, { maximumFractionDigits: 1 }) === "1,234.5", "formatNumber options");
          assert(formatNumber("not-a-number") === "0", "formatNumber invalid -> 0");
        } finally {
          if (originalLang === null) localStorage.removeItem("lang");
          else localStorage.setItem("lang", originalLang);
        }
        return "quotes escaped, en number formatting OK";
      }
    },
    {
      name: "CSV formula injection guard",
      run: function() {
        assert(csvEscape("=1+2") === "'=1+2", "= prefixed");
        assert(csvEscape("+cmd") === "'+cmd", "+ prefixed");
        // الأرقام السالبة بتفضل رقم عشان إكسل يجمعها، وأي حاجة تانية بتتحمي زي الأول
        assert(csvEscape("-1") === "-1", "-number stays numeric, got " + csvEscape("-1"));
        assert(csvEscape("-21.25") === "-21.25", "-decimal stays numeric");
        assert(csvEscape("-1+2") === "'-1+2", "- formula payload still prefixed");
        assert(csvEscape("@SUM(A1)") === "'@SUM(A1)", "@ prefixed");
        assert(csvEscape("\tfoo") === "'\tfoo", "tab prefixed");
        assert(csvEscape("safe") === "safe", "safe text unchanged");
        assert(csvEscape("=1,2") === '"\'=1,2"', "formula with comma quoted: " + csvEscape("=1,2"));
        return "formula-leading cells neutralized";
      }
    },
    {
      name: "readSavedValue rejects wrong types",
      run: function() {
        let snap = snapshotLocalStorage();
        try {
          localStorage.setItem("t_bad_json", "{bad");
          assert(readSavedValue("t_bad_json", 5, "number") === 5, "bad json fallback");
          localStorage.setItem("t_arr", JSON.stringify({ a: 1 }));
          assert(Array.isArray(readSavedValue("t_arr", [], "array")) && readSavedValue("t_arr", [], "array").length === 0, "object rejected for array");
          localStorage.setItem("t_num", JSON.stringify(-3));
          assert(readSavedValue("t_num", 7, "number") === 7, "negative number rejected");
          localStorage.setItem("t_num2", JSON.stringify("abc"));
          assert(readSavedValue("t_num2", 7, "number") === 7, "NaN rejected");
          localStorage.setItem("t_ok", JSON.stringify(4));
          assert(readSavedValue("t_ok", 7, "number") === 4, "valid number loaded");
          assert(readSavedValue("t_missing", 9, "number") === 9, "missing key fallback");
        } finally {
          restoreLocalStorage(snap);
        }
        return "wrong JSON/types fall back safely";
      }
    },
    {
      name: "saveAll rollback on partial storage failure",
      run: function() {
        let snap = snapshotLocalStorage();
        let storage = localStorage;
        let originalSet = storage.setItem;
        try {
          resetState();
          invoices = [makeInvoice({ id: 1, total: 10 })];
          saveAll();
          let oldInvoicesRaw = storage.getItem("invoices");
          invoices.push(makeInvoice({ id: 2, name: "New", total: 50 }));
          let originalToast = showToast;
          let toasts = [];
          showToast = function(msg) { toasts.push(msg); };
          function failingSet(key, value) {
            if (key === "auditLog") {
              let err = new Error("QuotaExceededError");
              err.name = "QuotaExceededError";
              throw err;
            }
            return originalSet.call(storage, key, value);
          }
          let patched = false;
          try {
            storage.setItem = failingSet;
            patched = (storage.setItem === failingSet);
          } catch (e) { patched = false; }
          if (!patched) {
            try { Object.defineProperty(storage, "setItem", { value: failingSet, configurable: true, writable: true }); patched = true; } catch (e) {}
          }
          assert(patched, "could mock setItem");
          let ok;
          try {
            ok = saveAll();
          } finally {
            try { storage.setItem = originalSet; } catch (e) {}
            try { if (storage.setItem !== originalSet) delete storage.setItem; } catch (e) {}
            showToast = originalToast;
          }
          assert(ok === false, "saveAll returns false on partial failure");
          assert(storage.getItem("invoices") === oldInvoicesRaw, "invoices rolled back after failure");
          assert(toasts.length >= 1, "failure toast shown");
        } finally {
          try { storage.setItem = originalSet; } catch (e) {}
          restoreLocalStorage(snap);
        }
        return "partial write failure rolled back all keys";
      }
    },
    {
      name: "migration v2 -> v4 (barcode/id stable & unique)",
      run: function() {
        let snap = snapshotLocalStorage();
        try {
          resetState();
          localStorage.clear();
          localStorage.setItem("schema_version", "2");
          localStorage.setItem("nextProductId", "3");
          localStorage.setItem("totalProducts", JSON.stringify([
            { name: "NoId", count: 2, cost: 1, retailPrice: 2, wholesalePrice: 1 },
            { id: 5, name: "HasId", barcode: "CUSTOM", count: 1, cost: 1, retailPrice: 2, wholesalePrice: 1 }
          ]));
          loadAll();
          assert(getSchemaVersion() === 4, "version bumped to 4");
          assert(totalProducts[0].id === 6, "missing id generated after max id, got " + totalProducts[0].id);
          assert(totalProducts[0].barcode === "P0006", "barcode derived from id, got " + totalProducts[0].barcode);
          assert(totalProducts[1].id === 5 && totalProducts[1].barcode === "CUSTOM", "existing id/barcode preserved");
          assert(nextProductId === 6, "nextProductId advanced, got " + nextProductId);
          assert(Array.isArray(invoices) && invoices.length === 0, "empty invoices array");
        } finally {
          restoreLocalStorage(snap);
        }
        return "v2->v4 assigns unique id/barcode and preserves existing";
      }
    },
    {
      name: "returnItemById (credit paid refund + partial unpaid)",
      run: function() {
        let snap = snapshotLocalStorage();
        try {
          resetState();
          let iso = new Date().toISOString();
          totalProducts = [{ id: 1, name: "P", count: 2, cost: 4, retailPrice: 10, wholesalePrice: 8, barcode: "P0001" }];
          invoices = [makeInvoice({
            id: 7,
            items: [makeItem({ name: "P", num: 2, cost: 4, price: 10, subtotal: 20 })],
            subtotal: 20, total: 20, payment: "credit", customer: "Ali", customerId: 3, date: iso
          })];
          debts = [{ id: 1, invoiceId: 7, customerId: 3, customer: "Ali", amount: 20, date: iso, paid: true, paidDate: iso }];
          nextProductId = 1; nextInvoiceId = 7; nextReturnId = 0; nextDebtId = 1;
          assert(returnItemById(7, 0, 2) === true, "full return succeeds");
          assert(invoices.length === 1 && getInvoiceNetTotal(invoices[0]) === 0, "invoice kept with net 0");
          assert(totalProducts[0].count === 4, "stock restored to 4");
          assert(returns.length === 1 && returns[0].amount === 20 && returns[0].wasCredit === true, "full return logged");
          assert(returns[0].itemName === "P" && returns[0].invoiceId === 7, "full return itemName/invoiceId");
          assert(debts.length === 2, "paid debt kept + refund entry, got " + debts.length);
          assert(debts[0].amount === 20 && debts[0].paid === true, "original paid debt untouched");
          assert(debts[1].amount === -20 && debts[1].refund === true && debts[1].paid === true, "negative refund entry created");
          assert(debts[1].invoiceId === 7, "refund entry linked to invoiceId");

          resetState();
          totalProducts = [{ id: 1, name: "Q", count: 1, cost: 5, retailPrice: 10, wholesalePrice: 8, barcode: "P0001" }];
          invoices = [makeInvoice({
            id: 8,
            items: [makeItem({ name: "Q", num: 3, cost: 5, price: 10, subtotal: 30 })],
            subtotal: 30, total: 30, payment: "credit", customer: "Sara", customerId: 4, date: iso
          })];
          debts = [{ id: 1, invoiceId: 8, customerId: 4, customer: "Sara", amount: 30, date: iso, paid: false, paidDate: null }];
          nextProductId = 1; nextInvoiceId = 8; nextReturnId = 0; nextDebtId = 1;
          assert(returnItemById(8, 0, 1) === true, "partial return succeeds");
          let inv = invoices[0];
          assert(inv.items[0].num === 3 && inv.total === 30, "invoice untouched (qty 3 / total 30)");
          assert(totalProducts[0].count === 2, "stock restored by 1");
          assert(debts.length === 1 && approx(debts[0].amount, 20), "unpaid debt reduced to 20, got " + debts[0].amount);
          assert(returns[0].itemName === "Q" && returns[0].invoiceId === 8, "partial return itemName/invoiceId");
          assert(lastReturnError === "", "no error flag");
        } finally {
          restoreLocalStorage(snap);
        }
        return "ok";
      }
    },
    {
      name: "getDaySummary ignores same-day returns",
      run: function() {
        let snap = snapshotLocalStorage();
        try {
          resetState();
          let today = getTodayStr();
          let now = new Date();
          let yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
          let todayIso = today + "T12:00:00";
          invoices = [makeInvoice({ id: 1, items: [makeItem({ name: "A", num: 1, price: 100, subtotal: 100 })], subtotal: 100, total: 100, payment: "cash", date: todayIso })];
          returns = [
            { id: 1, invoiceId: 1, itemName: "A", qty: 1, amount: 100, wasCredit: false, originalSaleDate: todayIso, date: todayIso },
            { id: 2, invoiceId: 2, itemName: "B", qty: 1, amount: 25, wasCredit: false, originalSaleDate: yesterday.toISOString(), date: todayIso }
          ];
          debts = [{ id: 1, amount: 30, paid: true, paidDate: todayIso, date: yesterday.toISOString() }];
          expenses = [{ id: 1, amount: 10, date: todayIso }];
          let sum = getDaySummary(today);
          assert(approx(sum.salesCash, 100), "salesCash 100, got " + sum.salesCash);
          assert(approx(sum.returnsCash, 25), "same-day return ignored, yesterday return counted: " + sum.returnsCash);
          assert(approx(sum.collections, 30), "collections counted");
          assert(approx(sum.expenses, 10), "expenses counted");
        } finally {
          restoreLocalStorage(snap);
        }
        return "same-day returns not double-counted";
      }
    },
    {
      name: "checkPinLock skips tests page",
      run: function() {
        let snap = snapshotLocalStorage();
        let pin = localStorage.getItem("pin");
        let unlocked = sessionStorage.getItem("pinUnlocked");
        try {
          localStorage.setItem("pin", "1234");
          sessionStorage.removeItem("pinUnlocked");
          checkPinLock();
          if (/\/tests\/test\.html$/i.test(location.pathname)) {
            assert(!document.getElementById("pin-lock-overlay"), "overlay must not show on tests page");
          }
        } finally {
          if (pin === null) localStorage.removeItem("pin"); else localStorage.setItem("pin", pin);
          if (unlocked === null) sessionStorage.removeItem("pinUnlocked"); else sessionStorage.setItem("pinUnlocked", unlocked);
          restoreLocalStorage(snap);
        }
        return "tests page exempt from PIN lock";
      }
    },
    {
      name: "multi-item invoice totals + per-item return",
      run: function() {
        let snap = snapshotLocalStorage();
        try {
          resetState();
          let iso = new Date().toISOString();
          totalProducts = [
            { id: 1, name: "A", count: 1, cost: 4, retailPrice: 10, wholesalePrice: 8, barcode: "P0001" },
            { id: 2, name: "B", count: 0, cost: 10, retailPrice: 30, wholesalePrice: 25, barcode: "P0002" }
          ];
          let items = [
            makeItem({ name: "A", num: 2, cost: 4, price: 10, subtotal: 20 }),
            makeItem({ name: "B", num: 1, cost: 10, price: 30, subtotal: 30 })
          ];
          let discount = calculateDiscount(50, "percent", 10);
          assert(discount.discountAmount === 5 && discount.total === 45, "cart discount 10% of 50 -> 5 / 45");
          let inv = makeInvoice({
            id: 1, items: items, subtotal: 50, discountType: "percent", discountValue: 10,
            discountAmount: discount.discountAmount, total: discount.total, payment: "credit",
            customer: "Omar", customerId: 1, date: iso
          });
          invoices = [inv];
          debts = [{ id: 1, invoiceId: 1, customerId: 1, customer: "Omar", amount: 45, date: iso, paid: false, paidDate: null }];
          nextInvoiceId = 1; nextDebtId = 1; nextReturnId = 0;

          assert(getInvoiceSubtotal(inv) === 50, "invoice subtotal sum items = 50");
          assert(getInvoiceDiscount(inv) === 5, "invoice discount = 5");
          assert(getInvoiceItemsQty(inv) === 3, "invoice total qty = 3");
          assert(approx(getItemNetTotal(inv, inv.items[0]), 18), "A net share = 18, got " + getItemNetTotal(inv, inv.items[0]));
          assert(approx(getItemNetTotal(inv, inv.items[1]), 27), "B net share = 27, got " + getItemNetTotal(inv, inv.items[1]));

          // إرجاع كمية 1 من الصنف A
          assert(returnItemById(1, 0, 1) === true, "partial return item A succeeds");
          assert(inv.items.length === 2 && inv.items[0].num === 2, "invoice items untouched, got A qty " + inv.items[0].num);
          assert(totalProducts[0].count === 2, "stock A +1");
          assert(approx(inv.subtotal, 50), "printed subtotal untouched, got " + inv.subtotal);
          assert(approx(inv.total, 45), "printed total untouched, got " + inv.total);
          assert(approx(returns[0].amount, 9), "A refund 9, got " + returns[0].amount);
          assert(approx(debts[0].amount, 36), "debt reduced to 36, got " + debts[0].amount);
          assert(approx(getInvoiceNetTotal(inv), 36), "net 36, got " + getInvoiceNetTotal(inv));

          // إرجاع كمية 1 من الصنف B
          assert(returnItemById(1, 1, 1) === true, "return item B succeeds");
          assert(inv.items.length === 2 && inv.items[1].name === "B", "items stay in place");
          assert(totalProducts[1].count === 1, "stock B +1");
          assert(approx(getInvoiceNetTotal(inv), 9), "net after both returns = 9, got " + getInvoiceNetTotal(inv));
          assert(approx(debts[0].amount, 9), "debt after both returns = 9, got " + debts[0].amount);
        } finally {
          restoreLocalStorage(snap);
        }
        return "ok";
      }
    },
    {
      name: "deleteInvoiceById (multi-item)",
      run: function() {
        let snap = snapshotLocalStorage();
        try {
          resetState();
          totalProducts = [
            { id: 1, name: "A", count: 0, cost: 4, retailPrice: 10, wholesalePrice: 8, barcode: "P0001" },
            { id: 2, name: "B", count: 1, cost: 10, retailPrice: 30, wholesalePrice: 25, barcode: "P0002" }
          ];
          invoices = [makeInvoice({
            id: 9,
            items: [
              makeItem({ name: "A", num: 2, cost: 4, price: 10, subtotal: 20 }),
              makeItem({ name: "B", num: 2, cost: 10, price: 30, subtotal: 60 })
            ],
            subtotal: 80, total: 80, payment: "cash"
          })];
          nextInvoiceId = 9; nextReturnId = 0;
          assert(deleteInvoiceById(9) === true, "multi-item invoice delete succeeds");
          assert(invoices.length === 0, "invoice removed");
          assert(returns.length === 0, "no phantom returns, got " + returns.length);
          assert(totalProducts[0].count === 2 && totalProducts[1].count === 3, "stock restored for both items");
          let sum = getDaySummary(getTodayStr());
          assert(approx(sum.returnsCash, 0), "Z-report cash unaffected");
        } finally {
          restoreLocalStorage(snap);
        }
        return "ok";
      }
    },
    {
      name: "migration v3 -> v4 (products -> invoices, refs -> invoiceId)",
      run: function() {
        let snap = snapshotLocalStorage();
        try {
          resetState();
          localStorage.clear();
          localStorage.setItem("schema_version", "3");
          localStorage.setItem("products", JSON.stringify([
            { id: 3, name: "A", num: 2, cost: 4, price: 10, subtotal: 20, discountType: "fixed", discountValue: 2, discountAmount: 2, total: 18, type: "retail", payment: "credit", customer: "Ali", customerId: 7, date: "2026-01-01T10:00:00.000Z" },
            { id: 5, name: "B", num: 1, cost: 5, total: 12, type: "wholesale", payment: "cash", date: "2026-01-02T10:00:00.000Z" }
          ]));
          localStorage.setItem("nextSaleId", "5");
          localStorage.setItem("totalProducts", JSON.stringify([
            { id: 1, name: "A", barcode: "P0001", count: 3, cost: 4, retailPrice: 10, wholesalePrice: 8 },
            { id: 2, name: "B", barcode: "P0002", count: 4, cost: 5, retailPrice: 12, wholesalePrice: 10 }
          ]));
          localStorage.setItem("debts", JSON.stringify([
            { id: 1, saleId: 3, customerId: 7, customer: "Ali", amount: 18, date: "2026-01-01T10:00:00.000Z", paid: false, paidDate: null }
          ]));
          localStorage.setItem("returns", JSON.stringify([
            { id: 1, saleId: 3, productName: "A", qty: 1, amount: 9, wasCredit: true, originalSaleDate: "2026-01-01T10:00:00.000Z", date: "2026-01-03T10:00:00.000Z" }
          ]));

          loadAll();
          assert(getSchemaVersion() === 4, "version upgraded 3 -> 4");
          assert(invoices.length === 2, "2 products converted to 2 invoices");
          assert(invoices[0].id === 3 && invoices[1].id === 5, "invoice ids preserved");
          assert(invoices[0].items.length === 1 && invoices[0].items[0].name === "A", "invoice A has item A");
          assert(approx(invoices[0].discountAmount, 2) && approx(invoices[0].total, 18), "discount/total preserved");
          assert(invoices[0].payment === "credit" && invoices[0].customer === "Ali" && invoices[0].customerId === 7, "credit/customer preserved");
          assert(invoices[1].items[0].price === 12 && invoices[1].items[0].subtotal === 12, "missing price derived 12");
          assert(invoices[1].type === "wholesale" && invoices[1].items[0].type === "wholesale", "wholesale type preserved");
          assert(debts[0].invoiceId === 3 && debts[0].saleId === undefined, "debt ref moved to invoiceId");
          assert(returns[0].invoiceId === 3 && returns[0].saleId === undefined && returns[0].itemName === "A", "return ref moved and itemName added");
          assert(nextInvoiceId === 5, "nextInvoiceId from nextSaleId, got " + nextInvoiceId);
          assert(JSON.parse(localStorage.getItem("invoices")).length === 2, "invoices persisted");
          assert(JSON.parse(localStorage.getItem("nextInvoiceId")) === 5, "nextInvoiceId persisted");
          assert(localStorage.getItem("products") === null && localStorage.getItem("nextSaleId") === null, "legacy keys removed after successful migration");
        } finally {
          restoreLocalStorage(snap);
        }
        return "v3 products/debts/returns migrated to v4";
      }
    },
    {
      name: "migration v3 -> v4 keeps legacy keys when save fails",
      run: function() {
        let snap = snapshotLocalStorage();
        let storage = localStorage;
        let originalSet = storage.setItem;
        try {
          resetState();
          localStorage.clear();
          let legacyProductsRaw = JSON.stringify([{ id: 1, name: "Legacy", num: 2, total: 20, payment: "cash", date: new Date().toISOString() }]);
          localStorage.setItem("schema_version", "3");
          localStorage.setItem("products", legacyProductsRaw);
          localStorage.setItem("nextSaleId", "1");
          localStorage.setItem("totalProducts", JSON.stringify([{ id: 1, name: "Legacy", barcode: "P0001", count: 5, cost: 1, retailPrice: 2, wholesalePrice: 1 }]));

          function failingSet(key, value) {
            if (key === "invoices") {
              let err = new Error("QuotaExceededError");
              err.name = "QuotaExceededError";
              throw err;
            }
            return originalSet.call(storage, key, value);
          }
          let patched = false;
          try {
            storage.setItem = failingSet;
            patched = (storage.setItem === failingSet);
          } catch (e) { patched = false; }
          if (!patched) {
            try { Object.defineProperty(storage, "setItem", { value: failingSet, configurable: true, writable: true }); patched = true; } catch (e) {}
          }
          assert(patched, "could mock setItem");
          try {
            loadAll();
          } finally {
            try { storage.setItem = originalSet; } catch (e) {}
            try { if (storage.setItem !== originalSet) delete storage.setItem; } catch (e) {}
          }
          assert(getSchemaVersion() === 3, "schema_version remains 3 after failed save");
          assert(localStorage.getItem("products") === legacyProductsRaw, "legacy products preserved after failed migration");
          assert(localStorage.getItem("nextSaleId") === "1", "legacy nextSaleId preserved after failed migration");
          assert(localStorage.getItem("invoices") === null, "no partial invoices written after rollback");
        } finally {
          try { storage.setItem = originalSet; } catch (e) {}
          restoreLocalStorage(snap);
        }
        return "failed v4 save keeps products/nextSaleId and version 3";
      }
    },
    {
      name: "Chart.js loaded locally",
      run: function() {
        assert(typeof Chart === "function", "Chart global is a function, got " + typeof Chart);
        assert(typeof Chart.version === "string" && Chart.version.charAt(0) === "4", "Chart.js 4.x, got " + Chart.version);
        return "Chart.js " + Chart.version + " loaded from local file";
      }
    }
  ];

  function runAllTests() {
    let snap = snapshotLocalStorage();
    let results = [];

    try {
      for (let i = 0; i < tests.length; i++) {
        let test = tests[i];
        try {
          let detail = test.run();
          results.push({ name: test.name, pass: true, details: detail || "" });
          console.log("PASS: " + test.name + (detail ? " — " + detail : ""));
        } catch (err) {
          results.push({ name: test.name, pass: false, details: err && err.message ? err.message : String(err) });
          console.error("FAIL: " + test.name + " — " + (err && err.message ? err.message : err));
        }
      }
    } finally {
      restoreLocalStorage(snap);
    }

    let passed = 0;
    let failed = 0;
    for (let i = 0; i < results.length; i++) {
      if (results[i].pass) passed++;
      else failed++;
    }

    let tbody = document.getElementById("testResultsBody");
    let html = "";
    for (let i = 0; i < results.length; i++) {
      let r = results[i];
      let statusHtml = r.pass
        ? '<span class="badge paid">' + t("test_pass") + '</span>'
        : '<span class="badge unpaid">' + t("test_fail") + '</span>';
      html +=
        '<tr>' +
          '<td class="row-num">' + (i + 1) + '</td>' +
          '<td style="text-align:center;">' + statusHtml + '</td>' +
          '<td class="cell-text" style="font-weight:600;">' + escapePrint(r.name) + '</td>' +
          '<td class="cell-text mono" style="font-size:12px;">' + escapePrint(r.details) + '</td>' +
        '</tr>';
    }
    tbody.innerHTML = html;

    let summary = t("test_summary", { passed: passed, failed: failed });
    document.getElementById("testSummary").textContent = summary;
    console.log(summary);
    return { passed: passed, failed: failed, results: results };
  }

  window.runAllTests = runAllTests;

  window.addEventListener("DOMContentLoaded", function() {
    runAllTests();
    let btn = document.getElementById("runTestsBtn");
    if (btn) btn.addEventListener("click", runAllTests);
  });
})();
