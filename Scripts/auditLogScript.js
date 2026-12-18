// ============================================
// auditLogScript.js - سجل النشاط
// ============================================

window.addEventListener("pageshow", function() {
  loadAll();
  renderAuditLog();
});

window.onDataReloaded = function() {
  renderAuditLog();
};

function getAuditActionLabel(action) {
  let key = "audit_" + action;
  if (typeof I18N !== "undefined" && I18N[key]) return t(key);
  return action || "-";
}

function renderAuditLog() {
  let tbody = document.getElementById("auditBody");
  if (!tbody) return;

  let actionFilter = document.getElementById("auditFilterAction").value;
  let search = (document.getElementById("auditSearch").value || "").trim().toLowerCase();

  let html = "";
  let shown = 0;
  for (let i = auditLog.length - 1; i >= 0; i--) {
    let entry = auditLog[i];
    if (actionFilter && entry.action !== actionFilter) continue;
    let details = String(entry.details || "");
    let actionLabel = getAuditActionLabel(entry.action);
    if (search && details.toLowerCase().indexOf(search) === -1 &&
        String(entry.action || "").toLowerCase().indexOf(search) === -1 &&
        actionLabel.toLowerCase().indexOf(search) === -1) continue;

    shown++;
    html +=
      '<tr>' +
        '<td class="row-num">' + shown + '</td>' +
        '<td class="cell-text mono" style="font-size:11px; text-align:center;">' + formatDateTimeShort(entry.date) + '</td>' +
        '<td class="cell-text" style="font-weight:600;">' + escapePrint(actionLabel) + '</td>' +
        '<td class="cell-text">' + escapePrint(details) + '</td>' +
      '</tr>';
  }

  if (shown === 0) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:24px; color:var(--text-muted);">' + t("audit_empty") + '</td></tr>';
  } else {
    tbody.innerHTML = html;
  }
}
