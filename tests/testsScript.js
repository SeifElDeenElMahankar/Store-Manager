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
    products = [];
    nextSaleId = 0;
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

  function makeSale(overrides) {
    let sale = {
      id: 1,
      name: "Test Product",
      num: 3,
      cost: 5,
      price: 10,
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
      for (let k in overrides) sale[k] = overrides[k];
    }
    return sale;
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
      name: "returnSaleById (full return)",
      run: function() {
        resetState();
        totalProducts.push({ name: "Test Product", count: 7, cost: 5, retailPrice: 10, wholesalePrice: 8 });
        products.push(makeSale({ id: 1, num: 3, payment: "credit", customer: "Ahmed", total: 30 }));
        debts.push({ id: 1, saleId: 1, customer: "Ahmed", amount: 30, paid: false });
        nextSaleId = 1;
        nextDebtId = 1;

        let ok = returnSaleById(1, 3);
        assert(ok === true, "full return should succeed");
        assert(products.length === 0, "sale should be removed");
        assert(totalProducts[0].count === 10, "stock restored fully, got " + totalProducts[0].count);
        assert(debts.length === 0, "linked credit debt removed");
        assert(returns.length === 1 && returns[0].qty === 3, "return record qty 3");
        assert(returns[0].amount === 30 && returns[0].wasCredit === true, "return amount/credit flag");
        assert(nextReturnId === 1, "nextReturnId incremented");

        assert(returnSaleById(999, 1) === false, "unknown sale fails");
        return "sale removed, stock=10, debt removed";
      }
    },
    {
      name: "returnSaleById (partial with discount)",
      run: function() {
        resetState();
        totalProducts.push({ name: "Test Product", count: 5, cost: 5, retailPrice: 10, wholesalePrice: 8 });
        products.push(makeSale({
          id: 1, num: 5, price: 10, subtotal: 50,
          discountType: "fixed", discountValue: 10, discountAmount: 10, total: 40,
          payment: "credit", customer: "Ahmed"
        }));
        debts.push({ id: 1, saleId: 1, customer: "Ahmed", amount: 40, paid: false });
        nextSaleId = 1;
        nextDebtId = 1;

        let ok = returnSaleById(1, 2);
        assert(ok === true, "partial return should succeed");
        let sale = products[0];
        assert(sale.num === 3, "num should be 3, got " + sale.num);
        assert(approx(sale.total, 24), "total proportional (40/5)*3=24, got " + sale.total);
        assert(approx(sale.subtotal, 30), "subtotal=30, got " + sale.subtotal);
        assert(approx(sale.discountAmount, 6), "discount=6, got " + sale.discountAmount);
        assert(totalProducts[0].count === 7, "stock increased by 2, got " + totalProducts[0].count);
        assert(debts.length === 1 && approx(debts[0].amount, 24), "debt updated to 24, got " + debts[0].amount);
        assert(returns.length === 1 && approx(returns[0].amount, 16), "refund amount 16, got " + returns[0].amount);

        assert(returnSaleById(1, 0) === false, "qty 0 rejected");
        assert(returnSaleById(1, 99) === false, "qty > num rejected");
        return "num=3, total=24, subtotal=30, discount=6";
      }
    },
    {
      name: "returnSaleById (legacy sale without price/subtotal)",
      run: function() {
        resetState();
        totalProducts.push({ name: "Old Product", count: 0, cost: 4, retailPrice: 8, wholesalePrice: 7 });
        products.push({
          id: 7, name: "Old Product", num: 4, total: 40,
          type: "retail", payment: "cash", date: new Date().toISOString()
        });

        assert(returnSaleById(7, 1) === true, "legacy partial return succeeds");
        let sale = products[0];
        assert(sale.num === 3, "legacy num=3");
        assert(approx(sale.total, 30), "legacy total proportional 30, got " + sale.total);
        assert(sale.subtotal === undefined, "legacy sale subtotal stays undefined");
        assert(returns[0].amount === 10, "legacy refund 10");
        return "legacy total=30, refund=10";
      }
    },
    {
      name: "deleteSaleById records full return",
      run: function() {
        resetState();
        totalProducts.push({ name: "Test Product", count: 2, cost: 5, retailPrice: 10, wholesalePrice: 8 });
        products.push(makeSale({ id: 5, num: 2, payment: "cash", total: 20, subtotal: 20 }));
        products.push(makeSale({ id: 6, num: 1, payment: "credit", customer: "Ali", total: 30 }));
        debts.push({ id: 1, saleId: 6, customer: "Ali", amount: 30, paid: false });

        assert(deleteSaleById(5) === true, "cash sale delete succeeds");
        assert(products.length === 1 && products[0].id === 6, "cash sale removed, credit remains");
        assert(totalProducts[0].count === 4, "stock restored by 2, got " + totalProducts[0].count);
        assert(returns.length === 1, "full return recorded");
        assert(returns[0].qty === 2 && approx(returns[0].amount, 20) && returns[0].wasCredit === false, "return fields");
        let summary = getDaySummary(getTodayStr());
        assert(approx(summary.returnsCash, 0), "same-day full return not double-counted in Z, got " + summary.returnsCash);

        assert(deleteSaleById(6) === true, "credit sale delete succeeds");
        assert(products.length === 0, "credit sale removed");
        assert(debts.length === 0, "linked debt removed");
        assert(returns.length === 2 && approx(returns[1].amount, 30), "credit return recorded");
        assert(deleteSaleById(999) === false, "unknown sale returns false");
        return "delete logs full return, same-day Z not double-counted";
      }
    },
    {
      name: "getDaySummary",
      run: function() {
        resetState();
        let today = getTodayStr();
        let yesterday = new Date(Date.now() - 86400000).toISOString();

        products.push(makeSale({
          id: 1, total: 90, subtotal: 100, discountAmount: 10,
          payment: "cash", date: new Date().toISOString()
        }));
        products.push(makeSale({
          id: 2, total: 50, subtotal: 50, discountAmount: 0,
          payment: "credit", date: new Date().toISOString()
        }));
        products.push(makeSale({
          id: 3, total: 500, payment: "cash", date: yesterday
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
      name: "getGrossProfit (legacy sale without price)",
      run: function() {
        resetState();
        products = [
          { id: 1, name: "Legacy", num: 2, total: 20, cost: 6 },
          { id: 2, name: "Legacy2", num: 3, total: 30, cost: 5 }
        ];
        let gross = getGrossProfit();
        assert(approx(gross, 23), "legacy gross profit should be 23, got " + gross);
        products.push({ id: 3, name: "Priced", num: 1, total: 999, cost: 4, price: 10 });
        assert(approx(getGrossProfit(), 29), "explicit price used, got " + getGrossProfit());
        return "legacy margin profit=23";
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
        assert(localStorage.getItem("products") === "[]", "saveAll writes products");
        assert(localStorage.getItem("customers") === "[]", "saveAll writes customers");
        assert(localStorage.getItem("auditLog") === "[]", "saveAll writes auditLog");
        assert(localStorage.getItem("schema_version") === "3", "saveAll writes schema_version 3");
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
      name: "schema migration (legacy data -> v3)",
      run: function() {
        resetState();
        localStorage.clear();
        localStorage.setItem("products", JSON.stringify([{
          id: 1, name: "Legacy", num: 2, total: 20,
          type: "retail", payment: "cash", date: new Date().toISOString()
        }]));
        localStorage.setItem("totalProducts", JSON.stringify([{ name: "Legacy", count: 5 }]));
        localStorage.setItem("debts", JSON.stringify([{ id: 1, customer: "Omar", amount: 10 }]));
        assert(localStorage.getItem("schema_version") === null, "legacy data has no schema_version");

        loadAll();
        assert(localStorage.getItem("schema_version") === "3", "schema_version upgraded to 3");
        assert(getSchemaVersion() === 3, "getSchemaVersion returns 3");
        assert(products[0].price === 10, "legacy price derived = 10, got " + products[0].price);
        assert(products[0].subtotal === 20, "legacy subtotal initialized");
        assert(products[0].discountType === null && products[0].discountValue === 0 && products[0].discountAmount === 0, "legacy discount defaults");
        assert(products[0].customerId === null, "legacy customerId null");
        assert(totalProducts[0].cost === 0 && totalProducts[0].retailPrice === 0 && totalProducts[0].wholesalePrice === 0, "product defaults added");
        assert(totalProducts[0].id === 1 && totalProducts[0].barcode === "P0001", "v3 product id/barcode added");
        assert(debts[0].customerId === null && debts[0].paid === false && debts[0].paidDate === null, "debt defaults added");
        let savedProducts = JSON.parse(localStorage.getItem("products"));
        assert(savedProducts[0].price === 10 && savedProducts[0].customerId === null, "migration saved to localStorage");
        return "missing schema_version -> migrated & saved v3";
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
        assert(csvEscape("-1") === "'-1", "- prefixed");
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
          products = [makeSale({ id: 1, name: "Old", total: 10 })];
          saveAll();
          let oldProductsRaw = storage.getItem("products");
          products.push(makeSale({ id: 2, name: "New", total: 50 }));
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
          assert(storage.getItem("products") === oldProductsRaw, "products rolled back after failure");
          assert(toasts.length >= 1, "failure toast shown");
        } finally {
          try { storage.setItem = originalSet; } catch (e) {}
          restoreLocalStorage(snap);
        }
        return "partial write failure rolled back all keys";
      }
    },
    {
      name: "migration v2 -> v3 (barcode/id stable & unique)",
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
          assert(getSchemaVersion() === 3, "version bumped to 3");
          assert(totalProducts[0].id === 6, "missing id generated after max id, got " + totalProducts[0].id);
          assert(totalProducts[0].barcode === "P0006", "barcode derived from id, got " + totalProducts[0].barcode);
          assert(totalProducts[1].id === 5 && totalProducts[1].barcode === "CUSTOM", "existing id/barcode preserved");
          assert(nextProductId === 6, "nextProductId advanced, got " + nextProductId);
        } finally {
          restoreLocalStorage(snap);
        }
        return "v2->v3 assigns unique id/barcode and preserves existing";
      }
    },
    {
      name: "returnSaleById (credit paid refund + partial unpaid)",
      run: function() {
        let snap = snapshotLocalStorage();
        try {
          resetState();
          let iso = new Date().toISOString();
          totalProducts = [{ id: 1, name: "P", count: 2, cost: 4, retailPrice: 10, wholesalePrice: 8, barcode: "P0001" }];
          products = [makeSale({ id: 7, name: "P", num: 2, cost: 4, price: 10, subtotal: 20, total: 20, payment: "credit", customer: "Ali", customerId: 3, date: iso })];
          debts = [{ id: 1, saleId: 7, customerId: 3, customer: "Ali", amount: 20, date: iso, paid: true, paidDate: iso }];
          nextProductId = 1; nextSaleId = 7; nextReturnId = 0; nextDebtId = 1;
          assert(returnSaleById(7, 2) === true, "full return succeeds");
          assert(products.length === 0, "sale removed after full return");
          assert(totalProducts[0].count === 4, "stock restored to 4");
          assert(returns.length === 1 && returns[0].amount === 20 && returns[0].wasCredit === true, "full return logged");
          assert(debts.length === 2, "paid debt kept + refund entry");
          assert(debts[0].amount === 20 && debts[0].paid === true, "original paid debt untouched");
          assert(debts[1].amount === -20 && debts[1].refund === true && debts[1].paid === true, "negative refund entry created");

          resetState();
          totalProducts = [{ id: 1, name: "Q", count: 1, cost: 5, retailPrice: 10, wholesalePrice: 8, barcode: "P0001" }];
          products = [makeSale({ id: 8, name: "Q", num: 3, cost: 5, price: 10, subtotal: 30, total: 30, payment: "credit", customer: "Sara", customerId: 4, date: iso })];
          debts = [{ id: 1, saleId: 8, customerId: 4, customer: "Sara", amount: 30, date: iso, paid: false, paidDate: null }];
          nextProductId = 1; nextSaleId = 8; nextReturnId = 0; nextDebtId = 1;
          assert(returnSaleById(8, 1) === true, "partial return succeeds");
          assert(products.length === 1 && products[0].num === 2 && approx(products[0].total, 20), "sale decremented to qty 2 / total 20");
          assert(totalProducts[0].count === 2, "stock restored by 1");
          assert(debts.length === 1 && approx(debts[0].amount, 20), "unpaid debt reduced to 20");
          assert(lastReturnError === "", "no error flag");
        } finally {
          restoreLocalStorage(snap);
        }
        return "paid credit refund + unpaid partial return OK";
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
          products = [makeSale({ id: 1, name: "A", num: 1, total: 100, payment: "cash", date: todayIso })];
          returns = [
            { id: 1, saleId: 1, productName: "A", qty: 1, amount: 100, wasCredit: false, originalSaleDate: todayIso, date: todayIso },
            { id: 2, saleId: 2, productName: "B", qty: 1, amount: 25, wasCredit: false, originalSaleDate: yesterday.toISOString(), date: todayIso }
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
