import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import prisma from '../config/database.js';
import { formatDate } from '../utils/helpers.js';

let transporter = null;

const getTransporter = () => {
  if (!transporter && env.MAIL_HOST && env.MAIL_USER) {
    transporter = nodemailer.createTransport({
      host: env.MAIL_HOST,
      port: env.MAIL_PORT,
      secure: env.MAIL_PORT === 465,
      auth: {
        user: env.MAIL_USER,
        pass: env.MAIL_PASS,
      },
    });
  }
  return transporter;
};

export const REMINDER_SUBJECT = 'DENR Permit Expiration Reminder';

export const buildReminderEmailBody = (permit) => {
  const holder = permit.permHoldr || 'Permit Holder';
  const permNo = permit.permNo || 'N/A';
  const issued = permit.dateIssd ? formatDate(permit.dateIssd) : 'N/A';
  const expiry = permit.dateExpy ? formatDate(permit.dateExpy) : 'N/A';

  const text = `Dear ${holder},

This is to inform you that your DENR Land Permit is nearing its expiration.

Permit Number:
${permNo}

Issued Date:
${issued}

Expiration Date:
${expiry}

Please visit your nearest DENR Office before the expiration date to renew your permit.

If your permit has already expired, kindly process your renewal immediately.

Thank you.

Department of Environment and Natural Resources`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 0; background: #f5f5f5; color: #333; line-height: 1.7; }
    .container { max-width: 600px; margin: 0 auto; background: #fff; }
    .header { background: linear-gradient(135deg, #1B5E20, #2E7D32); color: #fff; padding: 28px; text-align: center; }
    .content { padding: 32px; }
    .field { margin-bottom: 16px; }
    .label { font-weight: 600; color: #1B5E20; }
    .footer { background: #1B5E20; color: #fff; padding: 20px; text-align: center; font-size: 13px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 style="margin:0;font-size:20px;">Department of Environment and Natural Resources</h1>
      <p style="margin:8px 0 0;opacity:0.9;">Republic of the Philippines</p>
    </div>
    <div class="content">
      <p>Dear <strong>${holder}</strong>,</p>
      <p>This is to inform you that your DENR Land Permit is nearing its expiration.</p>
      <div class="field"><div class="label">Permit Number:</div><div>${permNo}</div></div>
      <div class="field"><div class="label">Issued Date:</div><div>${issued}</div></div>
      <div class="field"><div class="label">Expiration Date:</div><div>${expiry}</div></div>
      <p>Please visit your nearest DENR Office before the expiration date to renew your permit.</p>
      <p>If your permit has already expired, kindly process your renewal immediately.</p>
      <p>Thank you.</p>
      <p><strong>Department of Environment and Natural Resources</strong></p>
    </div>
    <div class="footer">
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
    body { font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 0; background: #f5f5f5; }
    .container { max-width: 600px; margin: 0 auto; background: #fff; }
    .header { background: linear-gradient(135deg, #1B5E20, #2E7D32); color: #fff; padding: 30px; text-align: center; }
    .content { padding: 30px; color: #333; line-height: 1.6; }
    .permit-box { background: #f8f9fa; border-left: 4px solid #2E7D32; padding: 15px; margin: 20px 0; border-radius: 4px; }
    .footer { background: #1B5E20; color: #fff; padding: 20px; text-align: center; font-size: 12px; }
    .warning { color: #d32f2f; font-weight: bold; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Department of Environment and Natural Resources</h1>
      <p>Republic of the Philippines</p>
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
