
const { makeViewToken } = require('./viewLink');

const { APP_BASE_URL } = process.env;
if (!APP_BASE_URL) throw new Error('APP_BASE_URL harus di-set di .env');
const BASE = APP_BASE_URL.replace(/\/+$/, '');

const DIVISION_NAME_MAP = {
  1:  'BOD',
  2:  'FINANCIAL DEPARTMENT',
  3:  'FINANCE, ACCOUNTING & TAX',
  4:  'PURCHASING',
  5:  'COSTING CONTROL',
  6:  'SALES & MARKETING',
  7:  'BUSINESS DEVELOPMENT',
  8:  'PRODUCTION DEPARTMENT',
  9:  'PRODUCTION PLANNING & INVENTORY CONTROL DEVELOPMENT',
  10: 'PACKAGING DESIGN & TECHNICAL DEVELOPMENT',
  11: 'PRODUCTION PLANNING & PREPARATION',
  12: 'WAREHOUSE',
  13: 'DELIVERY',
  14: 'PRODUCTION PROCESS DEVELOPMENT',
  15: 'PRINTING PRODUCTION (OFFSET)',
  16: 'POST PRESS PRODUCTION (FINISHING)',
  17: 'PRODUCTION MAINTENANCE',
  18: 'QUALITY CONTROL & ASSURANCE',
  19: 'QUALITY CONTROL',
  20: 'HRD & GA',
  21: 'GENERAL MAINTENANCE',
  22: 'IT',
  23: 'QUALITY, HEALTH, SAFETY & ENVIRONMENT MANAGEMENT',
};

function divisionNameById(id) {
  const n = Number(id);
  if (!Number.isFinite(n)) return '';
  return DIVISION_NAME_MAP[n] || '';
}


function woViewUrl(id) {
  const vt = (typeof makeViewToken === 'function') ? makeViewToken(id) : null;
  const path = `/apps/patrol/${encodeURIComponent(id)}/view`;
  return vt ? `${BASE}${path}?vt=${encodeURIComponent(vt)}` : `${BASE}${path}`;
}

function esc(v) {
  if (v == null) return '-';
  return String(v)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;')
    .replace(/'/g,'&#39;');
}

function parseInfoText(info) {
  if (!info) return {};
  if (typeof info === 'object') return info;
  try { return JSON.parse(String(info)); } catch { return {}; }
}

function normalizeAction(action = '') {
  const a = String(action || '').trim().toUpperCase();
  
  if (a === 'CREATED') return 'SUBMITTED';
  if (a === 'SUBMIT')  return 'SUBMITTED';
  return a;
}

function niceTitleByAction(action = 'status:DONE') {
  const a = normalizeAction(action);
  if (a === 'SUBMITTED')       return 'New Work Order';
  if (a === 'UPDATED')         return 'Work Order Update';
  if (a === 'STATUS:DONE')     return 'Work Order Submitted';
  if (a === 'STATUS:REVISED')  return 'Work Order Revised';
  if (a === 'STATUS:RESUBMIT') return 'Work Order Resubmitted';
  if (a === 'STATUS:CLOSED')   return 'Work Order Closed';
  return 'Work Order Update';
}


function safeMeta(wo) {
  const info = parseInfoText(wo?.info_text);
  const requester = wo?.requester || {};

  
  const requesterName = requester?.full_name || wo?.requester_name || '';

  
  let fromDivisionName = '';
  if (requester?.division_id != null) {
    fromDivisionName = divisionNameById(requester.division_id);
  }
  
  if (!fromDivisionName && requester?.Division?.name) {
    fromDivisionName = requester.Division.name.replace(/^\s*\d+\s+/, '').trim();
  }

  
  let toDivisionName = '';
  const assignedDivId = info?.assigned_division_id ?? null;
  if (assignedDivId != null) toDivisionName = divisionNameById(assignedDivId);

  if (!toDivisionName) {
    if (wo?.Division?.name) {
      toDivisionName = wo.Division.name.replace(/^\s*\d+\s+/, '').trim();
    } else if (wo?.division_id != null) {
      toDivisionName = divisionNameById(wo.division_id);
    }
  }

  return { requesterName, fromDivisionName, toDivisionName };
}


function woEmailHtml({ wo, action = 'status:DONE' }) {
  const a = normalizeAction(action);
  const url = woViewUrl(wo.id);
  const titleText = niceTitleByAction(a);

  const woNo = wo.wo_no || wo.public_id || wo.id;
  const pri  = wo.priority?.name || wo.priority?.code || 'Medium';
  const loc  = wo.location || wo.location_name || '-';

  const meta = safeMeta(wo);
  const requesterName = meta.requesterName || '-';
  const fromDiv = meta.fromDivisionName || '-';
  const toDiv   = meta.toDivisionName   || '-';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(titleText)}</title>
  <style>
    body,table,td,p{margin:0;padding:0} table{border-collapse:collapse!important}
    .wrap{background:#f6f7fb;padding:24px 12px}
    .card{max-width:560px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;
          box-shadow:0 1px 3px rgba(16,24,40,.06)}
    .head{padding:20px 24px 10px;font:700 22px/1.2 ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Arial}
    .panel{margin:8px 24px 16px;border:1px solid #eceff3;border-radius:12px;padding:8px}
    .row{display:flex;gap:12px;padding:12px 10px;border-bottom:1px solid #f1f3f7}
    .row:last-child{border-bottom:none}
    .label{width:150px;color:#475467;font:600 14px/1.25 ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Arial}
    .value{flex:1;color:#101828;font:400 14px/1.25 ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Arial}
    .cta{padding:0 24px 24px}
    .btn{display:inline-block;background:#5856d6;color:#fff!important;text-decoration:none;
         padding:12px 18px;border-radius:10px;font:600 14px/1 ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Arial}
    .foot{color:#98a2b3;font:400 12px/1.4 ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Arial;padding:0 24px 22px}
    @media (max-width:599px){ .panel{margin:8px 12px 16px} .row{display:block} .label{width:auto;margin-bottom:4px;display:block} }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div class="head">${esc(titleText)}</div>
      <div class="panel">
        <div class="row"><div class="label">WO No.</div><div class="value">${esc(woNo)}</div></div>
        <div class="row"><div class="label">Title</div><div class="value">${esc(wo.title || '-')}</div></div>
        <div class="row"><div class="label">Requester</div><div class="value">${esc(requesterName)}</div></div>
        <div class="row"><div class="label">From Division</div><div class="value">${esc(fromDiv)}</div></div>
        <div class="row"><div class="label">To Division</div><div class="value">${esc(toDiv)}</div></div>
        <div class="row"><div class="label">Priority</div><div class="value">${esc(pri)}</div></div>
        <div class="row"><div class="label">Location</div><div class="value">${esc(loc)}</div></div>
      </div>
      <div class="cta"><a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Open Work Order</a></div>
      <div class="foot">
        If the button doesn’t work, open:<br>
        <a href="${esc(url)}" style="color:#5856d6">${esc(url)}</a>
      </div>
    </div>
  </div>
</body>
</html>`;
}

module.exports = { woViewUrl, woEmailHtml };
