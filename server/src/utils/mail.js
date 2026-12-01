import nodemailer from 'nodemailer';
import env from '../config.js';

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;
export const mailReady = Boolean(transport);

// Without SMTP_URL the email is printed in the server terminal, which is handy while developing.
export async function sendMail({ to, subject, text }) {
  if (!transport) {
    console.log(`\n[email not configured] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return false;
  }
  try { await transport.sendMail({ from: env.MAIL_FROM, to, subject, text }); return true; }
  catch (e) { console.error('Email failed:', e.message); return false; }
}
