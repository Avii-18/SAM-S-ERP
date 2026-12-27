import nodemailer from 'nodemailer';
import { ENV } from '../config/env.ts';

function hasValidSmtpConfig(): boolean {
  const host = ENV.SMTP_HOST || (process.env.SMTP_HOST || '').trim();
  const user = ENV.SMTP_USER || (process.env.SMTP_USER || '').trim();
  const pass = ENV.SMTP_PASS || process.env.SMTP_PASS || '';
  return Boolean(host && user && pass);
}

function hasValidResendConfig(): boolean {
  const key = ENV.RESEND_API_KEY || (process.env.RESEND_API_KEY || '').trim();
  return Boolean(key && !key.startsWith('MY_'));
}

export function isEmailDeliveryConfigured(): boolean {
  return hasValidResendConfig() || hasValidSmtpConfig();
}

export interface SendResetOtpParams {
  toEmail: string;
  fullName: string;
  code: string;
  expiresMinutes: number;
  portalLabel?: string;
}

export async function sendPasswordResetOtpEmail(
  params: SendResetOtpParams
): Promise<{ sent: boolean; provider: 'resend' | 'smtp' | 'none'; error?: string }> {
  const portalLabel = params.portalLabel || "SAM'S Construction ERP";
  const subject = `${portalLabel} — Password Reset Verification Code`;
  const textBody = [
    `Hello ${params.fullName || 'Team Member'},`,
    '',
    `A password reset was requested for your ${portalLabel} account (${params.toEmail}).`,
    `Your 6-digit verification code is: ${params.code}`,
    '',
    `This code expires in ${params.expiresMinutes} minutes.`,
    'If you did not request this reset, you can safely ignore this message.',
  ].join('\n');

  const safeName = (params.fullName || 'Team Member')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #F8F5EF; border: 1px solid #E8DFD2; border-radius: 12px; color: #26352F;">
      <div style="font-size: 12px; font-weight: 700; color: #062B23; letter-spacing: 0.04em; text-transform: uppercase;">${portalLabel}</div>
      <h2 style="margin: 8px 0 12px; font-size: 20px; color: #062B23;">Password Reset Verification</h2>
      <p style="font-size: 14px; line-height: 1.5; margin: 0 0 16px;">Hello ${safeName},</p>
      <p style="font-size: 14px; line-height: 1.5; margin: 0 0 16px;">Use the verification code below to reset the password for your account (<strong>${params.toEmail}</strong>):</p>
      <div style="background: #062B23; color: #E8C58C; font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 8px; text-align: center; padding: 16px 20px; border-radius: 10px; margin: 20px 0;">
        ${params.code}
      </div>
      <p style="font-size: 12px; color: #718078; line-height: 1.5; margin: 0;">This verification code expires in ${params.expiresMinutes} minutes. If you did not request a password change, please ignore this email or alert your administrator.</p>
    </div>
  `.trim();

  if (hasValidResendConfig()) {
    try {
      const apiKey = ENV.RESEND_API_KEY || (process.env.RESEND_API_KEY || '').trim();
      const fromAddr =
        ENV.SMTP_FROM || (process.env.SMTP_FROM || '').trim() || "SAM'S ERP <onboarding@resend.dev>";
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddr,
          to: [params.toEmail],
          subject,
          text: textBody,
          html: htmlBody,
        }),
      });
      if (res.ok) {
        return { sent: true, provider: 'resend' };
      }
      const errBody = await res.text().catch(() => '');
      return { sent: false, provider: 'resend', error: errBody || `Resend HTTP ${res.status}` };
    } catch (err: unknown) {
      return {
        sent: false,
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Resend delivery failed.',
      };
    }
  }

  if (hasValidSmtpConfig()) {
    try {
      const host = ENV.SMTP_HOST || (process.env.SMTP_HOST || '').trim();
      const port = Number(process.env.SMTP_PORT || ENV.SMTP_PORT || 587);
      const user = ENV.SMTP_USER || (process.env.SMTP_USER || '').trim();
      const pass = ENV.SMTP_PASS || process.env.SMTP_PASS || '';
      const fromAddr = ENV.SMTP_FROM || (process.env.SMTP_FROM || '').trim() || user;

      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });

      await transporter.sendMail({
        from: fromAddr,
        to: params.toEmail,
        subject,
        text: textBody,
        html: htmlBody,
      });
      return { sent: true, provider: 'smtp' };
    } catch (err: unknown) {
      return {
        sent: false,
        provider: 'smtp',
        error: err instanceof Error ? err.message : 'SMTP delivery failed.',
      };
    }
  }

  return { sent: false, provider: 'none' };
}
