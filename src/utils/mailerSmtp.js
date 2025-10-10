'use strict';

const nodemailer = require('nodemailer');

const {
  SMTP_HOST = 'smtp.gmail.com',
  SMTP_PORT = '587',
  SMTP_SECURE = 'false',        
  SMTP_USER,
  SMTP_PASS,
  MAIL_FROM,                    
  SMTP_DEBUG = '0',             
} = process.env;





const isSecure = String(SMTP_SECURE).toLowerCase() === 'true';
const enableDebug = String(SMTP_DEBUG) === '1';

const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: Number(SMTP_PORT),
  secure: isSecure,
  auth: SMTP_USER && SMTP_PASS ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  logger: enableDebug,    
  debug: enableDebug,
  
  tls: { ciphers: 'TLSv1.2' },
});


async function verifySmtp() {
  try {
    const r = await transporter.verify();
    console.log('[SMTP] verify OK:', r);
    return { ok: true, result: r };
  } catch (e) {
    console.error('[SMTP] verify FAIL:', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}


async function sendMail({ to, subject, html, text, cc, bcc, headers }) {
  const fromHeader = MAIL_FROM || SMTP_USER; 
  const message = {
    from: fromHeader,
    to,
    cc,
    bcc,
    subject,
    html,
    text,
    headers,
  };

  if (enableDebug) {
    console.log('[SMTP] sendMail ->', {
      host: SMTP_HOST,
      port: Number(SMTP_PORT),
      secure: isSecure,
      from: fromHeader,
      to, cc, bcc, subject,
    });
  }

  const info = await transporter.sendMail(message);
  
  console.log('[SMTP] messageId:', info?.messageId);
  console.log('[SMTP] accepted:', info?.accepted);
  console.log('[SMTP] rejected:', info?.rejected);
  if (info?.response) console.log('[SMTP] response:', info.response);

  return info;
}

module.exports = { transporter, sendMail, verifySmtp };
