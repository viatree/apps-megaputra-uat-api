const crypto = require('crypto');
const { sendMail } = require('./mailerSmtp');
const { woViewUrl, woEmailHtml } = require('./woLink');
const { getRecipientsForDivision } = require('./woRecipients');


const recentKeys = new Map();           
const lastActionByWO = new Map();       
const IDMP_TTL_MS = 60 * 1000;          
const FAMILY_TTL_MS = 2 * 60 * 1000;    

const now = () => Date.now();
function makeKey(woId, action, updatedAt) {
  const base = `${woId}|${String(action).toUpperCase()}|${updatedAt ? new Date(updatedAt).getTime() : ''}`;
  return crypto.createHash('md5').update(base).digest('hex');
}
function gc() {
  const t = now();
  for (const [k, exp] of recentKeys.entries()) if (exp <= t) recentKeys.delete(k);
  for (const [woId, v] of lastActionByWO.entries()) if ((v?.ts || 0) + FAMILY_TTL_MS <= t) lastActionByWO.delete(woId);
}

function parseInfoText(info_text) {
  if (!info_text) return {};
  if (typeof info_text === 'object') return info_text;
  try { return JSON.parse(String(info_text)); } catch { return {}; }
}

function normalizeAction(action) {
  const a = String(action || '').trim().toUpperCase();
  
  if (a === 'CREATED') return 'SUBMITTED';
  if (a === 'SUBMIT')  return 'SUBMITTED';
  return a;
}


function sameFamily(prev, curr) {
  const p = normalizeAction(prev);
  const c = normalizeAction(curr);
  
  const famA = new Set(['SUBMITTED', 'STATUS:RESUBMIT']);
  if (famA.has(p) && famA.has(c)) return true;
  return false;
}

function subjectForAction(wo, action) {
  const a = normalizeAction(action);
  const title = wo.title || '';
  const no = wo.wo_no || wo.public_id || wo.id;

  if (a === 'SUBMITTED')       return `[WO ${no}] ${title} (New Work Order)`;
  if (a === 'UPDATED')         return `[WO ${no}] ${title} (Work Order Update)`;
  if (a === 'STATUS:DONE')     return `[WO ${no}] ${title} (Submitted)`;
  if (a === 'STATUS:REVISED')  return `[WO ${no}] ${title} (Revised)`;
  if (a === 'STATUS:RESUBMIT') return `[WO ${no}] ${title} (Resubmitted)`;
  if (a === 'STATUS:CLOSED')   return `[WO ${no}] ${title} (Closed)`;

  const sc = String(wo?.status?.code || wo?.status?.name || '').toUpperCase();
  return `[WO ${no}] ${title} (${sc || a})`;
}

function buildRecipientsFromMap(wo) {
  const info = parseInfoText(wo.info_text);
  const divisionId =
    wo.division_id ||
    wo.Division?.id ||
    wo.assignee?.division_id ||
    (info && info.assigned_division_id) ||
    null;

  const mapped = getRecipientsForDivision(divisionId) || [];
  const set = new Set();
  for (const e of mapped) {
    if (!e) continue;
    const s = String(e).trim();
    if (!s) continue;
    set.add(s.toLowerCase());
  }
  return Array.from(set);
}


async function notifyWorkOrder(wo, action = 'submitted') {
  if (!wo) return;

  gc();

  const act = normalizeAction(action);

  
  const key = makeKey(wo.id, act, wo.updated_at || wo.updatedAt);
  if (recentKeys.has(key)) return;
  recentKeys.set(key, now() + IDMP_TTL_MS);

  
  const last = lastActionByWO.get(wo.id);
  if (last && sameFamily(last.action, act) && (now() - last.ts) < FAMILY_TTL_MS) {
    
    return;
  }
  lastActionByWO.set(wo.id, { action: act, ts: now() });

  const toList = buildRecipientsFromMap(wo);
  if (!toList.length) return;

  const subject = subjectForAction(wo, act);
  const html = woEmailHtml({ wo, action: act });
  const text = `WO ${wo.wo_no || wo.public_id || wo.id}
${wo.title || ''}
Open: ${woViewUrl(wo.id)}`;

  await sendMail({ to: toList.join(','), subject, html, text });
}

module.exports = { notifyWorkOrder };
