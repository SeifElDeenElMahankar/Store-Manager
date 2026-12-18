# تقرير إصلاح «نظام الإدارة» — بعد معالجة 25 خطأ من `BUG_REPORT.md`

> **تحديث نهائي (بعد تنفيذ المميزات الثلاث):** أُنجزت المراحل الثلاث بالترتيب (تقسيم CSS → صفحة About → فواتير متعددة الأصناف) مع اختبار كل مرحلة قبل الانتقال للتالية. النتيجة النهائية: **32 / 32 اختبارًا ناجحًا** وتحقق متصفح فعلي من الصفحات الرئيسية. الأقسام 1–8 أدناه توثّق جولة إصلاح الأخطاء السابقة (schema v3 و28 اختبارًا) وتبقى مرجعًا تاريخيًا، والتفاصيل المحدّثة في القسم 0.

## 0. تحديث تنفيذ المميزات الثلاث

### 0.1 المرحلة 1 — تقسيم `style.css`

- نُسخ الأصل إلى `style.css.backup` (1875 سطرًا) قبل التعديل.
- قُسّم CSS إلى 6 ملفات مع الحفاظ على ترتيب القواعد الأصلي:
  - `css/base.css` (166)، `css/layout.css` (100)، `css/forms.css` (124)، `css/dashboard.css` (159)، `css/components.css`، `css/print.css` (248).
- `style.css` أصبح 11 سطرًا: `@import` فقط بالترتيب `base → layout → forms → dashboard → components → print`.
- تم إصلاح مسارات الخطوط في `base.css` إلى `../Fonts/...` والتحقق برمجيًا من عدم فقد/تكرار أي سطر من الأصل.
- تحقق المتصفح: جميع ملفات CSS والخطوط تُحمّل 200، وcomputed styles متطابقة مع النسخة الأصلية على 7 صفحات.

### 0.2 المرحلة 2 — صفحة `about.html`

- إنشاء `about.html` (142 سطرًا، HTML+CSS فقط) ببطاقات: المطور / معلومات البرنامج / التواصل، مع صورة placeholder SVG وأيقونات SVG inline وتعليقات `<!-- ✏️ EDIT: ... -->`.
- إضافة مفاتيح `title_about` و`nav_about` وجميع مفاتيح `about_*` بالعربية والإنجليزية في `Scripts/i18n.js`.
- إضافة رابط `about.html` إلى الـ sidebar في 13 صفحة HTML (11 صفحة رئيسية + `about.html` + `tests/test.html`) مع `data-i18n="nav_about"`.
- إضافة تنسيقات `.about-*` في نهاية `css/components.css`.
- تحديث `Scripts/sw.js` إلى `CACHE_NAME = "store-manager-v5"` وإضافة `about.html` وملفات `css/*` إلى قائمة الأصول.
- تحقق المتصفح: الصفحة تعمل بـ ar/RTL وen/LTR دون مفاتيح ناقصة، والوضع الليلي يعمل، والرابط نشط في صفحة About.

### 0.3 المرحلة 3 — فواتير متعددة الأصناف (`invoices[]`)

- **المخطط v4:** استبدال `products[]`/`nextSaleId` بـ `invoices[]`/`nextInvoiceId`، وكل فاتورة تحتوي `items[]` (كل صنف: `name, num, cost, price, subtotal, type`) مع خصم على مستوى الفاتورة (`discountType, discountValue, discountAmount, subtotal, total, payment, customer, customerId, type, date`).
- **الترحيل v3 → v4:** تحويل كل بيع قديم إلى فاتورة بصنف واحد مع الحفاظ على `id` والبيانات، وتحويل `saleId` → `invoiceId` في `debts` و`returns`، وإضافة `itemName` للمرتجعات، وترقية `nextInvoiceId`. لا تُحذف مفاتيح `products`/`nextSaleId` إلا بعد نجاح حفظ نسخة v4 كاملة (مع rollback عند الفشل).
- **شاشة البيع (`index.html` + `indexScript.js`):** سلة أصناف متعددة (`saleCart`) مع إضافة/إزالة أصناف، حساب الإجمالي، تحقق من المخزون المتاح، دفع نقدي/آجل مع العميل، خصم على الفاتورة، بطاقات فواتير تعرض الأصناف، ونافذة مرتجع لكل صنف (`openReturnInvoiceDialog`).
- **الدوال المشتركة (`GlobalScript.js`):**
  - `getItemSubtotal`, `getItemPrice`, `getInvoiceSubtotal`, `getInvoiceDiscount`, `getItemNetTotal`, `getInvoiceItemsQty`.
  - `findInvoiceById`, `getDebtForInvoice`, `returnItemById`, `deleteInvoiceById`, `addDebtRefundForInvoice`.
  - تحديث `getGrossProfit`, `buildReceiptHtml`, `printReceiptById`, `getDaySummary`, `renameProductReferences`, `hasProductSales`, البحث العام.
  - إرجاع صنف جزئيًا يوزّع الخصم نسبيًا ويحدّث الدين/المخزون، والمرتجع الكامل يحذف الفاتورة والدين غير المدفوع (أو يسجّل استردادًا سالبًا للدين المدفوع).
- **سجل المبيعات (`salesLogScript.js`):** عمود الأصناف مع تفاصيل كل صنف، الفلاتر والبحث باسم الصنف أو العميل، تصدير CSV وطباعة تقرير A4 بسطر لكل صنف مع توزيع الخصم، حذف الفاتورة كمرتجع كامل.
- **بقية الصفحات:** تحديث `dashboardScript.js` (KPIs والرسوم والجدوى والتقرير لكل صنف)، `debtsScript.js` (`invoiceId` للديون اليدوية)، `customersScript.js` (إحصاءات وتحديث/حذف مراجع العملاء على الفواتير)، `SettingsScript.js` (قبول استيراد v4 مع دعم v3 القديم)، والتحقق من توافق `closingScript.js` (عبر `getDaySummary`) و`ProductsAdjustScript.js` (عبر `hasProductSales`) دون تعديل مباشر.
- **مفاتيح i18n جديدة:** سلة الأصناف، رسائل الإضافة/الإزالة/الفراغ، عنوان نافذة المرتجع وسطور الأصناف، عمود أصناف سجل المبيعات (ar+en).

### 0.4 الاختبارات والنتائج النهائية

- `node --check` ناجح على جميع سكربتات `Scripts/` و`tests/testsScript.js`.
- `tests/testsScript.js`: **32 / 32 ناجح، 0 فاشل** في المتصفح (بعد مواءمة الاختبارات القائمة مع v4 وإضافة 4 اختبارات جديدة):
  1. `multi-item invoice totals + per-item return` (فاتورة صنفين، خصم 10%، إرجاع جزئي متسلسل).
  2. `deleteInvoiceById (multi-item full return)`.
  3. `migration v3 -> v4 (products -> invoices, refs -> invoiceId)`.
  4. `migration v3 -> v4 keeps legacy keys when save fails`.
- **تحقق متصفح فعلي (بيانات اختبار ثم استعادة snapshot لـ localStorage):**
  - `index.html`: بيع صنفين (بطاطس ×2 + طماطم ×3) بإجمالي فرعي 120 وخصم 10% = 12 وإجمالي 108 آجل للعميل أحمد؛ إنشاء دين 108 وتحديث المخزون 8/22.
  - نافذة المرتجع: إرجاع بطاطس ×1 → إجمالي الفاتورة 94.5 وخصم 10.5 ودين 94.5 واسترداد 13.5 ومخزون 9/22.
  - `salesLog.html`: عرض الفاتورة بالأصناف، ثم حذف الفاتورة كمرتجع كامل → حذف الفاتورة والدين واستعادة المخزون 10/25 وتسجيل 3 سطور مرتجع.
  - `dashboard.html`, `closing.html`, `debts.html`, `customers.html`, `productsAdjustMenu.html`, `settings.html`: كلها تعمل دون أخطاء console (باستثناء 404 المعروف مسبقًا لتسجيل `sw.js` من الجذر).
- الملفات المعدّلة/المضافة في جولة المميزات: `style.css`, `style.css.backup`, `css/*.css`, `about.html`, `Scripts/i18n.js`, `Scripts/sw.js`, `Scripts/GlobalScript.js`, `Scripts/SaveScript.js`, `Scripts/indexScript.js`, `Scripts/salesLogScript.js`, `Scripts/dashboardScript.js`, `Scripts/customersScript.js`, `Scripts/debtsScript.js`, `Scripts/SettingsScript.js`, `index.html`, `salesLog.html`, صفحات HTML لإضافة رابط About, `tests/testsScript.js`, `REPORT.md`.

## 1. الملخص التنفيذي

- **تمت معالجة جميع الأخطاء الـ 25** الواردة في `BUG_REPORT.md` دون حذف أي ميزة قائمة، ودون تغيير أسماء الملفات أو مفاتيح `localStorage` أو معرّفات العناصر أو أسماء الدوال، وبقاء الأسلوب: Vanilla JS + `function` + `for` + `document.getElementById` بلا مكتبات أو ES Modules جديدة.
- **النتيجة الإجمالية:** 25 / 25 مُصلحة ومُتحقق منها ساكنيًا ومنطقيًا.
- **الاختبارات المنطقية:** 28 اختبارًا ناجحًا، 0 فاشل (20 اختبارًا قائمًا بعد مواءمة توقعات schema v3/السلوك المصحّح + 8 اختبارات جديدة).
- **`node --check`:** ناجح على 15 سكربتًا في `Scripts/` + `tests/testsScript.js` (16 ملف JS).
- **لم يتم تشغيل متصفح** في هذه الجولة؛ التحقق كان بـ Node VM (محاكاة DOM/localStorage)، وفحوصات ساكنة، واختبارات Node إضافية للدوال غير المحمّلة في `testsScript.js`. اختبارات المتصفح/Electron اليدوية مدرجة في القسم 8.

| الشدة | العدد | تم إصلاحه |
|---|---:|---:|
| 🔴 Critical | 3 | 3 |
| 🟠 Major | 8 | 8 |
| 🟡 Minor | 12 | 12 |
| 🟢 Nitpick | 2 | 2 |
| **الإجمالي** | **25** | **25** |

## 2. المنهجية والتحقق

1. الرجوع إلى `BUG_REPORT.md` والكود الأصلي المحفوظ في `/tmp/admin_orig/` قبل كل تعديل.
2. مقارنة الملفات المعدّلة بـ `diff` للتأكد من عدم وجود تغييرات غير مقصودة.
3. `node --check` لكل ملفات JS الـ 16.
4. تشغيل اختبارات `tests/testsScript.js` في Node VM مع محاكاة `document`/`window`/`localStorage`/`sessionStorage` وتحميل Chart.js المحلي:
   - النتيجة: `SUMMARY passed=28 failed=0`.
5. اختبارات Node إضافية للدوال التي لا يحمّلها `tests.html`:
   - `getSaleProfit`: خصم 10 على منتج تكلفته 50 → ربح 40، وبيع قديم بلا خصم → 10، وبيع 3 وحدات تكلفة 4 سعر 10 → 18.
   - `validateBackupData`: قبل النسخة الصالحة، ورفض `{foo:"bar"}`، والقيم غير النصية، والمصفوفة الخطأ، والرقم غير الصالح، و JSON التالف، و`null`.
   - `getExpenseCategoryLabel`: `rent` → `Rent` بالإنجليزية، `"  إيجار "` → `Rent`، وتصنيف غير معروف يبقى كما هو.
   - `formatNumber`: يتبع لغة التطبيق (`en` → `1,234.5`، `ar` → `١٬٢٣٤٫٥`).
6. فحص ساكن لـ:
   - عدم وجود `toLocaleString`/`toLocaleDateString` غير مضبوطة بـ `getLocale()` إلا داخل `formatNumber`/`printHtml`.
   - وجود فحص لنتيجة `saveAll()` في جميع المستدعين.
   - جميع `<label>` الـ 18 لها `for` ويشير إلى `id` موجود، و`closing.html` يحتوي `min="0"`.
   - مفاتيح i18n: 474 مفتاحًا، جميعها تحتوي `ar` و`en` غير فارغتين، ولا مفاتيح مستخدمة مفقودة، ولا تكرارات.
   - عدم وجود قيم مستوردة غير مهربة في `innerHTML` أو سمات HTML أو `onclick` (المعرّفات تمر عبر `Number(...)`).

## 3. جدول الإصلاحات

| # | العنوان | الملف / الأسطر (بعد الإصلاح) | ما تم | الاختبار | النتيجة |
|---|---|---|---|---|---|
| 1 | خصم مزدوج لمرتجعات نفس اليوم في تقفيل اليوم | `GlobalScript.js:526-600, 747-793` | تسجيل `originalSaleDate` في كل مرتجع، واستثناء المرتجعات التي تاريخ بيعها الأصلي هو نفس اليوم من `returnsCash/returnsCredit` (لأن البيع في `products` مخفّض/محذوف أصلًا). | اختبار جديد `getDaySummary ignores same-day returns` + تحديث توقع اختبار `deleteSaleById` | **PASS** |
| 2 | إرجاع بيع آجل يحذف أو يعدّل ديونًا محصّلة | `GlobalScript.js:509-600` | الدين `paid:true` لا يُحذف/يُعدّل؛ يُضاف سجل عكسي سالب `amount: -refund` مع `paid:true` و`refund:true`، والدين غير المدفوع يُحذف عند الإرجاع الكامل أو يُخفّض عند الجزئي. | اختبار جديد `returnSaleById (credit paid refund + partial unpaid)` + اختبارات الإرجاع القائمة | **PASS** |
| 3 | استيراد النسخة الاحتياطية يمسح `localStorage` قبل التحقق ودون تأكيد | `SettingsScript.js:198-312` | `validateBackupData`: كائن غير مصفوفة، قيم نصية، مفاتيح المصفوفات المطلوبة، `next*Id` أرقام منتهية، `schema_version`، ورفض غياب `products`/`totalProducts`. تأكيد عبر `showConfirm` قبل الاستيراد، سناب شوت للمفاتيح القديمة و rollback كامل عند الفشل، إزالة `pinUnlocked`، ثم `loadAll` + Audit + Toast. | اختبار Node `validateBackupData` + فحص ساكن؛ تدقيق مسار `FileReader` يحتاج متصفح | **PASS (منطقي/ساكن)** |
| 4 | `saveAll()` غير ذرّي ويتوقف عند أول فشل والمستدعون يتجاهلون النتيجة | `SaveScript.js:20-79` + `indexScript.js`, `closingScript.js`, `customersScript.js`, `expensesScript.js`, `debtsScript.js`, `purchasesScript.js`, `salesLogScript.js`, `ProductsAdjustScript.js`, `GlobalScript.js` | كتابة كل المفاتيح مع `safeSetItem(..., true)`، سناب شوت للقيم السابقة، استرجاع كامل عند أي فشل، Toast واحد، وإرجاع `boolean`. كل المستدعين يفحصون النتيجة ويلغون/يرجعون الذاكرة أو يعيدون `loadAll()` دون Audit/Toast نجاح. | اختبار جديد `saveAll rollback on partial storage failure` + اختبار Quota القائم + فحص ساكن للمستدعين | **PASS** |
| 5 | عدة تبويبات: كتابة نسخة الذاكرة تطمس تغييرات تبويب آخر | `SaveScript.js:236-259` + `window.onDataReloaded` في 11 سكربت صفحة (`auditLog`, `closing`, `customers`, `dashboard`, `debts`, `expenses`, `index`, `ProductsAdjust`, `purchases`, `salesLog`, `Settings`) | مستمع `storage` مع debounce 80ms يعيد `loadAll()` ثم `onDataReloaded()` لإعادة الرسم، ويعرض Toast `data_reloaded_other_tab`. | فحص ساكن لوجود `onDataReloaded` في كل الصفحات؛ اختبار تعدد تبويبات فعلي يحتاج متصفح | **PASS (ساكن)** |
| 6 | إعادة تسمية/حذف منتج تكسر إرجاع المخزون وسجل المبيعات | `GlobalScript.js:419-443, 526-600`; `ProductsAdjustScript.js:121-215` | `renameProductReferences` يحدّث `products` و`purchases` و`returns`، وحذف منتج له مبيعات/مرتجعات ممنوع برسالة `inventory_delete_with_sales`. `returnSaleById` يفحص نتيجة `increaseCount` ويسجّل `lastReturnError` ويعرض `return_product_not_found` ولا يسجّل مرتجعًا عند فشل استرجاع المخزون. | اختبارات returnSaleById القائمة + فحص ساكن؛ سيناريو التسمية/الحذف من الواجهة يحتاج متصفح | **PASS (منطقي/ساكن)** |
| 7 | XSS مخزّن عبر `innerHTML`/السمات و`escapePrint` لا يهرب التنصيص | `GlobalScript.js:82-169, 631-793, 1215-1336` + كل سكربتات العرض (`expenses`, `customers`, `debts`, `purchases`, `salesLog`, `index`, `dashboard`, `ProductsAdjust`, `closing`, `auditLog`, `Settings`) | `escapePrint` و`escapeAttr` يهربان `"` و`'` أيضًا. `showConfirm` يستخدم `textContent` للرسالة. تهريب كل قيم المستخدم/البيانات المستوردة في الجداول والبطاقات والبحث والفواتير وتقرير Z وملصقات الباركود والنوافذ المنبثقة. معرّفات `onclick` تمر عبر `Number(...)`، والبحث العام يهرب placeholder والنتائج. | اختبار جديد `escapePrint/escapeAttr quotes + formatNumber` + اختبار escapePrint القائم + فحص ساكن لكل مواضع `innerHTML` | **PASS** |
| 8 | CSV Formula Injection في `csvEscape` | `GlobalScript.js:798-810` | إضافة `'` بادئة لأي قيمة تبدأ بـ `= + - @` أو Tab/CR قبل تطبيق قواعد الاقتباس. | اختبار جديد `CSV formula injection guard` + اختبار CSV القائم | **PASS** |
| 9 | Service Worker: cache-first دائم وfallback `index.html` لكل الطلبات | `sw.js:8, 76-134` | رفع `CACHE_NAME` إلى `store-manager-v4`، استراتيجية cache-first لأصول `/Scripts/lib/` و`/Fonts/` فقط، وnetwork-first لبقية الطلبات مع تحديث الكاش والرجوع للكاش عند الفشل، وfallback `index.html` للتنقل فقط، وإلا استجابة 503. | `node --check` + فحص ساكن؛ اختبار أوفلاين يدوي في DevTools | **PASS (ساكن)** |
| 10 | ربح المنتج في الجدوى يستخدم السعر قبل الخصم ويتعارض مع KPIs | `dashboardScript.js:45-50`; `GlobalScript.js:332-357` | `getSaleProfit` = `sale.total` الفعلي − التكلفة×الكمية. و`getGrossProfit` يستخدم `sale.total` الفعلي عند وجود بيانات خصم/إجمالي فرعي ويعود للسعر للبيوع القديمة. | اختبار Node `getSaleProfit` + اختبار `getGrossProfit` القائم | **PASS** |
| 11 | ثغرات قفل PIN: تغيير/إزالة دون الرمز الحالي، تجاوز `test.html`، استيراد يُبقي الجلسة مفتوحة | `SettingsScript.js:89-174, 273`; `GlobalScript.js:935-942` | `askCurrentPin` يطلب الرمز الحالي قبل التغيير أو الإزالة مع Toast خطأ `settings_pin_wrong`، ومسح `pinUnlocked` عند الإزالة/الاستيراد، وقصر استثناء الاختبار على `/\/tests\/test\.html$/i`. | اختبار جديد `checkPinLock skips tests page` + فحص ساكن؛ تدفق نوافذ PIN يحتاج متصفح | **PASS (منطقي/ساكن)** |
| 12 | تكرار تقفيل نفس اليوم وقبول قيم فارغة/سالبة | `closingScript.js:19-164`; `closing.html:69-73` | `parseNonNegativeInput` يرفض الفارغ/غير المنتهي/السالب مع Toast `closing_invalid_numbers`، ومنع تكرار الحفظ أثناء العملية (`closingInProgress`)، وتأكيد `closing_duplicate_confirm` عند وجود تقفيل لنفس اليوم مع تحديث السجل و rollback عند فشل `saveAll`، وإضافة `min="0"`. | فحص ساكن + `node --check`؛ تدفق التقفيل يحتاج متصفح | **PASS (ساكن)** |
| 13 | `addAudit` يحفظ `auditLog` و`nextAuditId` بشكل غير ذرّي | `GlobalScript.js:849-895` | حفظ ذرّي: `safeSetItem` للـ audit ثم العدّاد، وعند الفشل إرجاع `auditLog.pop()` و`nextAuditId` واستعادة القيمة الخام السابقة، مع Toast واحد وإرجاع `false`. | اختبارات `addAudit` القائمة + فحص ساكن | **PASS** |
| 14 | `loadAll`/`readSavedValue` بلا تحقق أنواع + دمج نصي للكمية في `addPurchase` | `SaveScript.js:83-111, 201-230`; `GlobalScript.js:240-257, 469-500` | `readSavedValue(key, fallback, type)` يتحقق من JSON والمصفوفات والأرقام غير السالبة المنتهية، ويُستخدم في `loadAll` لكل المفاتيح بما فيها `nextProductId`. `addPurchase` يحوّل الكمية/التكلفة إلى أرقام صالحة ويقرّب الإجماليات، و`increaseCount/decreaseCount` يحوّلان القيم رقميًا. | اختبار جديد `readSavedValue rejects wrong types` + اختبار addPurchase القائم | **PASS** |
| 15 | مفتاح «آخر 7 أيام» بدون سنة | `dashboardScript.js:100-119` | استخدام `getLocalDateStr` بصيغة `YYYY-MM-DD` لتوليد الأيام السبعة ومطابقة تواريخ المبيعات. | فحص ساكن؛ يظهر تأثيره في الرسم البياني داخل المتصفح | **PASS (ساكن)** |
| 16 | `updateFilteredChart` يحسب المبيعات المستقبلية بـ `Math.abs` | `dashboardScript.js:186-211` | استبعاد التواريخ غير الصالحة والمستقبلية (`saleDate > now`)، وفرق زمني غير مطلق، واعتماد بداية اليوم لفترة «اليوم». | فحص ساكن؛ التحقق المرئي للفلاتر يحتاج متصفح | **PASS (ساكن)** |
| 17 | تكرار أسماء العملاء وعدم تحديث السجلات القديمة وحذف عميل بديون قائمة | `customersScript.js:113-250`; `indexScript.js:83-145`; `GlobalScript.js:400-417` | منع الاسم المكرر (case-insensitive مع trim) والتحقق من الهاتف في العميل العادي والسريع، تحديث سجلات `customerId:null` القديمة المطابقة بالاسم القديم وربطها بالمعرّف، منع حذف عميل عليه ديون غير مدفوعة (`customer_delete_with_debts`)، و rollback عند فشل `saveAll`. | اختبار `isValidPhone`/التكرار غير محمّل في `testsScript`؛ فحص ساكن + اختبار المتصفح في القسم 8 | **PASS (ساكن)** |
| 18 | حفظ المخزون لكل ضربة مفتاح + Audit لكل `change` + أسماء منتجات مكررة | `ProductsAdjustScript.js:16-230` | debounce 500ms للحفظ مع flush فوري عند `change`، تخزين `data-original` وتسجيل `product_edit` فقط عند تغيّر فعلي صالح وبعد نجاح الحفظ، رفض الاسم الفارغ/المكرر في `input`/`change`، وزر الإضافة يولّد اسمًا فريدًا (`name 2`, `name 3`...) و`id`/`barcode` فريدين، مع rollback عند فشل `saveAll`. | فحص ساكن؛ اختبار الواجهة اليدوي في القسم 8 | **PASS (ساكن)** |
| 19 | باركود ASCII فقط وكود غير مستقر `P####` للعربية | `ProductsAdjustScript.js:71-85, 216-272`; `SaveScript.js:158-195` | ترحيل v3 يمنح كل منتج `id` ثابتًا و`barcode` بصيغة `P####` ويحافظ على الموجود، و`getBarcodeCodeForProduct` يقرأ `product.barcode` الثابت ويولّده فريدًا إن غاب بدل الفهرس/الاسم، والملصق يعرض الكود الفعلي. | اختباران جديدان: `schema migration (legacy data -> v3)` و `migration v2 -> v3 (barcode/id stable & unique)` + اختبار SVG القائم | **PASS** |
| 20 | `deleteExpense` يعرض نجاحًا زائفًا عند عدم وجود العنصر | `expensesScript.js:111-150` | منع فتح أكثر من تأكيد عند وجود `.confirm-overlay`، وإذا لم يوجد العنصر عرض `expenses_not_found` والرجوع دون `saveAll`/نجاح، و rollback للعنصر عند فشل الحفظ. | فحص ساكن؛ سلوك مزدوج النقر يحتاج متصفح | **PASS (ساكن)** |
| 21 | تصدير النسخة الاحتياطية: الرابط غير مُلحق وإلغاء URL فوري — Suspected | `SettingsScript.js:178-196` | إلحاق `a` بـ `document.body`، ثم `click()` ثم `remove()`، وتأجيل `URL.revokeObjectURL(url)` عبر `setTimeout(..., 1000)` كما في `toCSVDownload`. | فحص ساكن؛ تحقق التنزيل الفعلي على Firefox/Safari/Electron في القسم 8 | **PASS (كود)** |
| 22 | تصنيف المصروف يطابق العربي الحرفي فقط | `expensesScript.js:14-36` | trim للتصنيف + خريطة توافق للقيم العربية والإنجليزية (`rent`, `utilities`, ...) + مفتاح افتراضي، مع إضافة TODO لتخزين المفاتيح الإنجليزية مستقبلًا. | اختبار Node `getExpenseCategoryLabel` (إنجليزي/عربي بمسافات/غير معروف) | **PASS** |
| 23 | تسريب `.thermal-pdf-holder` وفشل محتمل للعربي في PDF — Suspected | `GlobalScript.js:1016-1080` | تغليف التوليد بـ `try/catch` و`Promise.resolve().then(...)` و`finally` مع إزالة `holder` دائمًا، وحساب أبعاد `addImage` للحفاظ على نسبة العرض/الارتفاع بدل التشويه، ورسالة `pdf_failed` عند الفشل. | فحص ساكن؛ جودة العربية/الباركود في PDF الفعلي تحتاج اختبار متصفح/Electron | **PASS (كود)** |
| 24 | تنسيق الأرقام لا يستخدم `getLocale()` | `GlobalScript.js:171-181` + `closingScript.js`, `dashboardScript.js`, `expensesScript.js`, `debtsScript.js`, `purchasesScript.js`, `customersScript.js`, `salesLogScript.js` | إضافة `formatNumber(value, options)` في `GlobalScript.js` تستخدم `getLocale()`، واستبدال `toLocaleString` بها في الصفحات والسجلات والتقارير. | اختبار جديد `formatNumber` (en) + اختبار Node للغتين `en`/`ar` | **PASS** |
| 25 | 18 عنصر `<label>` بلا ربط `for`/`id` | `auditLog.html` (2)، `closing.html` (2)، `customers.html` (2)، `purchases.html` (5)، `salesLog.html` (6)، `settings.html` (1) | إضافة `for` لكل label يشير إلى `id` الحقل المناظر (الإجمالي 18/18)، وإضافة `min="0"` لحقلي الكاش في `closing.html`. | فحص Python ساكن: كل label له `for` وكل `for` له `id` موجود | **PASS** |

## 4. الاختبارات الآلية

### 4.1 `tests/testsScript.js`

- **تحديث توقعات v3:** `schema_version` أصبح `"3"`، `getSchemaVersion() === 3`، واختبار الترحيل يتحقق من `id` و`barcode` للمنتجات.
- **مواءمة اختبار قديم واحد:** اختبار `deleteSaleById records full return` كان يتوقع إدراج `returnsCash=20` في ملخص Z لنفس اليوم، وهو عين السلوك الخاطئ في [1]؛ أصبح يتوقع `0` مع بقاء تسجيل المرتجع في `returns`. هذا التغيير مقصود ومتوافق مع الإصلاح.
- **الاختبارات الجديدة (8):**
  1. `escapePrint/escapeAttr quotes + formatNumber`
  2. `CSV formula injection guard`
  3. `readSavedValue rejects wrong types`
  4. `saveAll rollback on partial storage failure`
  5. `migration v2 -> v3 (barcode/id stable & unique)`
  6. `returnSaleById (credit paid refund + partial unpaid)`
  7. `getDaySummary ignores same-day returns`
  8. `checkPinLock skips tests page`
- **النتيجة:** 28 / 28 ناجح.

### 4.2 اختبارات Node الإضافية

- `getSaleProfit` مع خصم وبدونه ومع بيع قديم.
- `validateBackupData` لسبع حالات صالحة/خاطئة.
- `getExpenseCategoryLabel` للعربية والإنجليزية والتصنيفات غير المعروفة.
- `formatNumber` للغتين `en` و`ar`.

## 5. حالة الأخطاء المصنفة Suspected

- **[21] تصدير النسخة الاحتياطية:** الكود القديم كان بالفعل بلا إلحاق `a` وبإلغاء فوري للـ URL؛ تم تأكيد المشكلة ساكنيًا وإصلاحها بنفس نمط `toCSVDownload`. **يبقى التحقق اليدوي من نزول الملف** على Firefox/Safari/Electron هو الحكم النهائي لأن سلوك التنزيل يعتمد على البيئة.
- **[23] PDF الحراري:** تسريب `holder` عند استثناء متزامن/فشل Promise مؤكد من قراءة الكود وتم إصلاحه بـ `try/catch/finally`. جودة عرض العربية والباركود تعتمد على `html2canvas`/الخطوط في بيئة التشغيل، ولم تُختبر بصريًا هنا؛ تحتاج فتح PDF فعلي في المتصفح/Electron.

## 6. التغييرات خارج الإصلاحات المباشرة

- **ترحيل المخطط إلى v3:** `CURRENT_SCHEMA_VERSION = "3"` مع `migrateIfNeeded` الذي يضيف `id` و`barcode` فريدين للمنتجات القديمة دون كسر البيانات القديمة، مع الحفاظ على ترحيل v2 السابق.
- **مفاتيح i18n جديدة (12 مفتاحًا، ar/en كاملة):**
  `settings_import_confirm`, `settings_pin_enter_current`, `settings_pin_wrong`, `return_product_not_found`, `inventory_delete_with_sales`, `closing_invalid_numbers`, `closing_duplicate_confirm`, `customer_duplicate_name`, `customer_invalid_phone`, `customer_delete_with_debts`, `expenses_not_found`, `data_reloaded_other_tab`.
- **دوال مساعدة جديدة:** `formatNumber`, `escapeAttr` (مع تهريب التنصيص), `isValidPhone`, `isDuplicateCustomerName`, `renameProductReferences`, `hasProductSales`, `getDebtForSale`, `addDebtRefundForSale`, `parseNonNegativeInput`, `validateBackupData`, `askCurrentPin`, `flushInventorySave`, `getUniqueNewProductName/Id/Barcode`, `offlineResponse`, `cacheResponse`.
- **`showConfirm`:** يدعم الآن `onNo` ويعيد رسالة آمنة عبر `textContent` ويُستخدم في الاستيراد والتقفيل المكرر.
- **مزامنة التبويبات:** `SaveScript.js` يملك مستمع `storage` مع debounce، وكل صفحات العرض تسجّل `window.onDataReloaded`.
- **`sw.js`:** رفع `CACHE_NAME` إلى `store-manager-v4`.
- **توثيق TODO:** أُضيف تعليق في `expensesScript.js` بخصوص تحويل تخزين تصنيفات المصاريف إلى مفاتيح إنجليزية ثابتة مستقبلًا مع خريطة التوافق الحالية.
- **لم تُلمس:** `Fonts/`, `Scripts/lib/`, `manifest.json`, `BUG_REPORT.md` (المرجع الأصلي)، ومنطق الاختبارات القائم عدا مواءمة التوقعات المذكورة.

## 7. الملفات المعدّلة

- `Scripts/GlobalScript.js`
- `Scripts/SaveScript.js`
- `Scripts/SettingsScript.js`
- `Scripts/closingScript.js`
- `Scripts/expensesScript.js`
- `Scripts/customersScript.js`
- `Scripts/debtsScript.js`
- `Scripts/purchasesScript.js`
- `Scripts/ProductsAdjustScript.js`
- `Scripts/dashboardScript.js`
- `Scripts/salesLogScript.js`
- `Scripts/indexScript.js`
- `Scripts/auditLogScript.js`
- `Scripts/i18n.js`
- `Scripts/sw.js`
- `tests/testsScript.js`
- `auditLog.html`, `closing.html`, `customers.html`, `purchases.html`, `salesLog.html`, `settings.html`

> ملاحظة: نسخة Desktop في `نظام الإدارة-desktop/` لم تُعدّل في هذه الجولة؛ عند إعادة بناء/تحديث الحزمة يلزم نسخ ملفات `Scripts/` و HTML المعدّلة إليها.

## 8. قائمة اختبار يدوي مقترحة في المتصفح / Electron

- [ ] **[1][12]** بيع نقدي 100 اليوم ثم إرجاع كامل/جزئي، وفتح «تقفيل اليوم»: «المفروض يكون» لا يخصم المرتجع مرتين، وتقرير Z/PDF يعرض القيم الصحيحة.
- [ ] **[2]** بيع آجل 100، تحصيل الدين، ثم إرجاع كامل/جزئي: يبقى الدين المحصّل ويظهر سجل `refund` سالب، ويتغير الكاش المتوقع بشكل صحيح.
- [ ] **[3]** استيراد `{"foo":"bar"}` → رفض بلا مسح البيانات؛ استيراد نسخة صالحة → تأكيد ثم نجاح؛ محاكاة فشل كتابة → rollback.
- [ ] **[4]** محاكاة Quota/فشل مفتاح أثناء بيع/مصروف/تقفيل: لا Toast نجاح، والبيانات تعود لحالتها السابقة.
- [ ] **[5]** فتح `index.html` و`expenses.html` في تبويبين وإضافة بيع ثم مصروف: لا يُفقد البيع ولا تتكرر المعرّفات.
- [ ] **[6][18][19]** إعادة تسمية منتج له مبيعات ثم إرجاع بيع قديم؛ محاولة حذف منتج له مبيعات؛ محاولة اسم مكرر؛ إضافة منتجين متتاليين؛ طباعة باركود لمنتج عربي قبل/بعد إضافة منتج آخر.
- [ ] **[7]** استيراد سجلات تحتوي `<img onerror=...>` و`"`/`'` في الاسم/الملاحظة: لا تنفيذ سكربت في أي صفحة/تقرير/بحث/فاتورة.
- [ ] **[8]** تصدير CSV لسجل يبدأ بـ `=cmd` وفتحه في Excel/Sheets: يظهر كنص وليس صيغة.
- [ ] **[9]** DevTools → Offline: الصفحات/A4 تعمل من الكاش، و`Scripts/lib` من الكاش، وطلبات غير التنقل لا ترجع `index.html`.
- [ ] **[10][15][16][24]** إضافة بيع مخصوم وبيع مستقبلي ثم فحص لوحة التحكم والرسم والفلاتر وتقرير الطباعة، وتبديل اللغة ar/en لفحص تنسيق الأرقام.
- [ ] **[11]** تعيين PIN، محاولة تغييره/إزالته برمز خاطئ وصحيح، فتح `tests/test.html` لا يُقفل، استيراد نسخة يطلب PIN من جديد، `pinLockBtn` يعيد القفل.
- [ ] **[13][14]** تخزين قيم أنواعها خاطئة/JSON تالف يدويًا ثم إعادة التحميل: لا يتعطل التطبيق وتُستخدم القيم الافتراضية.
- [ ] **[17]** إضافة عميلين بنفس الاسم (مرفوض)، هاتف غير صالح (مرفوض)، تعديل اسم عميل قديم وتحديث ديونه، محاولة حذف عميل عليه دين غير مدفوع (مرفوضة).
- [ ] **[20]** الضغط مرتين سريعًا على حذف مصروف/استدعاء `deleteExpense` بمعرّف غير موجود: رسالة «غير موجود» بلا نجاح كاذب.
- [ ] **[21]** تصدير نسخة احتياطية من Firefox/Safari/Electron: الملف ينزل بالحجم الصحيح.
- [ ] **[22]** إضافة مصروف بتصنيف `"إيجار "`/`"rent"`: يظهر مترجمًا في الجدول وCSV.
- [ ] **[23]** توليد PDF لفاتورة عربية/باركود ثم فحص الملف، ومحاكاة فشل `html2canvas`: لا يبقى `.thermal-pdf-holder` في DOM.
- [ ] **[25]** النقر على كل Label في الصفحات الست ينقل التركيز للحقل الصحيح، و`openingCash/actualCash` يرفضان السالب عبر `min="0"`.
