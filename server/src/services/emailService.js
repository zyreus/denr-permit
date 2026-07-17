import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import prisma from '../config/database.js';
import { formatDate } from '../utils/helpers.js';

let transporter = null;

const getTransporter = () => {
  if (!transporter && env.MAIL_HOST && env.MAIL_USER && env.MAIL_PASS) {
    transporter = nodemailer.createTransport({
      host: env.MAIL_HOST,
      port: env.MAIL_PORT,
      secure: env.MAIL_PORT === 465,
      requireTLS: env.MAIL_PORT === 587,
      auth: {
        user: env.MAIL_USER,
        pass: String(env.MAIL_PASS).replace(/\s+/g, ''),
      },
    });
  }
  return transporter;
};

export const REMINDER_SUBJECT = 'DENR Permit Expiration Reminder';

const OFFICE_LETTERHEAD = {
  cenro: 'Community Environment and Natural Resources Office (CENRO) – New Corella',
  province: 'Province of Davao del Norte',
  department: 'Department of Environment and Natural Resources',
  republic: 'Republic of the Philippines',
};

export const buildReminderEmailBody = (permit) => {
  const holder = permit.permHoldr || 'Permit Holder';
  const permNo = permit.permNo || 'N/A';
  const issued = permit.dateIssd ? formatDate(permit.dateIssd) : 'N/A';
  const expiry = permit.dateExpy ? formatDate(permit.dateExpy) : 'N/A';
  const cenroLine = permit.cenro
    ? `CENRO – ${permit.cenro}`
    : OFFICE_LETTERHEAD.cenro;

  const text = `${OFFICE_LETTERHEAD.cenro}
${OFFICE_LETTERHEAD.province}
${OFFICE_LETTERHEAD.department}
${OFFICE_LETTERHEAD.republic}

────────────────────────────────────────

Dear ${holder},

This is to inform you that your DENR Land Permit is nearing its expiration.

Permit Number:
${permNo}

Issued Date:
${issued}

Expiration Date:
${expiry}

Please visit the ${cenroLine}, ${OFFICE_LETTERHEAD.province}, before the expiration date to renew your permit.

If your permit has already expired, kindly process your renewal immediately.

Thank you.

${OFFICE_LETTERHEAD.cenro}
${OFFICE_LETTERHEAD.province}
${OFFICE_LETTERHEAD.department}
${OFFICE_LETTERHEAD.republic}`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: 'Segoe UI', Arial, Helvetica, sans-serif; margin: 0; padding: 0; background: #f0f2f0; color: #222; line-height: 1.7; }
    .container { max-width: 620px; margin: 24px auto; background: #fff; border-radius: 4px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
    .header { background: linear-gradient(135deg, #1B5E20, #2E7D32); color: #fff; padding: 28px 24px; text-align: center; }
    .header .republic { margin: 0 0 6px; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.95; }
    .header h1 { margin: 0; font-size: 18px; font-weight: 700; line-height: 1.35; }
    .header .province { margin: 10px 0 0; font-size: 13px; opacity: 0.95; }
    .header .cenro { margin: 6px 0 0; font-size: 14px; font-weight: 600; }
    .content { padding: 28px 32px 32px; }
    .field { margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px solid #eef2ee; }
    .label { font-weight: 700; color: #1B5E20; font-size: 13px; margin-bottom: 2px; }
    .value { color: #333; font-size: 15px; }
    .footer { background: #1B5E20; color: #fff; padding: 20px 24px; text-align: center; font-size: 12px; line-height: 1.5; }
    .footer p { margin: 4px 0; }
    .footer .office { font-weight: 600; opacity: 0.95; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <p class="republic">${OFFICE_LETTERHEAD.republic}</p>
      <h1>${OFFICE_LETTERHEAD.department}</h1>
      <p class="province">${OFFICE_LETTERHEAD.province}</p>
      <p class="cenro">${OFFICE_LETTERHEAD.cenro}</p>
    </div>
    <div class="content">
      <p>Dear <strong>${holder}</strong>,</p>
      <p>This is to inform you that your DENR Land Permit is nearing its expiration.</p>
      <div class="field"><div class="label">Permit Number</div><div class="value">${permNo}</div></div>
      <div class="field"><div class="label">Issued Date</div><div class="value">${issued}</div></div>
      <div class="field"><div class="label">Expiration Date</div><div class="value">${expiry}</div></div>
      <p>Please visit the <strong>${cenroLine}</strong>, <strong>${OFFICE_LETTERHEAD.province}</strong>, before the expiration date to renew your permit.</p>
      <p>If your permit has already expired, kindly process your renewal immediately.</p>
      <p style="margin-top:28px;">Thank you.</p>
      <p style="margin-top:20px;line-height:1.5;">
        <strong>${OFFICE_LETTERHEAD.cenro}</strong><br>
        ${OFFICE_LETTERHEAD.province}<br>
        <strong>${OFFICE_LETTERHEAD.department}</strong><br>
        ${OFFICE_LETTERHEAD.republic}
      </p>
    </div>
    <div class="footer">
      <p class="office">${OFFICE_LETTERHEAD.cenro}</p>
      <p>${OFFICE_LETTERHEAD.province}</p>
      <p>&copy; ${new Date().getFullYear()} DENR Permit Collection and Expiration Monitoring System</p>
      <p>This is an automated message. Please do not reply.</p>
    </div>
  </div>
</body>
</html>`;

  return { text, html };
};

const getEmailTemplate = (title, body, permit) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 0; background: #f0f2f0; }
    .container { max-width: 620px; margin: 24px auto; background: #fff; overflow: hidden; }
    .header { background: linear-gradient(135deg, #1B5E20, #2E7D32); color: #fff; padding: 28px 24px; text-align: center; }
    .header .republic { margin: 0 0 6px; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.95; }
    .header h1 { margin: 0; font-size: 18px; }
    .header .cenro { margin: 8px 0 0; font-size: 13px; font-weight: 600; }
    .content { padding: 30px; color: #333; line-height: 1.6; }
    .permit-box { background: #f8f9fa; border-left: 4px solid #2E7D32; padding: 15px; margin: 20px 0; border-radius: 4px; }
    .footer { background: #1B5E20; color: #fff; padding: 20px; text-align: center; font-size: 12px; }
    .warning { color: #d32f2f; font-weight: bold; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <p class="republic">${OFFICE_LETTERHEAD.republic}</p>
      <h1>${OFFICE_LETTERHEAD.department}</h1>
      <p style="margin:8px 0 0;font-size:13px;">${OFFICE_LETTERHEAD.province}</p>
      <p class="cenro">${OFFICE_LETTERHEAD.cenro}</p>
    </div>
    <div class="content">
      <h2>${title}</h2>
      ${body}
      ${permit ? `
      <div class="permit-box">
        <p><strong>Permit No:</strong> ${permit.permNo}</p>
        <p><strong>Permit Holder:</strong> ${permit.permHoldr || 'N/A'}</p>
        <p><strong>Expiration Date:</strong> ${permit.dateExpy ? new Date(permit.dateExpy).toLocaleDateString() : 'N/A'}</p>
      </div>` : ''}
    </div>
    <div class="footer">
      <p>${OFFICE_LETTERHEAD.cenro}</p>
      <p>${OFFICE_LETTERHEAD.province}</p>
      <p>&copy; ${new Date().getFullYear()} DENR Permit Collection and Expiration Monitoring System</p>
    </div>
  </div>
</body>
</html>`;

export const sendEmail = async ({ to, subject, title, body, permit, html, text }) => {
  const transport = getTransporter();
  if (!transport) {
    console.warn('Email not configured. Skipping:', subject);
    return { success: false, error: 'Email not configured. Check SMTP settings in .env' };
  }

  try {
    await transport.sendMail({
      from: env.MAIL_FROM,
      to,
      subject,
      text: text || undefined,
      html: html || getEmailTemplate(title, body, permit),
    });
    return { success: true };
  } catch (error) {
    console.error('Email send error:', error.message);
    return { success: false, error: error.message };
  }
};

export const sendPermitReminderEmail = async (permit) => {
  const email = permit.client?.email;
  if (!email) {
    return { success: false, error: 'No email address linked to this permit holder' };
  }

  const { text, html } = buildReminderEmailBody(permit);
  return sendEmail({
    to: email,
    subject: REMINDER_SUBJECT,
    html,
    text,
  });
};

export const logNotification = async ({
  permitId,
  email,
  permitHolder,
  subject,
  message,
  notificationType,
  status,
}) => {
  return prisma.notificationLog.create({
    data: {
      permitId,
      email,
      permitHolder,
      subject,
      message,
      notificationType,
      status,
    },
  });
};

export const getNotificationMessages = () => ({
  EXPIRY_30_DAYS: {
    subject: 'DENR Permit Expiration Reminder - 30 Days',
    title: 'Permit Expiration Reminder',
    body: '<p>This is a reminder that your DENR land permit will expire in <strong>30 days</strong>.</p>',
  },
  EXPIRY_15_DAYS: {
    subject: 'DENR Permit Expiration Reminder - 15 Days',
    title: 'Permit Expiration Reminder',
    body: '<p>Your DENR land permit will expire in <strong>15 days</strong>.</p>',
  },
  EXPIRY_7_DAYS: {
    subject: 'DENR Permit Expiration Reminder - 7 Days',
    title: 'Urgent: Permit Expiring Soon',
    body: '<p class="warning">Your DENR land permit will expire in <strong>7 days</strong>.</p>',
  },
  EXPIRY_3_DAYS: {
    subject: 'DENR Permit Expiration Reminder - 3 Days',
    title: 'Critical: Permit Expiring in 3 Days',
    body: '<p class="warning">Your DENR land permit will expire in <strong>3 days</strong>.</p>',
  },
  EXPIRY_1_DAY: {
    subject: 'DENR Permit Expiration Reminder - 1 Day',
    title: 'Final Reminder: Permit Expires Tomorrow',
    body: '<p class="warning">Your DENR land permit will expire <strong>tomorrow</strong>.</p>',
  },
  EXPIRY_DAY: {
    subject: 'DENR Permit Expires Today',
    title: 'Permit Expiration Notice',
    body: '<p class="warning">Your DENR land permit <strong>expires today</strong>.</p>',
  },
  POST_EXPIRY: {
    subject: 'DENR Permit Has Expired',
    title: 'Expired Permit Notice',
    body: '<p class="warning">Your DENR land permit has <strong>expired</strong>.</p>',
  },
  RENEWAL: {
    subject: 'DENR Permit Successfully Renewed',
    title: 'Permit Renewal Confirmation',
    body: '<p>Your DENR land permit has been <strong>successfully renewed</strong>.</p>',
  },
  MANUAL: {
    subject: REMINDER_SUBJECT,
    title: 'Permit Expiration Reminder',
    body: '<p>This is a reminder about your DENR land permit expiration.</p>',
  },
});
