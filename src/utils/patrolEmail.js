
const { makeViewToken } = require('./viewLink');
const { APP_BASE_URL } = process.env;
if (!APP_BASE_URL) throw new Error('APP_BASE_URL harus di-set di .env');
const BASE = APP_BASE_URL.replace(/\/+$/, '');

const SEV_LABELS = { Low:'Observation', Medium:'Minor', High:'Major', Critical:'Critical' };
const sevLabel = (code) => SEV_LABELS[code] || code || '-';

function patrolViewUrl(id) {
  const base = `${BASE}/apps/patrol/${encodeURIComponent(id)}/view`;
  const vt = makeViewToken ? makeViewToken(id) : null;
  return vt ? `${base}?vt=${encodeURIComponent(vt)}` : base;
}

function esc(v) {
  if (v == null) return '-';
  return String(v)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function stripDivisionPrefix(name) {
  return String(name || '').replace(/^\s*0*\d{1,4}\s*[-–—:.)\]]?\s*/u, '').trim();
}
function niceTitleByAction(action = 'created') {
  const a = String(action || '').toUpperCase();
  return a === 'CREATED' ? 'New Patrol Report' : 'Patrol Update';
}

function patrolEmailHtml({ patrol, action = 'created' }) {
  const url = patrolViewUrl(patrol.id);
  const titleText = niceTitleByAction(action);

  const no     = patrol.patrol_no || patrol.public_id || patrol.id;
  const sev    = sevLabel(patrol.severity);
  const divRaw = patrol?.Division?.name || patrol?.Division?.division_name || '';
  const div    = stripDivisionPrefix(divRaw);
  const loc    = patrol.location || '-';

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
        <div class="row"><div class="label">Patrol No.</div><div class="value">${esc(no)}</div></div>
        <div class="row"><div class="label">Title</div><div class="value">${esc(patrol.title || '-')}</div></div>
        <div class="row"><div class="label">Division</div><div class="value">${esc(div || '-')}</div></div>
        <div class="row"><div class="label">Severity</div><div class="value">${esc(sev)}</div></div>
        <div class="row"><div class="label">Location</div><div class="value">${esc(loc)}</div></div>
      </div>
      <div class="cta"><a class="btn" href="${esc(url)}" target="_blank" rel="noopener">View Patrol</a></div>
      <div class="foot">
        If the button doesn’t work, open:<br>
        <a href="${esc(url)}" style="color:#5856d6">${esc(url)}</a>
      </div>
    </div>
  </div>
</body>
</html>`;
}

module.exports = { patrolViewUrl, patrolEmailHtml };
