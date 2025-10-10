
'use strict';

const crypto = require('crypto');
const { sendMail } = require('./mailerSmtp');
const { patrolViewUrl, patrolEmailHtml } = require('./patrolLink');
const { getRecipientsForDivisionId } = require('./patrolRecipients');
const { Patrol, Division, User, PatrolStatus } = require('../models');

const recentKeys = new Map();
const IDMP_TTL_MS = 60 * 1000;

const now = () => Date.now();
function makeKey(patrolId, action, updatedAt) {
  const base = `${patrolId}|${action}|${updatedAt ? new Date(updatedAt).getTime() : ''}`;
  return crypto.createHash('md5').update(base).digest('hex');
}
function seenOrMark(key) {
  const t = now();
  for (const [k, exp] of recentKeys.entries()) if (exp <= t) recentKeys.delete(k);
  if (recentKeys.has(key)) return true;
  recentKeys.set(key, t + IDMP_TTL_MS);
  return false;
}


function subjectForAction(pat, action) {
  const title = pat.title || '';
  const no = pat.patrol_no || pat.public_id || pat.id;
  const a = String(action || '').toUpperCase();
  const base = `[${no}] Temuan Patrol - ${title}`;
  if (a === 'CREATED')         return `${base} (New Patrol)`;
  if (a === 'STATUS:DONE')     return `${base} (Submitted)`;
  if (a === 'STATUS:REVISED')  return `${base} (Revised)`;
  if (a === 'STATUS:RESUBMIT') return `${base} (Resubmitted)`;
  if (a === 'STATUS:CLOSED')   return `${base} (Closed)`;
  return base;
}



function recipientsFromDivisionId(pat) {
  const divId = pat.division_id || pat.Division?.id || pat.target_division_id || null;
  return getRecipientsForDivisionId(divId);
}

async function notifyPatrol(pat, action = 'created') {
  if (!pat) return { sent: false, reason: 'no-payload' };

  const key = makeKey(pat.id, action, pat.updated_at || pat.updatedAt);
  if (seenOrMark(key)) return { sent: false, reason: 'dedup' };

  const toList = recipientsFromDivisionId(pat);
  if (!toList.length) {
    console.warn('[notifyPatrol] No recipients for division_id=', pat.division_id, 'Division=', pat.Division?.name);
    return { sent: false, reason: 'no-recipients' };
  }

  const subject = subjectForAction(pat, action);
  const html = patrolEmailHtml({ patrol: pat, action });
  const text = `Patrol ${pat.patrol_no || pat.public_id || pat.id}
${pat.title || ''}
Open: ${patrolViewUrl(pat.id)}`;

  console.log(`[notifyPatrol] Sending to: ${toList.join(', ')} | subject="${subject}"`);
  const resp = await sendMail({ to: toList.join(','), subject, html, text }).catch((e) => {
    console.error('[notifyPatrol] sendMail error:', e?.message || e);
    throw e;
  });
  console.log('[notifyPatrol] Nodemailer response id=', resp?.messageId);
  return { sent: true, to: toList, messageId: resp?.messageId || null };
}

async function notifyPatrolById(id, action = 'created') {
  const pat = await Patrol.findByPk(id, {
    include: [
      { model: Division },
      { model: PatrolStatus, as: 'pstatus', attributes: ['id','code','name'] },
      { model: User, as: 'reporter', attributes: ['id', 'full_name', 'email'] },
    ],
  });
  if (!pat) return { sent: false, reason: 'not-found' };
  const obj = pat.toJSON ? pat.toJSON() : pat;
  return notifyPatrol(obj, action);
}

module.exports = { notifyPatrol, notifyPatrolById };
