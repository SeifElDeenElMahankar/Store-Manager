# Bug Report — نظام الإدارة

## ملخص تنفيذي

- **نُفّذت مراجعة ساكنة كاملة للكود الفعلي** (15 سكربت JS + 11 صفحة HTML + `style.css` + `manifest.json` + `tests/` للسياق) دون تشغيل التطبيق في المتصفح ودون الاعتماد على `REPORT.md`، ودون تعديل أي ملف من ملفات المشروع.
- **إجمالي الأخطاء:** 25

| الشدة | العدد |
|---|---|
| 🔴 Critical | 3 |
| 🟠 Major | 8 |
| 🟡 Minor | 12 |
| 🟢 Nitpick | 2 |
| **الإجمالي** | **25** |

- **أعلى 5 أخطاء (أولوية الإصلاح):**
  1. **[1] 🔴 خصم مزدوج لمرتجعات نفس اليوم** في «المفروض يكون» بتقفيل اليوم وتقرير Z/PDF (`GlobalScript.js` + `closingScript.js`) — يعطي فرق كاش وهميًا.
  2. **[2] 🔴 إرجاع بيع آجل يحذف/يعدّل ديونًا محصّلة (`paid: true`)** (`GlobalScript.js`) — فقدان سجل تحصيل وتشويه `collections`.
  3. **[3] 🔴 استيراد النسخة الاحتياطية يمسح `localStorage` كاملًا قبل التحقق ودون تأكيد** (`SettingsScript.js`) — فقدان بيانات محتمل ونجاح/فشل مضلل.
  4. **[4] 🟠 `saveAll()` غير ذرّي ويتوقف عند أول فشل وكل المستدعين يتجاهلون النتيجة** (`SaveScript.js` + عدة ملفات) — تناقض البيانات بعد إعادة التحميل مع إشعارات نجاح كاذبة.
  5. **[7] 🟠 XSS مخزّن عبر `innerHTML` وسمات `onclick` من بيانات مستوردة + `escapePrint` لا يهرب علامات التنصيص** (عدة ملفات؛ المحور `GlobalScript.js`) — استغلال مباشر عبر استيراد نسخة JSON خبيثة.

- **جاهزية Desktop:**
  - تغليف Electron من المرحلة السابقة موجود، والتطبيق محلي بلا CDN، لكن **التطبيق غير جاهز للإصدار للإنتاج** قبل إصلاح الأخطاء الحرجة (3) والرئيسية (8)، خصوصًا الحسابات/المرتجعات، `saveAll`، الاستيراد، XSS، وCSV.
  - مشكلة `sw.js` [9] تخصّ نسخة الويب/PWA؛ في نسخة Desktop عبر `file://` لا يعمل الـ Service Worker (التسجيل يفشل ويُبتلع بصمت في `setupPWA`)، لكن بقية الأخطاء (الحسابات، الاستيراد، XSS، PIN) تؤثر على Desktop أيضًا.
  - مسار `tests/test.html` (المستثنى من حزمة Desktop حسب تعليق المشروع) هو أحد مسارات تجاوز قفل PIN في نسخة الويب [11]؛ يجب تقييده لبيئة الاختبار فقط.
  - اختبار متعدد التبويبات [5] يخصّ الاستخدام عبر المتصفح/PWA؛ نسخة Desktop ذات نافذة واحدة أقل عرضة له نظريًا.

## فهرس الأخطاء حسب الملف

| # | الملف الرئيسي | الشدة | العنوان | ملفات ذات صلة |
|---|---|---|---|---|
| 1 | `GlobalScript.js` | 🔴 Critical | خصم مزدوج لمرتجعات نفس اليوم في تقفيل اليوم | `closingScript.js` |
| 2 | `GlobalScript.js` | 🔴 Critical | إرجاع بيع آجل يحذف أو يعدّل ديونًا محصّلة | — |
| 7 | `GlobalScript.js` | 🟠 Major | XSS مخزّن عبر `innerHTML`/السمات و`escapePrint` لا يهرب علامات التنصيص | `expensesScript.js`, `closingScript.js`, `purchasesScript.js`, `salesLogScript.js`, `indexScript.js`, `debtsScript.js`, `customersScript.js`, `dashboardScript.js` |
| 8 | `GlobalScript.js` | 🟠 Major | CSV Formula Injection في `csvEscape` | كل مستدعي `toCSVDownload` |
| 13 | `GlobalScript.js` | 🟡 Minor | `addAudit` يحفظ `auditLog` و`nextAuditId` بشكل غير ذرّي | `SaveScript.js` |
| 23 | `GlobalScript.js` | 🟡 Minor | تسريب `.thermal-pdf-holder` وفشل محتمل للعربي في PDF — Suspected | `closingScript.js` |
| 3 | `SettingsScript.js` | 🔴 Critical | الاستيراد يمسح `localStorage` قبل التحقق ودون تأكيد | — |
| 11 | `SettingsScript.js` | 🟠 Major | ثغرات قفل PIN (إزالة/تغيير دون الرمز الحالي، استثناء `test.html`، استيراد يُبقي الجلسة مفتوحة) | `GlobalScript.js` |
| 21 | `SettingsScript.js` | 🟡 Minor | تصدير النسخة الاحتياطية: رابط غير مُلحق وإلغاء URL فوري — Suspected | — |
| 4 | `SaveScript.js` | 🟠 Major | `saveAll()` غير ذرّي ويتوقف عند أول فشل والمستدعون يتجاهلون النتيجة | 8 سكربتات مستدعية |
| 5 | `SaveScript.js` | 🟠 Major | عدة تبويبات: كتابة نسخة الذاكرة كاملة تطمس تغييرات تبويب آخر وتكرر العدادات | جميع الصفحات (`pageshow`) |
| 14 | `SaveScript.js` | 🟡 Minor | `loadAll`/`readSavedValue` بلا تحقق أنواع + دمج نصي للكمية في `addPurchase` | `GlobalScript.js` |
| 6 | `ProductsAdjustScript.js` | 🟠 Major | إعادة تسمية/حذف منتج تكسر إرجاع المخزون وسجل المبيعات | `GlobalScript.js` |
| 18 | `ProductsAdjustScript.js` | 🟡 Minor | حفظ المخزون لكل ضربة مفتاح + Audit لكل `change` + أسماء منتجات مكررة | — |
| 19 | `ProductsAdjustScript.js` | 🟡 Minor | باركود يعتمد على ASCII فقط وكود غير مستقر `P####` للعربية | `GlobalScript.js` |
| 12 | `closingScript.js` | 🟡 Minor | تكرار تقفيل نفس اليوم وقبول قيم فارغة/سالبة | `closing.html` |
| 10 | `dashboardScript.js` | 🟠 Major | ربح المنتج في الجدوى يستخدم السعر قبل الخصم ويتعارض مع KPIs | `GlobalScript.js` |
| 15 | `dashboardScript.js` | 🟡 Minor | مفتاح «آخر 7 أيام» بدون سنة | — |
| 16 | `dashboardScript.js` | 🟡 Minor | `updateFilteredChart` يحسب المبيعات المستقبلية بـ `Math.abs` | — |
| 9 | `sw.js` | 🟠 Major | Service Worker: cache-first دائم وfallback `index.html` لكل الطلبات الفاشلة | — |
| 17 | `customersScript.js` | 🟡 Minor | تكرار أسماء العملاء وعدم تحديث السجلات القديمة وحذف عميل بديون قائمة | `indexScript.js` |
| 20 | `expensesScript.js` | 🟡 Minor | `deleteExpense` يعرض نجاحًا زائفًا عند عدم وجود العنصر | — |
| 22 | `expensesScript.js` | 🟡 Minor | تصنيف المصروف يطابق العربي الحرفي فقط | `expenses.html` |
| 24 | متعدد | 🟢 Nitpick | تنسيق الأرقام لا يستخدم `getLocale()` | `closingScript.js`, `dashboardScript.js`, `expensesScript.js`, `debtsScript.js`, `purchasesScript.js` |
| 25 | متعدد (HTML) | 🟢 Nitpick | 18 عنصر `<label>` بلا ربط `for`/`id` | 11 صفحة HTML |

## فحوصات ساكنة أولية

- **`node --check`:** نجح على كل الـ 16 ملف JS (15 سكربتًا في `Scripts/` + `tests/testsScript.js`)؛ لا أخطاء صياغة.
- **الملفات والأصول:** جميع الملفات المستهدفة موجودة (11 HTML، 15 سكربت، `style.css`، `manifest.json`، `tests/test.html`، `tests/testsScript.js`)؛ جميع الأصول الـ 39 في `ASSETS` داخل `sw.js` موجودة؛ الخطوط المحلية `Fonts/*.woff2` موجودة؛ `manifest.json` صالح كـ JSON.
- **المراجع الخارجية/CDN:** لا توجد روابط CDN أو Google Fonts أو مكتبات من الإنترنت؛ كل المكتبات من `Scripts/lib/` (Chart.js, jsPDF, html2canvas) والخطوط محلية عبر `@font-face`.
- **تغطية i18n:** 462 مفتاحًا في `I18N` وكلها تحتوي `ar` و`en` غير فارغتين؛ كل مفاتيح `data-i18n` و`data-i18n-placeholder` و`data-i18n-title` و`data-title-key` موجودة؛ كل استدعاءات `t("...")` الثابتة والشرطية موجودة؛ كل إجراءات `addAudit` (17 إجراءً) لها مفاتيح `audit_<action>` و`audit_d_<action>` وكلها موجودة في فلتر `auditLog.html`؛ المفتاحان `__missing_key__` و`__fallback_test` في `testsScript.js` مقصودان للاختبار؛ مفاتيح `currency_EGP/SAR/USD` ديناميكية عبر `t("currency_" + getCurrencyCode())`.
- **المعرفات والمعالجات:** لا توجد IDs مكررة في أي HTML؛ كل `getElementById` يشير إلى ID موجود أو يُنشأ ديناميكيًا؛ كل معالجات `onclick/onchange/oninput/onkeydown` المضمّنة أو المولّدة في JS تشير إلى دوال معرّفة؛ لا يوجد عنصر `data-i18n` يحتوي أبناء HTML (فاستبدال `textContent` آمن حاليًا).
- **CSS:** الأقواس متوازنة (276 `{` و276 `}`)؛ كل متغيرات `var(--...)` معرّفة؛ لا أسماء أصناف مستخدمة في HTML/JS بدون تعريف في CSS؛ قواعد `@page` في `style.css` (80mm) و`setPrintPageSize` (80mm/A4) تتجاوز بالترتيب الصحيح لأن الـ `<style id="print-page-style">` يُضاف إلى `head` بعد ملف الأنماط.
- **ملاحظة:** لم تُعدّل أي ملفات في المشروع أثناء المراجعة؛ هذا الملف (`BUG_REPORT.md`) هو الناتج الوحيد.

## تفاصيل الأخطاء

### [1] 🔴 خصم مزدوج لمرتجعات نفس اليوم في تقفيل اليوم — GlobalScript.js:611-651 / closingScript.js:35-39

- **الفئة:** حسابات مالية / منطق المرتجعات.
- **الوصف:** `returnSaleById` يعدّل البيع الأصلي في `products` عند الإرجاع الجزئي (يخفّض `sale.total` و`sale.num`) ويحذفه كليًا عند الإرجاع الكامل، ثم يسجّل مرتجعًا في `returns`. في المقابل `getDaySummary` يجمع `salesCash` من `products` (بعد التعديل/الحذف) ويجمع `returnsCash` من `returns`، و`recalcExpected`/`saveClosing`/`buildClosingHtml` تطرح `returnsCash` مرة أخرى. النتيجة: أي مرتجع لنفس بيع حصل **في نفس اليوم** يُخصم مرتين من الكاش المتوقع. المرتجع لبيع من يوم سابق يعمل صحيحًا لأن البيع لا يدخل في `salesCash` لليوم الحالي.
- **الدليل:**

```js
// GlobalScript.js:622-628 — المبيعات من products (بعد تعديل/حذف المرتجع)
for (let i = 0; i < products.length; i++) {
  let sale = products[i];
  if (getLocalDateStr(sale.date) === dateStr) {
    if (sale.payment === "credit") s.salesCredit += Number(sale.total) || 0;
    else s.salesCash += Number(sale.total) || 0;
// GlobalScript.js:638-643 — ثم يُجمع المرتجع مرة أخرى
  for (let i = 0; i < returns.length; i++) {
    let r = returns[i];
    if (getLocalDateStr(r.date) === dateStr) {
      if (r.wasCredit) s.returnsCredit += Number(r.amount) || 0;
      else s.returnsCash += Number(r.amount) || 0;
// closingScript.js:35-39 — ويُطرح من المتوقع
  let expected = opening
    + currentSummary.salesCash
    + currentSummary.collections
    - currentSummary.returnsCash
    - currentSummary.expenses;
```

- **خطوات إعادة الإنتاج:**
  1. سجّل بيعًا نقديًا اليوم بقيمة 100 (مخزون يكفي).
  2. من شاشة البيع أو سجل المبيعات أرجِع الكمية كاملة (أو نصفها 50).
  3. افتح صفحة «تقفيل اليوم» وأدخل كاش بداية 0.
  4. **النتيجة الفعلية:** للإرجاع الكامل يظهر «المفروض يكون» = ‑100 بدل 0، وللإرجاع الجزئي 50 يظهر 0 بدل 50. ونفس القيم الخاطئة تُحفظ في `closings` وتُطبع في تقرير Z وPDF (الأسطر 134-138 في `closingScript.js`).
- **الإصلاح المقترح:** احسب `returnsCash` في `getDaySummary` من المرتجعات التي تاريخ بيعها الأصلي ليس اليوم فقط (أو احتفظ بـ `sale.date`/`originalDate` في المرتجع)، أو لا تخصم `returnsCash` للمبيعات التي عُدّل/حُذف بيعها من `products` لليوم نفسه. الأفضل: سجّل في كل مرتجع أثر الكاش الصافي واحسب المتوقع من صافي حركات اليوم دون ازدواج.

### [2] 🔴 إرجاع بيع آجل يحذف أو يعدّل ديونًا محصّلة — GlobalScript.js:454-478

- **الفئة:** حسابات مالية / سلامة بيانات الديون.
- **الوصف:** عند الإرجاع الكامل لبيع آجل، يحذف `returnSaleById` **كل** سجلات الدين المرتبطة بـ `saleId` بغض النظر عن `paid`، فيختفي دين محصّل كان قد سُجّل في `collections` وتقارير اليوم وسجل العميل. وعند الإرجاع الجزئي يعدّل `debts[i].amount = newTotal` حتى لو كان الدين `paid: true`، فيتغير مبلغ محصّل تاريخيًا دون حركة نقدية مقابلة.
- **الدليل:**

```js
// GlobalScript.js:454-459 — حذف الدين حتى لو paid === true
  if (qty === oldNum) {
    if (sale.payment === "credit") {
      for (let i = debts.length - 1; i >= 0; i--) {
        if (debts[i].saleId === sale.id) debts.splice(i, 1);
      }
    }
    products.splice(saleIdx, 1);
// GlobalScript.js:475-478 — تعديل مبلغ دين محصّل
    if (sale.payment === "credit") {
      for (let i = 0; i < debts.length; i++) {
        if (debts[i].saleId === sale.id) debts[i].amount = newTotal;
```

- **خطوات إعادة الإنتاج:**
  1. سجّل بيعًا آجلًا بقيمة 100 لعميل (ينشأ دين `paid:false`).
  2. افتح صفحة الديون واضغط «تحصيل» لتحويله إلى `paid:true` مع `paidDate`.
  3. ارجع لسجل المبيعات وأرجِع البيع كاملًا (أو جزئيًا).
  4. **النتيجة الفعلية:** يختفي الدين المحصّل من صفحة الديون ومن `collections` في تقفيل اليوم، أو يتغير مبلغه في الإرجاع الجزئي، مع بقاء مرتجع `wasCredit:true` بلا أي أثر نقدي. (في حالة الإرجاع الجزئي بعد التحصيل لا يوجد أي تسجيل لرد المبلغ للعميل.)
- **الإصلاح المقترح:** لا تحذف/تعدّل دينًا `paid:true`؛ عند الإرجاع الكامل اترك سجل الدين بحالة `returned`/`refunded` أو سجّل حركة مرتجع مرتبطة به، وعند الإرجاع الجزئي عدّل فقط الدين غير المدفوع (`!paid`) واعكس التحصيل الزائد كحركة نقدية/دين جديد حسب السياسة المحاسبية.

### [3] 🔴 استيراد النسخة الاحتياطية يمسح `localStorage` قبل التحقق ودون تأكيد — SettingsScript.js:152-177

- **الفئة:** فقدان بيانات / أمان الاستيراد.
- **الوصف:** بعد `JSON.parse` يتحقق الكود فقط أن القيمة كائن غير مصفوفة، ثم ينفّذ `localStorage.clear()` فورًا قبل التحقق من المفاتيح/الأنواع أو التأكد من قدرة التخزين على الكتابة. أي ملف JSON صالح ككائن (مثل `{"foo":"bar"}`) يمسح كل بيانات التطبيق (المنتجات، المبيعات، الإعدادات، PIN) دون رسالة تأكيد، ثم يعيد التوجيه إلى `index.html` ببيانات ناقصة. وإذا فشل `setItem` في منتصف الحلقة (حصة ممتلئة/وضع خاص) يظهر «الملف غير صالح!» رغم أن البيانات مُسحت جزئيًا. كما يُقبل أي محتوى للمفاتيح (وهو ناقل XSS في [7]).
- **الدليل:**

```js
// SettingsScript.js:158-170
    try {
      let data = JSON.parse(event.target.result);
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("invalid backup format");
      }
      localStorage.clear();
      for (let key in data) {
        localStorage.setItem(key, data[key]);
      }
      loadAll();
      addAudit("import_backup", t("audit_d_import_backup", { name: file.name }));
      showToast(t("settings_import_success"), "success");
      setTimeout(function() { window.location.href = "index.html"; }, 700);
```

- **خطوات إعادة الإنتاج:**
  1. من الإعدادات اضغط «استيراد» واختر أي ملف JSON يحتوي كائنًا صالحًا مثل `{"foo":"bar"}` (أو نسخة احتياطية ناقصة/تالفة).
  2. **النتيجة الفعلية:** يُمسح `localStorage` بالكامل فورًا دون طلب تأكيد، ثم تُكتب مفاتيح الملف فقط، ويُحوّل التطبيق إلى `index.html` والبيانات الأصلية مفقودة.
  3. اختبار الفشل الجزئي: املأ التخزين قرب الحدث أو امنع `setItem` بمفتاح معين؛ سيحدث `clear` ثم كتابة جزئية ثم رسالة «الملف غير صالح!».
- **الإصلاح المقترح:** اقرأ الملف وتحقق من جميع المفاتيح المطلوبة وأنواعها (مصفوفات/أرقام/نصوص) في كائن مؤقت أولًا، واطلب تأكيد المستخدم قبل المسح، ثم اكتب البيانات بطريقة قابلة للتراجع (أو اكتب النسخة الجديدة أولًا ثم احذف القديمة) ولا تمسح شيئًا عند الفشل.

### [4] 🟠 `saveAll()` غير ذرّي ويتوقف عند أول فشل والمستدعون يتجاهلون النتيجة — SaveScript.js:41-50

- **الفئة:** موثوقية البيانات / حفظ.
- **الوصف:** `saveAll()` يكتب 18 مفتاحًا في `localStorage` بشكل منفصل، وعند أول فشل (`safeSetItem` يعيد `false`) يضبط `ok=false` ثم `break` تاركًا المفاتيح السابقة محدّثة واللاحقة قديمة، ثم يعيد `false`. جميع المستدعين تقريبًا يتجاهلون القيمة المرتجعة ويكملون إضافة Audit وإظهار Toast النجاح وتحديث الواجهة: `indexScript.js:270` (`buy`)، `closingScript.js:82` (`saveClosing`)، `customersScript.js:151` (`saveCustomer`)، `expensesScript.js:78` (`addExpenseUI`)، `debtsScript.js:151` (`addManualDebt`)، `purchasesScript.js:57` (`addPurchaseUI`)، `salesLogScript.js:174` (`deleteSaleFull`)، `ProductsAdjustScript.js:64,102`. النتيجة بعد إعادة التحميل: بيانات جزئية غير متسقة (مثل بيع محفوظ بدون دين مقابل، أو عدّاد غير محفوظ، أو مخزون قديم).
- **الدليل:**

```js
// SaveScript.js:41-48
  let ok = true;
  for (let i = 0; i < items.length; i++) {
    if (!safeSetItem(items[i][0], JSON.stringify(items[i][1]))) {
      ok = false;
      break;
    }
  }
  if (ok) ok = safeSetItem("schema_version", CURRENT_SCHEMA_VERSION);
  return ok;
```

- **خطوات إعادة الإنتاج:**
  1. املأ `localStorage` قرب الحدث الأقصى أو امنع مؤقتًا `setItem` لمفتاح مثل `debts` (محاكاة QuotaExceededError).
  2. سجّل بيعًا آجلًا جديدًا من `index.html`.
  3. **النتيجة الفعلية:** تُكتب `products`/`nextSaleId` (`products` أولًا في القائمة) ثم يفشل مفتاح لاحق مثل `debts`؛ تظهر رسالة نجاح «تم تسجيل البيع» و«تم تسجيل دين»، لكن بعد إعادة التحميل يظهر البيع بدون دين (أو عدّادات/مخزون غير متطابقة).
- **الإصلاح المقترح:** اجعل الحفظ ذرّيًا (مفتاح JSON واحد للبيانات أو كتابة نسخة مؤقتة ثم استبدال)، وعند الفشل أعد المفاتيح لحالتها السابقة أو أوقف العملية، وتحقق من قيمة `saveAll()` في كل المستدعين قبل إضافة Audit/Toast.

### [5] 🟠 عدة تبويبات: كتابة نسخة الذاكرة كاملة تطمس تغييرات تبويب آخر وتكرر العدادات — SaveScript.js:20-50

- **الفئة:** Concurrency / فقدان بيانات (Lost Update).
- **الوصف:** كل صفحة تحمّل البيانات إلى متغيرات عامة عند `pageshow` فقط، و`saveAll()` يكتب المصفوفات كاملة من ذاكرة التبويب الحالي دون إعادة تحميل أو دمج أو تحقق من إصدار. إذا كان التطبيق مفتوحًا في تبويبين (مثلاً `index.html` و`expenses.html`) وأضاف كل منهما عملية، فإن حفظ التبويب الثاني يكتب نسخته القديمة من `products/debts/...` فيطمس عملية التبويب الأول. كما أن عدّادات مثل `nextSaleId`/`nextExpenseId` تُنسخ في التبويبين فتُنتج IDs مكررة. لا يوجد مستمع لحدث `storage` لإعادة التحميل.
- **الدليل:**

```js
// SaveScript.js:20-38 — الحفظ يكتب كامل نسخة الذاكرة لكل مفتاح
function saveAll() {
  let items = [
    ["products", products],
    ["totalProducts", totalProducts],
    ["nextSaleId", nextSaleId],
    ["expenses", expenses],
    ["nextExpenseId", nextExpenseId],
    ["debts", debts],
    // ... بقية المفاتيح من نفس متغيرات الذاكرة
  ];
// SaveScript.js:127-131 — التحميل يتم مرة واحدة عند pageshow
function loadAll() {
  products = readSavedValue("products", []);
  nextSaleId = readSavedValue("nextSaleId", 0);
```

- **خطوات إعادة الإنتاج:**
  1. افتح `index.html` في تبويب A و`expenses.html` في تبويب B من نفس الأصل (HTTP أو PWA).
  2. في تبويب A سجّل بيعًا نقديًا جديدًا.
  3. في تبويب B أضف مصروفًا (يستدعي `saveAll()` بذاكرته التي حُمّلت قبل البيع).
  4. **النتيجة الفعلية:** يختفي البيع الجديد (وطبقة `products` كلها) من `localStorage` بعد حفظ المصروف. وبالمثل فتح `index.html` في تبويبين وإضافة بيع في كل منهما قد ينتج نفس `id` ويفقد أحدهما.
- **الإصلاح المقترح:** أضف `window.addEventListener("storage", loadAll)` وحدّث الذاكرة قبل كل حفظ (أو خزّن الكيانات/الإعدادات في مفاتيح مستقلة بدل إعادة كتابة المصفوفة كاملة)، مع قفل/إصدار (Web Locks أو حقل `updatedAt` والتحقق منه) لتجنب الكتابة المتزامنة.

### [6] 🟠 إعادة تسمية/حذف منتج تكسر إرجاع المخزون وسجل المبيعات — ProductsAdjustScript.js:47-54, 90-97 / GlobalScript.js:442

- **الفئة:** سلامة بيانات / منطق المخزون.
- **الوصف:** تعديل اسم المنتج في شاشة المخزون يغيّر `totalProducts[i].name` فقط، بينما سجلات `products` (المبيعات) تحتفظ بالاسم القديم. عند إرجاع بيع قديم يستدعي `returnSaleById` الدالة `increaseCount(totalProducts, sale.name, qty)` بالاسم القديم فلا يجد المنتج ويعيد `false`، لكن النتيجة **غير مفحوصة**، فيُسجّل المرتجع دون استرجاع أي كمية للمخزون. كما تنفصل تقارير المنتج (المبيعات تحت الاسم القديم والمخزون تحت الاسم الجديد). حذف المنتج (`ProductsAdjustScript.js:90-97`) يترك نفس المشكلة: أي إرجاع لبيع سابق يفشل في استرجاع المخزون بصمت.
- **الدليل:**

```js
// ProductsAdjustScript.js:47-54 — يعدّل اسم المنتج في totalProducts فقط
  if (field === "name") {
    let val = input.value.trim();
    if (!val) {
      input.classList.add("invalid");
      return;
    }
    input.classList.remove("invalid");
    product.name = val;
// ProductsAdjustScript.js:90-94 — حذف بلا التحقق من وجود مبيعات مرتبطة
  showConfirm(t("inventory_confirm_delete", { name: escapePrint(product.name) }), function() {
    let deletedName = product.name;
    totalProducts.splice(idx, 1);
    saveAll();
// GlobalScript.js:442 — نتيجة increaseCount غير مفحوصة
  increaseCount(totalProducts, sale.name, qty);
```

- **خطوات إعادة الإنتاج:**
  1. سجّل بيعًا لمنتج «بطاطس» بكمية 3 (ينقص المخزون 3).
  2. اذهب إلى «المخزون والمنتجات» وأعد تسمية «بطاطس» إلى «بطاطس طازجة» (أو احذف المنتج).
  3. ارجع إلى شاشة البيع/سجل المبيعات وأرجِع 1 من البيع القديم.
  4. **النتيجة الفعلية:** يُسجّل المرتجع في `returns` وتظهر رسالة نجاح، لكن كمية المخزون لا تزيد إطلاقًا، ويبقى سجل البيع بالاسم القديم.
- **الإصلاح المقترح:** استخدم معرّف منتج ثابتًا (`productId`) في المبيعات/المرتجعات/المشتريات بدل الاسم، أو عند إعادة التسمية حدّث كل السجلات المرتبطة بالاسم القديم؛ وتحقّق من `increaseCount` وأفشل عملية الإرجاع مع رسالة خطأ إذا لم يوجد المنتج.

### [7] 🟠 XSS مخزّن عبر `innerHTML`/السمات و`escapePrint` لا يهرب علامات التنصيص — GlobalScript.js:84-86, 147-152, 512-515, 583-590, 1072, 1097, 1124

- **الفئة:** أمان / XSS (Stored XSS).
- **الوصف:** `escapePrint` يهرب `&` و`<` و`>` فقط ولا يهرب `"` أو `'`، ومعظم القوالب المبنية بـ `innerHTML` تُدخل حقولًا من البيانات مباشرة دون تحويل آمن (بعضها أرقام نظريًا لكن الاستيراد في [3] يسمح بتمرير نصوص عشوائية لأي حقل). بالإضافة إلى أن `showConfirm` يحقن `message` كـ HTML خام (`'<p>' + message + '</p>'`). النواقل المؤكدة: `sale.id`/`sale.num`/`sale.total` في قوالب JS، و`e.amount`، و`c.date`، و`p.qty`، و`p.unitCost`، و`d.amount`، و`s.total`/`d.amount`/`e.amount`، وقيم داخل سمات `onclick` مثل `c.id` و`d.id` و`sale.id`.
- **الدليل:**

```js
// GlobalScript.js:81-86 — showConfirm يحقن الرسالة مباشرة
function showConfirm(message, onYes) {
  let overlay = document.createElement("div");
  overlay.className = "confirm-overlay";
  overlay.innerHTML =
    '<div class="confirm-box">' +
      '<p>' + message + '</p>' +
// GlobalScript.js:147-152 — لا يهرب " ولا '
function escapePrint(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
// GlobalScript.js:1072 — قيم غير مهروبة داخل innerHTML (performGlobalSearch)
  '<div class="gs-result-title">' + escapePrint(s.name) + ' <span class="gs-amount">' + s.total + ' ' + currency + '</span></div>' +
```

- **مواضع أخرى مؤكدة لنفس السبب:** `GlobalScript.js:512` (`t("return_sold_info",{num:sale.num,total:sale.total})` داخل `innerHTML`)، `515` (`sale.num` داخل `value` attribute)، `583` (`sale.id`)، `590` (`sale.num`)، `1097` (`d.amount`)، `1124` (`e.amount`)؛ `expensesScript.js:49` (`e.amount`)؛ `closingScript.js:117` (`c.date`)؛ `purchasesScript.js:104-105` (`p.qty`/`p.unitCost`)؛ `salesLogScript.js:146,149` (`sale.id`/`sale.num`)؛ `indexScript.js:154,158-159` (`sale.total`/`sale.id` داخل onclick)؛ `debtsScript.js:80` (`d.id` داخل onclick)؛ `customersScript.js:76-77` (`c.id` داخل onclick)؛ `dashboardScript.js:365` (`s.num`) و`420` (`p.count`).
- **خطوات إعادة الإنتاج:**
  1. أنشئ ملف JSON للاستيراد يحتوي مفتاح `products` بمصفوفة فيها عنصر مثل `{"id":1,"name":"x","num":"<img src=x onerror=alert(1)>","total":10,"payment":"cash","date":"2026-01-01T10:00:00.000Z"}` (أو ضع نفس القيمة في `expenses[0].amount`).
  2. استورد الملف من `settings.html` (الاستيراد يقبل الكائن الخام في [3]).
  3. افتح `salesLog.html` أو `index.html` أو `expenses.html`.
  4. **النتيجة الفعلية:** يُنفَّذ HTML/JS المحقون عند إعادة رسم الجدول/الكروت عبر `innerHTML`. (في نسخة Electron مع `contextIsolation: true` و`nodeIntegration: false` يبقى الأثر داخل الـ renderer لكنه يسمح بتشويه الواجهة/سرقة بيانات localStorage/تنفيذ طلبات.)
- **الإصلاح المقترح:** لا تبنِ HTML من بيانات المستخدم؛ استخدم `textContent`/`createElement` للحقول، وإن لزم القوالب استخدم دالة تهرب `& < > " '` (أو `escapeAttr` داخل السمات)، واجعل `showConfirm` يضع النص عبر `textContent`، مع تحقق نوعي صارم عند التحميل/الاستيراد.

### [8] 🟠 CSV Formula Injection في `csvEscape` — GlobalScript.js:655-661

- **الفئة:** أمان / تصدير CSV.
- **الوصف:** `csvEscape` يهرب الفاصلة والتنصيص والأسطر الجديدة فقط، ولا يعالج القيم التي تبدأ بـ `=` أو `+` أو `-` أو `@` (أو Tab/CR). أي اسم منتج/عميل/ملاحظة مصروف تبدأ بإحدى هذه الأحرف ستُفسَّر كصيغة عند فتح ملف CSV في Excel/LibreOffice (تنفيذ أوامر/روابط خارجية). التصدير يستخدم `csvEscape` لكل الحقول عبر `buildCSV` (`GlobalScript.js:663-689`).
- **الدليل:**

```js
// GlobalScript.js:655-661
function csvEscape(value) {
  let s = (value === null || value === undefined) ? "" : String(value);
  if (s.indexOf('"') !== -1 || s.indexOf(",") !== -1 || s.indexOf("\n") !== -1 || s.indexOf("\r") !== -1) {
    s = '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}
```

- **خطوات إعادة الإنتاج:**
  1. أضف منتجًا باسم `=HYPERLINK("http://example.com","click")` أو عميلًا/ملاحظة مصروف تبدأ بـ `+` أو `-` أو `@`.
  2. صدّر CSV من شاشة المخزون/المبيعات/المصاريف.
  3. افتح الملف في Excel؛ **النتيجة الفعلية:** تظهر الصيغة كخلية قابلة للتنفيذ بدل نص.
- **الإصلاح المقترح:** بعد `String(value)`، إذا بدأت القيمة بـ `= + - @` أو `\t` أو `\r` أضف بادئة `'` قبل تمريرها على منطق الاقتباس، وفضّل تصدير الحقول النصية دائمًا بهذه الحماية.

### [9] 🟠 Service Worker: cache-first دائم وfallback `index.html` لكل الطلبات الفاشلة — sw.js:76-97

- **الفئة:** PWA / Cache / تحديثات.
- **الوصف:** معالج `fetch` يخدم أي طلب GET من الكاش أولًا (`if (cached) return cached`) ولا يحاول الشبكة إلا عند غياب الملف، ولا يمسح/يحدّث الكاش إلا عند تغيير اسم `CACHE_NAME` (`store-manager-v3`) أو تثبيت SW جديد. هذا يعني أن تعديلات `Scripts/*.js` أو `style.css` أو HTML لن تصل للمستخدم الذي ثبّت الـ SW إلا بمسح التخزين/تغيير `CACHE_NAME`. كذلك عند فشل أي طلب شبكي (بما فيه CSS/JS/صور) يعيد `caches.match("index.html")`، أي HTML مكان أصل غير HTML (مثلاً سكربت مفقود يصبح صفحة HTML). كما يُخزّن أي استجابة GET بحالة 200 في نفس الكاش وقت التشغيل فتبقى عالقة بنفس مشكلة cache-first.
- **الدليل:**

```js
// sw.js:76-94
self.addEventListener("fetch", function(event) {
  if (event.request.method !== "GET") return;

  event.respondWith(
    caches.match(event.request).then(function(cached) {
      if (cached) return cached;

      return fetch(event.request).then(function(response) {
        if (response && response.status === 200) {
          let copy = response.clone();
          caches.open(CACHE_NAME).then(function(cache) {
            cache.put(event.request, copy);
          });
        }
        return response;
      }).catch(function() {
        return caches.match("index.html");
      });
    })
  );
});
```

- **خطوات إعادة الإنتاج:**
  1. شغّل التطبيق عبر HTTP/HTTPS (وليس `file://`) وافتحه مرة ليثبّت الـ SW.
  2. عدّل ملفًا محليًا مثل `Scripts/expensesScript.js` أو `style.css` دون تغيير `sw.js`/`CACHE_NAME`.
  3. أعد التحميل مع قطع الشبكة أو بدونها؛ **النتيجة الفعلية:** يُخدم الملف القديم من الكاش ولا يظهر التعديل.
  4. اطلب أصلًا غير مخبأ وغير موجود (أو اقطع الشبكة أثناء طلب `Scripts/lib/chart.umd.min.js` الجديد)؛ **النتيجة الفعلية:** يرجع `index.html` بجسم HTML لطلب JS/CSS.
- **الإصلاح المقترح:** استخدم استراتيجية network-first أو stale-while-revalidate مع تحديث الكاش ورفع `CACHE_NAME` عند كل إصدار، وقصر fallback على `event.request.mode === "navigate"` فقط مع إرجاع استجابة خطأ مناسبة للأصول الأخرى.

### [10] 🟠 ربح المنتج في تقرير الجدوى يستخدم السعر قبل الخصم ويتعارض مع KPIs — dashboardScript.js:36-42, 246-251 / GlobalScript.js:306-325

- **الفئة:** حسابات مالية / اتساق التقارير.
- **الوصف:** `getSaleProfit` يحسب الربح بـ `(sale.price - cost) * num`، حيث `sale.price` هو سعر الوحدة **قبل الخصم**، بينما `sale.total` هو الإجمالي بعد الخصم. في المقابل `renderKPIs` يحسب `grossProfit = totalRevenue - totalCost` من `sale.total` بعد الخصم. النتيجة أن كل بيع عليه خصم يظهر ربحه في قائمة الجدوى أعلى من الحقيقي وقد يأخذ شارة «ممتاز» رغم خسارته الفعلية، وتختلف أرقام الجدوى عن KPIs لنفس البيانات. الدالة `getGrossProfit` (`GlobalScript.js:306-321`) تكرر نفس الخطأ (تستخدم `salePrice`/`price` قبل الخصم) وهي غير مستدعاة في التطبيق حاليًا، و`getNetProfit` (323-325) تعتمد عليها.
- **الدليل:**

```js
// dashboardScript.js:36-42
function getSaleProfit(sale) {
  let price = getSalePrice(sale);
  let cost = getSaleCost(sale);
  let num = Number(sale.num) || 0;
  let profit = (price - cost) * num;
  return isFinite(profit) ? profit : 0;
}
// dashboardScript.js:246-251 (renderFeasibility)
  for (let i = 0; i < products.length; i++) {
    let sale = products[i];
    let profit = getSaleProfit(sale);
    if (!productProfits[sale.name]) productProfits[sale.name] = 0;
    productProfits[sale.name] += profit;
```

- **خطوات إعادة الإنتاج:**
  1. سجّل بيعًا: كمية 10، سعر بيع 100 (retailPrice=100)، تكلفة الوحدة 60، خصم 50% (الإجمالي بعد الخصم = 500، التكلفة = 600).
  2. افتح `dashboard.html`: **KPI صافي الربح** يعرض ‑100 (قبل المصاريف)، لكن قائمة «الجدوى» تعرض ربح هذا المنتج 400 وتمنحه شارة ربحية مرتفعة.
  3. كذلك تظهر نفس القيمة في `getGrossProfit()` إن استُدعيت من الاختبارات/أي كود مستقبلي.
- **الإصلاح المقترح:** احسب إيراد الوحدة الفعلي من `sale.total / sale.num` (أو `sale.total - getSaleCost(sale) * sale.num`) داخل `getSaleProfit`، واستخدم دالة ربح موحّدة في KPIs والجدوى و`getGrossProfit`، أو أزل الدوال غير المستخدمة.

### [11] 🟠 ثغرات قفل PIN: إزالة/تغيير دون الرمز الحالي، تجاوز `test.html`، واستيراد يُبقي الجلسة مفتوحة — SettingsScript.js:89-127, 163 / GlobalScript.js:766-772

- **الفئة:** أمان / مصادقة (PIN).
- **الوصف:** (أ) زر «إزالة PIN» يطلب تأكيدًا فقط ولا يطلب إدخال الرمز الحالي، ويعمل مباشرة على `localStorage.removeItem("pin")`؛ وكذلك تغيير PIN بـ `pinSetBtn` يستبدل الرمز دون التحقق من القديم. (ب) `checkPinLock` يتجاوز القفل كليًا لأي مسار ينتهي بـ `test.html`؛ وفي نسخة الويب يكون الملف `tests/test.html` متاحًا ومعه صلاحية الوصول لـ `localStorage` (والاختبارات تعدّل البيانات مؤقتًا)، فيمكن فتحه بدون PIN. (ج) `pinSetBtn` يضبط `sessionStorage.pinUnlocked = "1"` فورًا، و`importFile` يمسح `localStorage` ويعيد تحميل نسخة جديدة (قد تحمل PIN مختلفًا) دون تصفير `sessionStorage.pinUnlocked`، فتبقى الجلسة «مفتوحة» رغم تغيّر الرمز. (د) كلمة PIN تخزن كنص صريح في `localStorage` (ملاحظة تصميمية موثقة جزئيًا لكنها تضعف الحماية).
- **الدليل:**

```js
// SettingsScript.js:106-113 — إزالة PIN بدون تحقق من الرمز الحالي
document.getElementById("pinRemoveBtn").addEventListener("click", function() {
  if (!localStorage.getItem("pin")) {
    showToast(t("settings_pin_no_pin"), "info");
    return;
  }
  showConfirm(t("settings_pin_confirm_remove"), function() {
    localStorage.removeItem("pin");
    sessionStorage.removeItem("pinUnlocked");
// GlobalScript.js:766-771 — استثناء كامل لملف test.html
function checkPinLock() {
  if (typeof location !== "undefined" && /test\.html$/i.test(location.pathname)) return;
  let pin = localStorage.getItem("pin");
  if (!pin) return;
  if (sessionStorage.getItem("pinUnlocked") === "1") return;
  showPinLockOverlay();
```

- **خطوات إعادة الإنتاج:**
  1. اضبط PIN من `settings.html` (يُضبط `pinUnlocked` تلقائيًا).
  2. اضغط «قفل الآن» للتأكد من ظهور الشاشة المقفلة.
  3. **تجاوز 1:** على نسخة الويب افتح `http://<host>/tests/test.html`؛ **النتيجة:** لا تظهر شاشة القفل إطلاقًا وتعمل الاختبارات على `localStorage`.
  4. **تجاوز 2:** بعد فتح القفل (أو أثناء جلسة مفتوحة) افتح الإعدادات واضغط «إزالة PIN» ثم أكّد فقط؛ يُزال القفل دون طلب الرمز الحالي. وكذلك استيراد نسخة احتياطية تحمل PIN جديدًا (`SettingsScript.js:163`) يترك `sessionStorage.pinUnlocked = "1"` في نفس الجلسة.
- **الإصلاح المقترح:** اطلب الرمز الحالي قبل تغيير/إزالة PIN (أو أعد التحقق منه في نافذة منفصلة)، أزل استثناء `test.html` أو قيّده على بناء تطوير/معامل اختبار غير منشور، وامسح `sessionStorage.pinUnlocked` عند الاستيراد/إعادة التعيين/تغيير PIN، وفكّر في تخزين hash بدل النص الصريح.

### [12] 🟡 تكرار تقفيل نفس اليوم وقبول قيم فارغة/سالبة — closingScript.js:52-95

- **الفئة:** منطق أعمال / تحقق من المدخلات.
- **الوصف:** `saveClosing` لا يمنع حفظ أكثر من تقفيل واحد لنفس التاريخ (`getTodayStr()`) ولا يتحقق من أن `opening`/`actual` أرقام غير سالبة (يقبل `Number(...) || 0` أي قيمة سالبة، وكذلك الحقول الفارغة تتحول إلى 0). إنشاء قفل يومي مكرر أو حفظ صفري بالخطأ يلوّث سجل التقفيلات، والنقر المزدوج على زر الحفظ قد يسجّل تقفيلين متتاليين لأن الحقول تُصفَّر بعد الحفظ فقط بينما `currentSummary` يبقى كما هو. كما أن الحقول في `closing.html:70,73` بلا `min="0"`.
- **الدليل:**

```js
// closingScript.js:52-66
function saveClosing() {
  if (!currentSummary) renderTodaySummary();

  let opening = Number(document.getElementById("openingCash").value) || 0;
  let actual = Number(document.getElementById("actualCash").value) || 0;

  let expected = opening
    + currentSummary.salesCash
    + currentSummary.collections
    - currentSummary.returnsCash
    - currentSummary.expenses;

  let diff = actual - expected;
  closings.push({ id: ++nextClosingId, date: getTodayStr(), opening: opening, expected: expected, actual: actual, diff: diff, ...
```

- **خطوات إعادة الإنتاج:**
  1. افتح `closing.html` وأدخل كاش بداية 100 وكاش فعلي 150.
  2. اضغط «حفظ تقفيل اليوم» ثم اضغط مرة ثانية بسرعة (أو اترك الحقول فارغة واضغط حفظ مرة أخرى).
  3. **النتيجة الفعلية:** صفّان في «سجل التقفيلات» بنفس التاريخ، ولا رسالة تحذير أو تحديث. كذلك إدخال `-50` في `actualCash` مقبول ويُحفظ.
- **الإصلاح المقترح:** تحقق `Number.isFinite` وأن القيم >= 0 (وأضف `min="0"` في HTML)، وعند وجود تقفيل مسبق لنفس التاريخ اطلب تأكيد التحديث بدل إضافة صف جديد، وعطّل الزر أثناء الحفظ أو استخدم حارسًا ضد النقر المزدوج.

### [13] 🟡 `addAudit` يحفظ `auditLog` و`nextAuditId` بشكل غير ذرّي — GlobalScript.js:705-725

- **الفئة:** موثوقية البيانات / سجل النشاط.
- **الوصف:** `addAudit` يضيف السجل إلى `auditLog` في الذاكرة ثم يحفظ `auditLog` أولًا، وإذا نجح يحفظ `nextAuditId` منفصلًا عبر `safeSetItem` دون فحص نتيجة الحفظ الثاني. فشل حفظ `nextAuditId` يعني أن إعادة التحميل ستقرأ قيمة قديمة للعدّاد فتُعاد نفس الـ id في السجل التالي. فشل حفظ `auditLog` يُبقي السجل في الذاكرة فقط فتظهره الواجهة ثم يضيع بعد إعادة التحميل. الدالة تُستدعى في كل مكان تقريبًا بعد عمليات البيع/الحذف/الإعدادات، وأي فشل هنا يسبب تكرار IDs أو فقد سجلات تدقيق.
- **الدليل:**

```js
// GlobalScript.js:705-722
function addAudit(action, details) {
  let entry = {
    id: ++nextAuditId,
    date: new Date().toISOString(),
    action: action,
    details: details || ""
  };
  auditLog.push(entry);
  if (typeof safeSetItem === "function") {
    if (safeSetItem("auditLog", JSON.stringify(auditLog))) {
      safeSetItem("nextAuditId", JSON.stringify(nextAuditId));
    }
  } else {
    try {
      localStorage.setItem("auditLog", JSON.stringify(auditLog));
      localStorage.setItem("nextAuditId", JSON.stringify(nextAuditId));
    } catch (e) {
      console.error("Failed to persist audit log", e);
    }
  }
}
```

- **خطوات إعادة الإنتاج:**
  1. امنع `setItem` لمفتاح `nextAuditId` فقط (أو املأ التخزين بين الكتابتين عبر أداة محاكاة).
  2. نفّذ عملية تسجّل Audit (مثل إضافة مصروف).
  3. أعد تحميل الصفحة؛ **النتيجة الفعلية:** `auditLog` يحتوي السجل بالـ id الجديد لكن `nextAuditId` القديم، فأول عملية Audit بعد التحميل تعيد استخدام نفس الـ id. وبحال منع `auditLog` يظهر السجل في الواجهة ثم يختفي بعد التحميل.
- **الإصلاح المقترح:** احفظ `{ nextAuditId, auditLog }` في مفتاح واحد أو أدرجهما ضمن `saveAll` الذرّي، وافحص نجاح الحفظين؛ عند الفشل أزل الإدخال من الذاكرة أو أظهر تحذيرًا واضحًا للمستخدم.

### [14] 🟡 `loadAll`/`readSavedValue` بلا تحقق أنواع + دمج نصي للكمية في `addPurchase` — SaveScript.js:53-62, 127-151 / GlobalScript.js:405-409

- **الفئة:** سلامة بيانات / تحقق من الأنواع.
- **الوصف:** `readSavedValue` يقبل أي قيمة JSON صالحة (نص/كائن/رقم) ويعيدها كما هي، و`loadAll` يضعها مباشرة في متغيرات المصفوفات والعدادات دون التحقق من `Array.isArray` أو رقمية العدّادات. مع بيانات مستوردة/قديمة تالفة (أو استيراد [3]) تصبح `products` نصًا مثلًا فتنكسر الصفحات عند `.push`/`.length`، أو `nextSaleId` نصًا غير رقمي فينتج `NaN` في المعرّفات. كذلك `addPurchase` يفترض أن `product.count`/`cost` أرقام، وعند كون `product.count` نصًا مثل `"10"` فإن `product.count + qty` يدمج نصيًا فيصبح `"105"` بدل `15`، ومتوسط التكلفة/الإجمالي غير مقرّبين.
- **الدليل:**

```js
// SaveScript.js:53-62, 127-131
function readSavedValue(key, fallback) {
  let raw = localStorage.getItem(key);
  if (raw === null || raw === "") return fallback;
  try {
    let value = JSON.parse(raw);
    return (value === null || value === undefined) ? fallback : value;
  } catch (e) {
    return fallback;
  }
}
function loadAll() {
  products = readSavedValue("products", []);
  nextSaleId = readSavedValue("nextSaleId", 0);
// GlobalScript.js:405-409
  let oldTotal = product.count * product.cost;
  let newTotal = oldTotal + qty * unitCost;
  let newCount = product.count + qty;
  product.cost = newCount > 0 ? (newTotal / newCount) : unitCost;
  product.count = newCount;
```

- **خطوات إعادة الإنتاج:**
  1. استورد ملف نسخة احتياطية يحتوي `"products": "x"` أو `"nextSaleId": "abc"` أو منتجًا بـ `{"count":"10","cost":"5"}` (أو عدّل `localStorage` يدويًا).
  2. أعد التحميل: **النتيجة الفعلية:** أخطاء JS في `products.push`/`products.length` أو معرّفات `NaN`، وفي `purchases.html` إضافة كمية 5 للمنتج تجعل الكمية `"105"` بدل `15` والتكلفة `NaN`/غير مقربة.
- **الإصلاح المقترح:** في `readSavedValue`/`loadAll` تحقق من `Array.isArray` للمصفوفات و`Number.isFinite` للأعداد واستخدم قيمًا افتراضية/تصحيحًا (coercion) عند القراءة؛ وفي `addPurchase` حوّل `Number(product.count)` و`Number(product.cost)` وقرّب التكلفة/الإجمالي بالمنزلتين.

### [15] 🟡 مفتاح «آخر 7 أيام» بدون سنة — dashboardScript.js:97-114

- **الفئة:** حسابات/عرض بيانات.
- **الوصف:** مخطط المبيعات الأسبوعي (`renderCharts`) يبني مفاتيح الأيام بصيغة `day/month` فقط دون السنة، ثم يجمع كل بيع بنفس `day/month` أيا كانت سنته. أي بيع في سنة سابقة/لاحقة بنفس اليوم والشهر (مثلاً بيانات مستوردة أو مبيعات بتاريخ مستقبلي) يُضاف إلى خانة اليوم الحالي في المخطط.
- **الدليل:**

```js
// dashboardScript.js:97-113
  const last7Days = {};
  for (let i = 6; i >= 0; i--) {
    let d = new Date();
    d.setDate(d.getDate() - i);
    let dateStr = d.getDate() + "/" + (d.getMonth() + 1);
    last7Days[dateStr] = 0;
  }

  for (let i = 0; i < products.length; i++) {
    let sale = products[i];
    if (sale.date) {
      let saleDate = new Date(sale.date);
      let dateStr = saleDate.getDate() + "/" + (saleDate.getMonth() + 1);
      if (last7Days[dateStr] !== undefined) {
        last7Days[dateStr] += (Number(sale.total) || 0);
      }
    }
  }
```

- **خطوات إعادة الإنتاج:**
  1. أضف/استورد عملية بيع بتاريخ `2025-12-17T10:00:00` (نفس يوم وشهر اليوم مع سنة مختلفة) وقيمة كبيرة.
  2. افتح `dashboard.html`؛ **النتيجة الفعلية:** تظهر قيمتها داخل عمود اليوم في مخطط آخر 7 أيام.
- **الإصلاح المقترح:** استخدم مفتاح التاريخ الكامل عبر `getLocalDateStr(sale.date)` و`getLocalDateStr(new Date(...))` (YYYY-MM-DD) بدل `day/month`.

### [16] 🟡 `updateFilteredChart` يحسب المبيعات المستقبلية بـ `Math.abs` — dashboardScript.js:188-198

- **الفئة:** منطق فلاتر التاريخ.
- **الوصف:** عند تصفية مبيعات الفترة (`day/week/month/year`) يُحسب الفرق `Math.ceil(Math.abs(now - saleDate)/day)`، فتُعامل المبيعات ذات التاريخ المستقبلي كأنها ماضية بنفس المسافة وتُدرج في الفترة. مثلاً بيع بتاريخ غد يعطي `diffDays=1` فيظهر في فلتر «اليوم» و«الأسبوع»، وبيع بعد سنة في حدود 365 يومًا يظهر في فلتر «السنة».
- **الدليل:**

```js
// dashboardScript.js:188-198
  for (let i = 0; i < products.length; i++) {
    let sale = products[i];
    if (!sale.date) continue;

    let saleDate = new Date(sale.date);
    let diffDays = Math.ceil(Math.abs(now - saleDate) / (1000 * 60 * 60 * 24));

    if (period === 'day' && diffDays <= 1) filtered.push(sale);
    if (period === 'week' && diffDays <= 7) filtered.push(sale);
    if (period === 'month' && diffDays <= 30) filtered.push(sale);
    if (period === 'year' && diffDays <= 365) filtered.push(sale);
  }
```

- **خطوات إعادة الإنتاج:**
  1. استورد عملية بيع بتاريخ غدٍ (أو بعد 3 أيام).
  2. افتح لوحة التحكم واضغط فلتر «اليوم» ثم «الأسبوع».
  3. **النتيجة الفعلية:** يظهر البيع المستقبلي ضمن نتائج المخطط. كذلك `diffDays <= 1` يعني نافذة تصل إلى 24 ساعة فقط وقد تستبعد بداية اليوم حسب الساعة.
- **الإصلاح المقترح:** استخدم فرقًا زمنيًا غير مطلق واشترط `saleDate <= now && (now - saleDate) <= limitMs` مع حدود بداية/نهاية اليوم للفترة المطلوبة.

### [17] 🟡 تكرار أسماء العملاء وعدم تحديث السجلات القديمة وحذف عميل بديون قائمة — customersScript.js:109-154, 172-196 / indexScript.js:100-119

- **الفئة:** سلامة بيانات العملاء.
- **الوصف:** (أ) `saveCustomer` (وإضافة العميل السريعة في `indexScript.js:100-119`) لا يمنعان تكرار اسم العميل ولا يتحققان من صيغة الهاتف؛ التطبيق يعتمد كثيرًا على الاسم (`findCustomerByName`، `findCustomerForDebt` fallback بالاسم، `getCustomerStats`)، فتتوزع/تختلط الديون والتحصيل والواتساب بين عملاء بنفس الاسم. (ب) عند تعديل اسم عميل، التحديث يقتصر على `debts`/`products` التي `customerId` فيها مطابق؛ السجلات القديمة التي `customerId: null` وتطابق الاسم القديم لا تُحدَّث فتفقد ارتباطها الإحصائي. (ج) `deleteCustomer` يحذف العميل ويصفّر `customerId` في الديون والمبيعات لكنه يُبقي الديون غير المدفوعة معلّقة بلا عميل؛ وإذا أُنشئ لاحقًا عميل جديد بنفس الاسم سيعيد fallback بالاسم ربط الدين القديم بالعميل الجديد تلقائيًا.
- **الدليل:**

```js
// customersScript.js:119-134 — تحديث السجلات ذات customerId فقط
  if (editId) {
    let customer = findCustomerById(editId);
    if (customer) {
      customer.name = name;
      customer.phone = phone;
      for (let i = 0; i < debts.length; i++) {
        if (debts[i].customerId !== null && debts[i].customerId !== undefined &&
            Number(debts[i].customerId) === Number(customer.id)) {
          debts[i].customer = name;
        }
      }
// customersScript.js:172-184 — حذف العميل يترك ديونه قائمة
function deleteCustomer(id) {
  let customer = findCustomerById(id);
  if (!customer) return;
  showConfirm(t("customers_confirm_delete", { name: escapePrint(customer.name) }), function() {
    ...
    for (let i = 0; i < debts.length; i++) {
      if (debts[i].customerId !== null && debts[i].customerId !== undefined &&
          Number(debts[i].customerId) === Number(id)) {
        debts[i].customerId = null;
      }
    }
```

- **خطوات إعادة الإنتاج:**
  1. أضف عميلين بالاسم نفسه «أحمد» بأرقام مختلفة، ثم سجّل دينًا يدويًا باسم «أحمد» من `debts.html`؛ **النتيجة:** يُربط بالأول فقط (`findCustomerByName`) وتظهر إحصائيات/واتساب مربكة.
  2. أضف عميلًا قديمًا بدينٍ `customerId:null` مطابق لاسمه، ثم عدّل اسمه من صفحة العملاء؛ **النتيجة:** يبقى `debt.customer` بالاسم القديم وينفصل الدين عن إحصائيات العميل.
  3. احذف عميلًا عليه دين غير مدفوع؛ **النتيجة:** يُسمح بالحذف ويبقى الدين معلّقًا بلا `customerId`، ثم أي عميل جديد بنفس الاسم يرثه عبر البحث بالاسم.
- **الإصلاح المقترح:** امنع تكرار الاسم (أو اجعل الاختيار بالمعرّف) مع تحقق بسيط من الهاتف، وحدّث السجلات القديمة بالاسم القديم عند التعديل، وامنع حذف عميل عليه ديون غير مدفوعة أو اعرض خيارًا واضحًا لمعالجتها.

### [18] 🟡 حفظ المخزون لكل ضربة مفتاح + Audit لكل `change` + أسماء منتجات مكررة — ProductsAdjustScript.js:38-74, 100-111

- **الفئة:** أداء / سجل تدقيق / سلامة بيانات.
- **الوصف:** (أ) حدث `input` على كل خلية يستدعي `saveAll()` الذي يسلسل كل قاعدة البيانات إلى `localStorage` عند كل ضربة مفتاح، ما يسبب بطئًا ملحوظًا مع كبر البيانات. (ب) حدث `change` يسجّل `product_edit` في الـ Audit دائمًا حتى لو كانت القيمة المرسلة غير صالحة (مثل كمية سالبة/نص فارغ) أو لم تتغير أصلًا. (ج) زر «إضافة منتج» يضيف منتجًا بالاسم المترجم `inventory_new_product_name` في كل نقرة؛ والنقر مرتين أو عدم إعادة التسمية ينتج منتجين بنفس الاسم. كذلك تعديل الاسم يدويًا لاسم منتج موجود مسموح. لأن البحث والخصم (`searchForName`/`decreaseCount`/`searchForCost`) يطابق أول منتج بالاسم فقط، يتوزع المخزون/البيع بين منتجات مكررة بشكل خفي.
- **الدليل:**

```js
// ProductsAdjustScript.js:38-64 (input → saveAll عند كل ضربة)
document.getElementById("productsBody").addEventListener("input", function(e) {
  ...
  if (field === "name") {
    ...
    product.name = val;
  } else {
    let n = Number(input.value);
    if (!Number.isFinite(n) || n < 0) {
      input.classList.add("invalid");
      return;
    }
    product[field] = n;
  }
  saveAll();
});
// ProductsAdjustScript.js:67-74 (change → Audit دائمًا)
document.getElementById("productsBody").addEventListener("change", function(e) {
  ...
  addAudit("product_edit", t("audit_d_product_edit", { name: product.name }));
});
// ProductsAdjustScript.js:100-102
document.getElementById("addProductBtn").addEventListener("click", function() {
  totalProducts.push({ name: t("inventory_new_product_name"), count: 0, cost: 0, retailPrice: 0, wholesalePrice: 0 });
  saveAll();
```

- **خطوات إعادة الإنتاج:**
  1. افتح `productsAdjustMenu.html` واكتب في حقل كمية/سعر؛ **النتيجة:** `saveAll` يُنفّذ مع كل حرف، ثم بمجرد مغادرة الحقل يُسجّل `product_edit` حتى لو عدّلت القيمة إلى قيمة غير صالحة ورُفضت.
  2. اضغط «إضافة منتج» مرتين دون إعادة تسمية؛ **النتيجة:** منتجان بنفس الاسم «منتج جديد»؛ عند البيع يُخصم المخزون من الأول فقط ويبقى الثاني غير مرئي للمبيعات.
- **الإصلاح المقترح:** احفظ في `change`/`blur` فقط أو استخدم debounce، وسجّل الـ Audit عند تغيّر فعلي صالح مع تسجيل القيمة القديمة/الجديدة، وامنع إضافة/إعادة تسمية المنتج إلى اسم موجود (أو انتقل إلى معرّف منتج فريد).

### [19] 🟡 باركود يعتمد على ASCII فقط وكود غير مستقر `P####` للعربية — ProductsAdjustScript.js:136-140 / GlobalScript.js:792-800

- **الفئة:** باركود / i18n.
- **الوصف:** ترميز Code128B نفسه سليم (جدول الأنماط 107 عنصرًا، Start B=104، Stop=106، وحساب checksum صحيح، والمدى 32..94 لـ Code128B). المشكلة في اختيار المحتوى: `getBarcodeCodeForProduct` يأخذ اسم المنتج وينقّيه من كل ما هو خارج ASCII (32-126)؛ فالمنتج العربي بالكامل يصبح كوده `P` + رقم **فهرس المنتج الحالي + 1** (غير ثابت: إضافة/حذف منتج قبله تغيّر الكود المطبوع سابقًا لنفس المنتج). والمنتج المختلط مثل «طماطم A12» يُطبع باركوده على `A12` فقط بينما يعرض الملصق الاسم الكامل، فيبدو الباركود وكأنه يمثل الاسم كله. كما أن المنتجات المكررة الاسم تشترك في نفس الكود.
- **الدليل:**

```js
// ProductsAdjustScript.js:136-140
function getBarcodeCodeForProduct(product, index) {
  let clean = (sanitizeBarcodeText(product.name) || "").trim();
  if (clean) return clean;
  return "P" + String(index + 1).padStart(4, "0");
}
// GlobalScript.js:792-799
function sanitizeBarcodeText(text) {
  let s = String(text || "");
  let out = "";
  for (let i = 0; i < s.length; i++) {
    let code = s.charCodeAt(i);
    if (code >= 32 && code <= 126) out += s.charAt(i);
  }
  return out;
}
```

- **خطوات إعادة الإنتاج:**
  1. أضف منتجين عربيين «بطاطس» و«طماطم» واطبع ملصق الباركود للثاني (يظهر الكود `P0002`).
  2. احذف المنتج الأول أو أضف منتجًا قبله، ثم اطبع الملصق للمنتج نفسه؛ **النتيجة:** الكود تغيّر إلى `P0001`/`P0003`، والملصق القديم لم يعد يطابق المنتج.
  3. أضف منتجًا اسمه «أرز Basmati»؛ **النتيجة:** الكود المطبوع `Basmati` فقط (اختفت العربية من ترميز الباركود).
- **الإصلاح المقترح:** خزّن كود باركود فريدًا وثابتًا لكل منتج (مثل `P` + معرّف المنتج أو حقل `barcode` قابل للتعديل) بدل اشتقاقه من الاسم/الفهرس، واعرض الكود المستخدم في الملصق مع توضيح أنه ASCII فقط أو ولّد ترميزًا يدعم العربية.

### [20] 🟡 `deleteExpense` يعرض نجاحًا زائفًا عند عدم وجود العنصر — expensesScript.js:92-113

- **الفئة:** منطق واجهة / رسائل.
- **الوصف:** إذا لم يوجد المصروف المطابق للمعرّف (`removed === null`) يستمر الكود في `saveAll()` وإعادة الرسم ثم يعرض Toast «تم الحذف» رغم عدم حذف شيء. يمكن الوصول لذلك عبر نقرتين سريعتين على زر الحذف تفتحان تأكيدين (التأكيد الثاني بعد حذف العنصر في الأول)، أو من صف قديم في DOM بعد تغيّر البيانات/تبويب آخر.
- **الدليل:**

```js
// expensesScript.js:92-112
function deleteExpense(id) {
  showConfirm(t("expenses_confirm_delete"), function() {
    let removed = null;
    for (let i = 0; i < expenses.length; i++) {
      if (expenses[i].id === id) {
        removed = expenses[i];
        expenses.splice(i, 1);
        break;
      }
    }
    saveAll();
    if (removed) {
      addAudit("expense_delete", t("audit_d_expense_delete", {
        category: getExpenseCategoryLabel(removed.category),
        amount: removed.amount,
        currency: t("currency_" + getCurrencyCode())
      }));
    }
    renderExpenses();
    showToast(t("expenses_deleted_toast"), "success");
  });
}
```

- **خطوات إعادة الإنتاج:**
  1. افتح `expenses.html` واضغط زر ✕ لمصروف مرتين بسرعة (أو استدعِ `deleteExpense` بمعرّف غير موجود).
  2. أكّد نافذتي التأكيد بالتتابع.
  3. **النتيجة الفعلية:** تُعرض رسالة «تم الحذف» في الثاني رغم أن لا شيء حُذف (ولا Audit).
- **الإصلاح المقترح:** إذا كان `!removed` اعرض رسالة «غير موجود» وارجع فورًا قبل `saveAll`/`render`/Toast، وتأكد من إغلاق/منع فتح أكثر من تأكيد لنفس العنصر.

### [21] 🟡 تصدير النسخة الاحتياطية: الرابط غير مُلحق وإلغاء URL فوري — SettingsScript.js:130-145 — Suspected

- **الفئة:** سلوك متصفح / تنزيل الملفات. **الحالة:** Suspected (نجاح التنزيل يعتمد على المتصفح/المنصة).
- **الوصف:** زر التصدير ينشئ `Blob` و`URL` ثم `a.click()` بدون إلحاق `a` بالـ DOM، ويستدعي `URL.revokeObjectURL(url)` في السطر التالي مباشرة. بعض المتصفحات (Firefox/Safari) أو بيئات Embedded قد تتعامل مع التنزيل بشكل غير متزامن فتفقد الـ Blob قبل بدء التنزيل فتكون النسخة الاحتياطية فارغة/غير منزّلة. للمقارنة، `toCSVDownload` في `GlobalScript.js:691-701` تُلحق الرابط بالـ DOM وتؤجل الإلغاء ثانية.
- **الدليل:**

```js
// SettingsScript.js:136-145
  let dataStr = JSON.stringify(backupData, null, 2);
  let blob = new Blob([dataStr], { type: "application/json" });
  let url = URL.createObjectURL(blob);

  let a = document.createElement("a");
  a.href = url;
  a.download = "backup_" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  URL.revokeObjectURL(url);
});
```

- **خطوات إعادة الإنتاج (كيفية التحقق):**
  1. فعّل Export من `settings.html` على Firefox/Safari وعلى Electron (Windows/Linux).
  2. راقب إن كان الملف يُنزَّل فعلًا وبالحجم الصحيح؛ أعد المحاولة مع نسخة بيانات كبيرة.
  3. **إذا فشل التنزيل** فهذا يؤكد السبب؛ الحل: ألحق `a` بـ `document.body` ثم `a.click(); a.remove();` وأجّل `revokeObjectURL` عبر `setTimeout(..., 1000)` كما في `toCSVDownload`.
- **الإصلاح المقترح:** أضف الرابط إلى `document.body`، نفّذ النقر، أزله، وأجّل `URL.revokeObjectURL(url)` بعد ثانية على الأقل.

### [22] 🟡 تصنيف المصروف يطابق العربي الحرفي فقط — expensesScript.js:10-23 / expenses.html:37-44

- **الفئة:** i18n / تماسك البيانات.
- **الوصف:** `getExpenseCategoryLabel` يعتمد خريطة مفاتيح بقيم عربية حرفية («إيجار»، «كهربا ومياه»...) مطابقة لقيم `<option value="...">` العربية الثابتة في `expenses.html`. أي بيانات قديمة/مستوردة تحتوي تصنيفًا مختلفًا (إنجليزي، بمسافة زائدة، صيغة أخرى) تُعرض كما هي دون ترجمة في الجدول وCSV وAudit. أيضًا قيمة الحفظ تظل عربية دائمًا مهما كانت لغة الواجهة، فالربط هشّ أمام تغيير نصوص الخيارات مستقبلًا.
- **الدليل:**

```js
// expensesScript.js:10-23
function getExpenseCategoryLabel(category) {
  let map = {
    "إيجار": "expenses_cat_rent",
    "كهربا ومياه": "expenses_cat_utilities",
    "أجور": "expenses_cat_wages",
    "مواصلات ونقل": "expenses_cat_transport",
    "مواد تعبئة": "expenses_cat_packaging",
    "صيانة": "expenses_cat_maintenance",
    "أخرى": "expenses_cat_other"
  };
  let key = map[category];
  if (key) return t(key);
  return category || "-";
}
// expenses.html:37-39 — القيم عربية ثابتة والنص فقط مترجم
<select class="nameArea" id="expenseCategory">
  <option value="إيجار" data-i18n="expenses_cat_rent">إيجار</option>
  <option value="كهربا ومياه" data-i18n="expenses_cat_utilities">كهربا ومياه</option>
```

- **خطوات إعادة الإنتاج:**
  1. استورد/اكتب مصروفًا بتصنيف `"rent"` أو `"إيجار "` (بمسافة).
  2. افتح صفحة المصاريف وبدّل اللغة إلى الإنجليزية؛ **النتيجة الفعلية:** يظهر التصنيف الخام غير مترجم في الجدول/CSV.
- **الإصلاح المقترح:** خزّن مفاتيح ثابتة (مثل `rent`, `utilities`...) في `value` وترجم عبر `t("expenses_cat_" + key)`، مع خريطة توافق للقيم العربية القديمة (وتقليم المسافات).

### [23] 🟡 تسريب `.thermal-pdf-holder` وفشل محتمل للعربي في PDF — GlobalScript.js:847-882 — Suspected

- **الفئة:** طباعة/PDF (html2canvas + jsPDF). **الحالة:** Suspected (يعتمد على المتصفح/Electron/ملفات `file://`).
- **الوصف:** الفكرة الحالية ترسم HTML عبر `html2canvas` ثم تضع الصورة في jsPDF، وبذلك لا يعتمد النص العربي على خط jsPDF بل على لقطة html2canvas (قد تنجح ما لم تفشل الخطوط/SVG). المشكلة المؤكدة: إذا رمى `h2c(target, ...)` خطأً متزامنًا (قبل إرجاع Promise) أو حدث استثناء قبل `.then`، لا يوجد `try/catch` ولا `finally`، فيبقى عنصر `holder` (بعرض 76mm معلّق في `position: fixed; left: -10000px`) في DOM بلا Toast خطأ. كما أن نجاح التقاط الخط العربية `IBM Plex Sans Arabic` على `file://` أو CORS/SVG قد يختلف حسب البيئة (Suspected)، و`pdf.addImage` يرسم الصورة بأبعاد `pdfW-4 × pdfH-4` في صفحة ارتفاعها `pdfH` (تشويه نسبة طفيف عند الهوامش).
- **الدليل:**

```js
// GlobalScript.js:855-881
  let holder = document.createElement("div");
  holder.className = "thermal-pdf-holder";
  ...
  holder.innerHTML = html;
  document.body.appendChild(holder);

  let target = holder.querySelector(".thermal-doc") || holder;
  showToast(t("pdf_generating"), "info");

  h2c(target, { scale: 2, backgroundColor: "#ffffff", useCORS: false }).then(function(canvas) {
    let imgData = canvas.toDataURL("image/jpeg", 0.95);
    let pdfW = 80;
    let pdfH = (canvas.height * pdfW) / canvas.width;
    let pdf = new jsPDFCtor({ unit: "mm", format: [pdfW, pdfH], orientation: "portrait" });
    pdf.addImage(imgData, "JPEG", 2, 2, pdfW - 4, pdfH - 4);
    pdf.save(filename || "thermal.pdf");
    holder.remove();
    showToast(t("pdf_saved"), "success");
  }).catch(function(err) {
    holder.remove();
    showToast(t("pdf_failed"), "error");
  });
```

- **خطوات إعادة الإنتاج (كيفية التحقق):**
  1. من `closing.html` اضغط «تحميل PDF (80mm)» على متصفح/Electron المستهدف مع فاتورة تحتوي أسماء عربية وباركود.
  2. افحص ملف PDF الناتج: هل العربية واضحة؟ هل الباركود سليم؟
  3. لمحاكاة الخطأ المتزامن: اجعل `html2canvas` يرمي استثناءً فور الاستدعاء (أو حجب الملف)؛ **النتيجة المتوقعة:** بقاء `div.thermal-pdf-holder` في DOM وعدم ظهور Toast.
- **الإصلاح المقترح:** غلّف الاستدعاء بـ `try/catch/finally` أو `Promise.resolve().then(() => h2c(...))` مع إزالة `holder` في `finally`، واحسب أبعاد `addImage` للحفاظ على النسبة (أو استخدم `pdf.output('datauristring')` دون تشويه)، واختبر العربية فعليًا على المنصات المستهدفة.

### [24] 🟢 تنسيق الأرقام لا يستخدم `getLocale()` — closingScript.js:19-23, 43-46 / dashboardScript.js:78-89, 427-433 / expensesScript.js:57 / debtsScript.js:44-45 / purchasesScript.js:113

- **الفئة:** i18n / تنسيق أرقام.
- **الوصف:** التطبيق يبدّل اللغة بين `ar` و`en` و`getLocale()` يعيد `ar-EG` أو `en-US`، لكن معظم استدعاءات `toLocaleString()` تُنفَّذ بدون وسيط locale فتستخدم لغة المتصفح/النظام الافتراضية، فيظهر فاصل/أرقام مختلفة عن لغة الواجهة (مثلاً واجهة إنجليزية وأرقام عربية شرقية على نظام عربي، أو العكس). جانب من الكود يستخدم `getLocale()` (التواريخ في `printHtml`) والبعض لا، فتتناقض الأرقام داخل نفس التقرير.
- **الدليل:**

```js
// closingScript.js:19-21
  document.getElementById("sumCash").textContent = currentSummary.salesCash.toLocaleString() + " " + currency;
  document.getElementById("sumCredit").textContent = currentSummary.salesCredit.toLocaleString() + " " + currency;
  document.getElementById("sumCollections").textContent = currentSummary.collections.toLocaleString() + " " + currency;
// dashboardScript.js:78-80
  setText("kpiRevenue", totalRevenue.toLocaleString() + " " + currency);
  setText("kpiExpenses", totalExpenses.toLocaleString() + " " + currency);
  setText("kpiDebts", totalUnpaid.toLocaleString() + " " + currency);
```

- **خطوات إعادة الإنتاج:**
  1. اجعل لغة المتصفح/النظام `ar-EG` بينما لغة التطبيق `en` (أو العكس).
  2. افتح `closing.html` أو `dashboard.html`؛ **النتيجة:** الأرقام تستخدم تنسيق النظام لا تنسيق لغة التطبيق.
- **الإصلاح المقترح:** مرّر `getLocale()` لجميع استدعاءات `toLocaleString`/`toLocaleDateString` (أو أنشئ دالة `formatNumber(n)` موحّدة في `GlobalScript.js` واستخدمها في الصفحات).

### [25] 🟢 18 عنصر `<label>` بلا ربط `for`/`id` — closing.html:69-73 وغيره من صفحات HTML

- **الفئة:** إمكانية وصول (Accessibility) / HTML.
- **الوصف:** جميع عناصر `<label>` الـ 18 في الصفحات الإحدى عشرة (مثل `closing.html`، `index.html`، `customers.html`، `settings.html`...) لا تحتوي خاصية `for`، والحقول المرتبطة بها بصريًا تملك IDs لكن دون ربط برمجي. النقر على الـ label لا ينقل التركيز للحقل، وقارئات الشاشة لا تربطه بالحقل. ملاحظة: حقول `number` في `closing.html` تفتقر أيضًا إلى `min="0"` (مرتبطة بالتحقق في [12]).
- **الدليل:**

```html
<!-- closing.html:69-73 -->
<label style="display:block; margin-bottom:6px; font-size:13px;" data-i18n="closing_opening_label">كاش بداية اليوم (في الدرج):</label>
<input type="number" class="nameArea" id="openingCash" placeholder="0" oninput="recalcExpected()">

<label style="display:block; margin-bottom:6px; font-size:13px;" data-i18n="closing_actual_label">الكاش الفعلي في الدرج الآن:</label>
<input type="number" class="nameArea" id="actualCash" placeholder="0" oninput="recalcExpected()">
```

- **خطوات إعادة الإنتاج:**
  1. افتح `closing.html` وانقر على نص «كاش بداية اليوم»؛ **النتيجة:** لا ينتقل التركيز إلى حقل `openingCash`.
  2. شغّل قارئ شاشة على أي نموذج في الصفحات؛ **النتيجة:** الحقول تُعلن دون أسماء مرتبطة برمجيًا.
- **الإصلاح المقترح:** أضف `for="openingCash"` (وهكذا لكل label) مطابقًا لـ `id` الحقل المقابل في جميع الصفحات.
