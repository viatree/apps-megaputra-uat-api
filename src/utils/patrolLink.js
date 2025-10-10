'use strict';

const { APP_BASE_URL } = process.env;
if (!APP_BASE_URL) throw new Error('APP_BASE_URL harus di-set di .env');
const BASE = APP_BASE_URL.replace(/\/+$/, '');

const { makeViewToken } = require('./viewLink');

function patrolViewUrl(id) {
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
function niceTitleByAction(action = 'created') {
  const a = String(action || '').toUpperCase();
  if (a === 'CREATED')         return 'Patrol Created';
  if (a === 'STATUS:DONE')     return 'Patrol Submitted';
  if (a === 'STATUS:REVISED')  return 'Patrol Revised';
  if (a === 'STATUS:RESUBMIT') return 'Patrol Resubmitted';
  if (a === 'STATUS:CLOSED')   return 'Patrol Closed';
  if (a === 'REMIND')          return 'Patrol Reminder';
  return 'Patrol Update';
}
function stripDivisionPrefix(name) {
  return String(name || '').replace(/^\s*\d+\s+/, '').trim();
}

function patrolEmailHtml({ patrol, action = 'created' }) {
  const url = patrolViewUrl(patrol.id);
  const titleText = niceTitleByAction(action);

  const pNo   = patrol.patrol_no || patrol.public_id || patrol.id;
  const sev   = patrol.severity || 'Medium';
  const divRaw= patrol.Division?.name || patrol.division?.name || patrol.division_name || '';
  const div   = stripDivisionPrefix(divRaw);
  const loc   = patrol.location || patrol.location_name || '-';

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
        <div class="row"><div class="label">Patrol No.</div><div class="value">${esc(pNo)}</div></div>
        <div class="row"><div class="label">Title</div><div class="value">${esc(patrol.title || '-')}</div></div>
        <div class="row"><div class="label">To Division</div><div class="value">${esc(div || '-')}</div></div>
        <div class="row"><div class="label">Severity</div><div class="value">${esc(sev)}</div></div>
        <div class="row"><div class="label">Location</div><div class="value">${esc(loc)}</div></div>
      </div>
      <div class="cta"><a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Open Patrol</a></div>
      <div class="foot">
        If the button doesn’t work, open:<br>
        <a href="${esc(url)}" style="color:#5856d6">${esc(url)}</a>
      </div>
    </div>
  </div>
</body>
</html>`;
}

module.exports = { patrolViewUrl, patrolEmailHtml, niceTitleByAction };
