import nodemailer from 'nodemailer';

let cachedTransporter = null;

const isSmtpConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

const getTransporter = () => {
  if (cachedTransporter) return cachedTransporter;
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  cachedTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return cachedTransporter;
};

/**
 * Sends a verification email containing both a 6-digit code and a clickable link.
 * Falls back to logging the message in the server console when SMTP is not configured.
 * Returns { delivery: 'smtp' | 'console' }.
 */
export async function sendVerificationEmail({ to, name, code, token }) {
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const verifyUrl = `${clientUrl}/?verifyToken=${encodeURIComponent(token)}`;
  const from = process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@rhythm.local';

  const subject = 'Confirm your email — Rhythm Study Tracker';
  const text = [
    `Hi ${name || 'there'},`,
    '',
    'Confirm your email address to activate your Rhythm account.',
    '',
    `Your verification code: ${code}`,
    '',
    `Or click this link: ${verifyUrl}`,
    '',
    'This code and link expire in 15 minutes.',
    'If you did not create this account, you can safely ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; color: #1f2421; max-width: 480px; margin: 0 auto; padding: 24px;">
      <h2 style="margin: 0 0 8px;">Confirm your email</h2>
      <p style="margin: 0 0 18px; color: #4c5650;">Hi ${String(name || 'there').replace(/[<>&"']/g, '')}, enter this 6-digit code to activate your Rhythm account:</p>
      <div style="font-size: 28px; font-weight: 700; letter-spacing: 6px; padding: 14px 20px; background: #eef4f0; border-radius: 10px; text-align: center; color: #2f6f55; margin-bottom: 18px;">
        ${code}
      </div>
      <p style="margin: 0 0 16px;">
        <a href="${verifyUrl}" style="display: inline-block; padding: 10px 18px; background: #2f6f55; color: #fff; text-decoration: none; border-radius: 8px; font-weight: 600;">
          Verify my email
        </a>
      </p>
      <p style="margin: 0; font-size: 12px; color: #6c7570;">
        This code and link expire in 15 minutes. If you didn’t create this account, you can ignore this email.
      </p>
    </div>
  `;

  if (!isSmtpConfigured()) {
    console.log('\n========================================');
    console.log('[Email verification — SMTP not configured]');
    console.log(`To:    ${to}`);
    console.log(`Code:  ${code}`);
    console.log(`Link:  ${verifyUrl}`);
    console.log('========================================\n');
    return { delivery: 'console' };
  }

  await getTransporter().sendMail({ from, to, subject, text, html });
  return { delivery: 'smtp' };
}
