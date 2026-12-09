import type { Transporter } from "nodemailer";

/**
 * Outgoing email through Zoho Mail SMTP, signed in as one mailbox (ZOHO_SMTP_USER, with a Zoho Mail
 * App Password: Zoho Mail > Settings > Security > App Passwords). Same setup as the HR Portal.
 * nodemailer is loaded only when the first email is sent, to keep other routes light.
 */
export function mailConfigured() {
  return !!process.env.ZOHO_SMTP_USER && !!process.env.ZOHO_SMTP_PASSWORD;
}

export const mailFrom = () => process.env.ZOHO_SMTP_USER ?? "";

let transporter: Transporter | null = null;

async function getTransporter() {
  if (!mailConfigured()) {
    throw new Error("Email is not set up: ZOHO_SMTP_USER and ZOHO_SMTP_PASSWORD are missing (see .env.example).");
  }
  if (!transporter) {
    const nodemailer = (await import("nodemailer")).default;
    transporter = nodemailer.createTransport({
      host: process.env.ZOHO_SMTP_HOST || "smtp.zoho.com",
      port: Number(process.env.ZOHO_SMTP_PORT) || 465,
      secure: true, // 465 = implicit TLS
      auth: { user: process.env.ZOHO_SMTP_USER, pass: process.env.ZOHO_SMTP_PASSWORD },
      // fail before the serverless function is stopped
      connectionTimeout: 8_000, greetingTimeout: 6_000, socketTimeout: 12_000,
    });
  }
  return transporter;
}

export type Mail = { to: string[]; cc?: string[]; subject: string; html: string; text?: string };

/** Sends one email; one retry on a fresh connection. Returns the SMTP message id. */
export async function sendMail(mail: Mail): Promise<string> {
  const name = process.env.MAIL_FROM_NAME || "B2B Sales Tracker";
  const msg = {
    from: { name, address: mailFrom() },
    to: mail.to, cc: mail.cc?.length ? mail.cc : undefined,
    subject: mail.subject, html: mail.html, text: mail.text,
  };
  try {
    return (await (await getTransporter()).sendMail(msg)).messageId;
  } catch {
    transporter = null;
    return (await (await getTransporter()).sendMail(msg)).messageId;
  }
}
