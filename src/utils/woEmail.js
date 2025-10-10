/* === STRICT ENV, NO FALLBACK === */
const { APP_BASE_URL } = process.env;
if (!APP_BASE_URL) throw new Error('APP_BASE_URL harus di-set di .env');
const BASE = APP_BASE_URL.replace(/\/+$/, '');

function stripDivisionPrefix(name) {
  return String(name || '').replace(/^\s*\d+\s+/, '').trim();
}
function esc(v) {
  if (v == null) return '-';
  return String(v)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function subjectCreated(wo) {
  const no = wo.wo_no || wo.public_id || wo.id;
  const title = wo.title || '';
  return `[WO ${no}] ${title} (Work Order Task)`;
}

function woViewUrl(id) {
  return `${BASE}/apps/workorder/${encodeURIComponent(id)}/view`;
}

function htmlCreated(wo) {
  const no   = wo.wo_no || wo.public_id || wo.id;
  const title= wo.title || '';
  const div  = stripDivisionPrefix(wo?.Division?.name || wo?.division?.name || '');
  const pri  = wo?.priority?.name || wo?.priority?.code || 'Medium';
  const loc  = wo?.location || '-';
  const url  = woViewUrl(wo.id);

  return `
  <div style="font-family:Inter,Arial,sans-serif; line-height:1.5; color:#0f172a">
    <h2 style="margin:0 0 12px">Work Order Submitted</h2>
    <table role="presentation" cellpadding="8" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:10px;">
      <tr><td style="font-weight:700;white-space:nowrap;">WO No.</td><td style="min-width:260px;">${esc(no)}</td></tr>
      <tr><td style="font-weight:700;white-space:nowrap;">Title</td><td>${esc(title)}</td></tr>
      <tr><td style="font-weight:700;white-space:nowrap;">From Division</td><td>${esc(div || '-')}</td></tr>
      <tr><td style="font-weight:700;white-space:nowrap;">Priority</td><td>${esc(pri || '-')}</td></tr>
      <tr><td style="font-weight:700;white-space:nowrap;">Location</td><td>${esc(loc)}</td></tr>
    </table>
    <div style="margin-top:16px">
      <a href="${esc(url)}" style="display:inline-block;background:#4F46E5;color:#fff;text-decoration:none;padding:10px 16px;border-radius:10px;font-weight:600">Open Work Order</a>
    </div>
    <p style="color:#64748b;margin-top:14px;font-size:13px">If the button doesn’t work, open: <br/><a href="${esc(url)}" style="color:#4F46E5">${esc(url)}</a></p>
  </div>`;
}

function textCreated(wo) {
  const no   = wo.wo_no || wo.public_id || wo.id;
  const title= wo.title || '';
  const div  = stripDivisionPrefix(wo?.Division?.name || wo?.division?.name || '');
  const pri  = wo?.priority?.name || wo?.priority?.code || 'Medium';
  const loc  = wo?.location || '-';
  const url  = woViewUrl(wo.id);

  return `Work Order Submitted
No Wo : ${no}
Case  : ${title}

Division: ${div || '-'}
Priority: ${pri || '-'}

Lokasi: ${loc}

Link: ${url}
`;
}

module.exports = { subjectCreated, htmlCreated, textCreated, woViewUrl };
