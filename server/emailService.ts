import nodemailer from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';

export const PIKKO_CONTACT_EMAIL = 'coloring.pikko@gmail.com';
export const PIKKO_SENDER_NAME = 'PIKKO';
export const GMAIL_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GMAIL_SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';

export type PikkoEmailTemplateType =
  | 'registration-welcome-verify'
  | 'email-verification'
  | 'password-reset'
  | 'pin-recovery'
  | 'security-password-changed'
  | 'security-pin-changed'
  | 'parent-notification';

export type EmailProviderType = 'gmail-api' | 'smtp' | 'none';

export interface EmailConfigStatus {
  configured: boolean;
  provider: EmailProviderType;
  host: string | null;
  port: number;
  secure: boolean;
  user: string | null;
  fromAddress: string;
  fromName: string;
  replyTo: string;
  missingEnvVars: string[];
}

export interface EmailDeliveryResult {
  attempted: boolean;
  sent: boolean;
  provider: EmailProviderType;
  fromAddress: string;
  fromName: string;
  replyTo: string;
  messageId?: string;
  reason?: 'MISSING_SMTP_CONFIG' | 'SMTP_DELIVERY_FAILED' | 'GMAIL_API_FAILED';
  missingEnvVars?: string[];
  error?: string;
}

export interface EmailMessageContent {
  subject: string;
  html: string;
  text: string;
}

export interface MailTransportLike {
  sendMail(mailOptions: {
    from: { name: string; address: string };
    replyTo: string;
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<{ messageId?: string }>;
}

export type FetchLike = (
  input: string | URL,
  init?: RequestInit
) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
  json(): Promise<unknown>;
}>;

interface CachedGmailToken {
  accessToken: string;
  expiresAtMs: number;
  cacheKey: string;
}

let cachedGmailAccessToken: CachedGmailToken | null = null;

export function clearGmailTokenCacheForTests(): void {
  cachedGmailAccessToken = null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripCrLf(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function encodeMimeHeaderValue(value: string): string {
  const clean = stripCrLf(value);
  if (/^[\x20-\x7E]*$/.test(clean)) {
    return clean;
  }
  const b64 = Buffer.from(clean, 'utf8').toString('base64');
  return `=?UTF-8?B?${b64}?=`;
}

export function buildMimeRawBase64Url(params: {
  fromName: string;
  fromAddress: string;
  replyTo: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): string {
  const boundary = `pikko_mix_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const safeFromName = encodeMimeHeaderValue(params.fromName);
  const safeFromAddr = stripCrLf(params.fromAddress);
  const safeReplyTo = stripCrLf(params.replyTo);
  const safeTo = stripCrLf(params.to);
  const safeSubject = encodeMimeHeaderValue(params.subject);

  const lines = [
    `From: ${safeFromName} <${safeFromAddr}>`,
    `To: ${safeTo}`,
    `Reply-To: ${safeReplyTo}`,
    `Subject: ${safeSubject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(params.text, 'utf8').toString('base64'),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(params.html, 'utf8').toString('base64'),
    '',
    `--${boundary}--`,
    '',
  ];

  return Buffer.from(lines.join('\r\n'), 'utf8').toString('base64url');
}

export function getEmailConfigStatus(env: NodeJS.ProcessEnv = process.env): EmailConfigStatus {
  const fromAddress = (env.EMAIL_FROM_ADDRESS || PIKKO_CONTACT_EMAIL).trim() || PIKKO_CONTACT_EMAIL;
  const fromName = (env.EMAIL_FROM_NAME || PIKKO_SENDER_NAME).trim() || PIKKO_SENDER_NAME;
  const replyTo = (env.EMAIL_REPLY_TO || PIKKO_CONTACT_EMAIL).trim() || PIKKO_CONTACT_EMAIL;

  const explicitProvider = (env.EMAIL_PROVIDER || '').trim().toLowerCase();
  const gmailClientId = (env.GMAIL_CLIENT_ID || '').trim();
  const gmailClientSecret = (env.GMAIL_CLIENT_SECRET || '').trim();
  const gmailRefreshToken = (env.GMAIL_REFRESH_TOKEN || '').trim();
  const hasAnyGmailVar = Boolean(gmailClientId || gmailClientSecret || gmailRefreshToken);

  const rawPass = (env.SMTP_PASS || env.GMAIL_APP_PASSWORD || '').trim();
  const rawHost = (env.SMTP_HOST || '').trim();
  const resolvedHost = rawHost || (rawPass ? 'smtp.gmail.com' : '');
  const rawPort = Number(env.SMTP_PORT || 465);
  const port = Number.isFinite(rawPort) && rawPort > 0 ? Math.floor(rawPort) : 465;
  const secureEnv = (env.SMTP_SECURE || '').trim().toLowerCase();
  const secure = secureEnv ? secureEnv === 'true' || secureEnv === '1' : port === 465;
  const user = (env.SMTP_USER || (rawPass ? PIKKO_CONTACT_EMAIL : '')).trim();

  const shouldUseGmailApi =
    explicitProvider === 'gmail-api' ||
    (explicitProvider !== 'smtp' && (hasAnyGmailVar || (env.NODE_ENV === 'production' && !rawPass)));

  if (shouldUseGmailApi) {
    const missingGmail: string[] = [];
    if (!gmailClientId) missingGmail.push('GMAIL_CLIENT_ID');
    if (!gmailClientSecret) missingGmail.push('GMAIL_CLIENT_SECRET');
    if (!gmailRefreshToken) missingGmail.push('GMAIL_REFRESH_TOKEN');
    const configured = missingGmail.length === 0;

    return {
      configured,
      provider: configured ? 'gmail-api' : 'none',
      host: 'gmail.googleapis.com',
      port: 443,
      secure: true,
      user: fromAddress,
      fromAddress,
      fromName,
      replyTo,
      missingEnvVars: missingGmail,
    };
  }

  const missingSmtp: string[] = [];
  if (!resolvedHost) missingSmtp.push('SMTP_HOST');
  if (!user) missingSmtp.push('SMTP_USER');
  if (!rawPass) missingSmtp.push('SMTP_PASS / GMAIL_APP_PASSWORD');

  return {
    configured: missingSmtp.length === 0,
    provider: missingSmtp.length === 0 ? 'smtp' : 'none',
    host: resolvedHost || null,
    port,
    secure,
    user: user || null,
    fromAddress,
    fromName,
    replyTo,
    missingEnvVars: missingSmtp,
  };
}

async function fetchAccessTokenFromRefresh(
  creds: { clientId: string; clientSecret: string; refreshToken: string },
  fetchImpl: FetchLike
): Promise<string> {
  const cacheKey = `${creds.clientId.slice(0, 12)}:${creds.refreshToken.length}`;
  if (
    cachedGmailAccessToken &&
    cachedGmailAccessToken.cacheKey === cacheKey &&
    cachedGmailAccessToken.expiresAtMs > Date.now() + 60_000
  ) {
    return cachedGmailAccessToken.accessToken;
  }

  const body = new URLSearchParams({
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    refresh_token: creds.refreshToken,
    grant_type: 'refresh_token',
  }).toString();

  const resp = await fetchImpl(GMAIL_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    const isInvalidGrant = text.includes('invalid_grant');
    throw new Error(
      isInvalidGrant
        ? 'Gmail OAuth refresh token was revoked or expired (invalid_grant). Re-authorize coloring.pikko@gmail.com.'
        : `Gmail OAuth token refresh failed (HTTP ${resp.status}).`
    );
  }

  const data = (await resp.json()) as { access_token?: unknown; expires_in?: unknown };
  if (typeof data.access_token !== 'string' || !data.access_token.trim()) {
    throw new Error('Gmail OAuth response did not include an access token.');
  }

  const expiresInSec =
    typeof data.expires_in === 'number' && Number.isFinite(data.expires_in)
      ? Math.max(120, data.expires_in)
      : 3600;

  cachedGmailAccessToken = {
    accessToken: data.access_token,
    expiresAtMs: Date.now() + expiresInSec * 1000,
    cacheKey,
  };

  return data.access_token;
}

async function sendViaGmailApi(
  options: {
    to: string;
    subject: string;
    html: string;
    text: string;
  },
  config: EmailConfigStatus,
  fetchImpl: FetchLike,
  env: NodeJS.ProcessEnv = process.env
): Promise<EmailDeliveryResult> {
  const creds = {
    clientId: (env.GMAIL_CLIENT_ID || '').trim(),
    clientSecret: (env.GMAIL_CLIENT_SECRET || '').trim(),
    refreshToken: (env.GMAIL_REFRESH_TOKEN || '').trim(),
  };

  const raw = buildMimeRawBase64Url({
    fromName: config.fromName,
    fromAddress: config.fromAddress,
    replyTo: config.replyTo,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
  });

  const attemptSend = async (accessToken: string) => {
    return fetchImpl(GMAIL_SEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    });
  };

  let retriedTransient = false;
  let retriedAuth = false;

  while (true) {
    try {
      const accessToken = await fetchAccessTokenFromRefresh(creds, fetchImpl);
      const resp = await attemptSend(accessToken);

      if (resp.ok) {
        const parsed = (await resp.json().catch(() => ({}))) as { id?: unknown };
        return {
          attempted: true,
          sent: true,
          provider: 'gmail-api',
          fromAddress: config.fromAddress,
          fromName: config.fromName,
          replyTo: config.replyTo,
          messageId: typeof parsed.id === 'string' ? parsed.id : undefined,
        };
      }

      if (resp.status === 401 && !retriedAuth) {
        retriedAuth = true;
        cachedGmailAccessToken = null;
        continue;
      }

      if (resp.status >= 500 && resp.status < 600 && !retriedTransient) {
        retriedTransient = true;
        continue;
      }

      const errMsg =
        resp.status === 429
          ? 'Gmail API daily send rate limit reached (HTTP 429). Please retry later.'
          : `Gmail API send failed (HTTP ${resp.status}).`;

      return {
        attempted: true,
        sent: false,
        provider: 'gmail-api',
        fromAddress: config.fromAddress,
        fromName: config.fromName,
        replyTo: config.replyTo,
        reason: 'GMAIL_API_FAILED',
        error: errMsg,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gmail API HTTPS request failed.';
      const isInvalidGrant = msg.includes('invalid_grant');
      if (!retriedTransient && !isInvalidGrant) {
        retriedTransient = true;
        continue;
      }
      return {
        attempted: true,
        sent: false,
        provider: 'gmail-api',
        fromAddress: config.fromAddress,
        fromName: config.fromName,
        replyTo: config.replyTo,
        reason: 'GMAIL_API_FAILED',
        error: msg,
      };
    }
  }
}

function wrapPikkoHtmlTemplate(params: {
  title: string;
  preheader: string;
  parentName: string;
  bodyParagraphsHtml: string[];
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const safeTitle = escapeHtml(params.title);
  const safeParentName = escapeHtml(params.parentName || 'Parent');
  const safePreheader = escapeHtml(params.preheader);
  const safeCtaUrl = params.ctaUrl ? escapeHtml(params.ctaUrl) : '';
  const safeCtaLabel = params.ctaLabel ? escapeHtml(params.ctaLabel) : '';
  const safeFooter = params.footerNote ? escapeHtml(params.footerNote) : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#FFFDF7;font-family:Arial,Helvetica,sans-serif;color:#1E293B;">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${safePreheader}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FFFDF7;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:2px solid #FDE68A;border-radius:20px;overflow:hidden;">
          <tr>
            <td style="height:6px;background:linear-gradient(90deg,#FF5A5F,#FF9F1C,#FFD166,#2EC4B6,#3B82F6,#9B5DE5);"></td>
          </tr>
          <tr>
            <td style="padding:24px 28px 16px 28px;border-bottom:1px solid #F1F5F9;">
              <p style="margin:0;font-size:22px;font-weight:800;color:#6D28D9;letter-spacing:0.02em;">PIKKO</p>
              <p style="margin:4px 0 0 0;font-size:12px;color:#64748B;">Little hands. BIG imagination!</p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;">
              <h1 style="margin:0 0 12px 0;font-size:20px;color:#0F172A;">${safeTitle}</h1>
              <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">Hi ${safeParentName},</p>
              ${params.bodyParagraphsHtml.join('\n')}
              ${
                safeCtaUrl && safeCtaLabel
                  ? `<div style="margin:24px 0;">
                      <a href="${safeCtaUrl}" style="display:inline-block;padding:12px 24px;background-color:#7C3AED;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;border-radius:999px;">${safeCtaLabel}</a>
                    </div>
                    <p style="margin:0 0 14px 0;font-size:12px;line-height:1.5;color:#64748B;word-break:break-all;">Or copy and paste this link into your browser:<br />${safeCtaUrl}</p>`
                  : ''
              }
              ${
                safeFooter
                  ? `<p style="margin:18px 0 0 0;font-size:12px;line-height:1.5;color:#64748B;">${safeFooter}</p>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;font-size:12px;color:#475569;line-height:1.5;">
              Questions or need help? Contact us at
              <a href="mailto:${PIKKO_CONTACT_EMAIL}" style="color:#6D28D9;font-weight:700;">${PIKKO_CONTACT_EMAIL}</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildPikkoEmailContent(
  type: PikkoEmailTemplateType,
  params: {
    parentName: string;
    childName?: string;
    actionUrl?: string;
    expiresInText?: string;
    detailText?: string;
  }
): EmailMessageContent {
  const safeName = params.parentName || 'Parent';
  const safeChild = params.childName ? escapeHtml(params.childName) : 'your child';
  const expires = params.expiresInText || '15 minutes';

  switch (type) {
    case 'registration-welcome-verify':
      return {
        subject: 'Welcome to PIKKO — Confirm your family email address',
        html: wrapPikkoHtmlTemplate({
          title: 'Welcome to PIKKO!',
          preheader: 'Confirm your parent email address to secure your PIKKO family account.',
          parentName: safeName,
          bodyParagraphsHtml: [
            `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">Your Free PIKKO family account for <strong>${safeChild}</strong> is ready, and your 6-digit Parent PIN is active.</p>`,
            `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">Please confirm that you own this email address so password resets and Parent PIN recovery stay protected.</p>`,
          ],
          ctaLabel: 'Confirm My Email',
          ctaUrl: params.actionUrl,
          footerNote: 'This verification link expires in 24 hours. If you did not create this account, please reply to coloring.pikko@gmail.com.',
        }),
        text: [
          `Hi ${safeName},`,
          '',
          `Welcome to PIKKO! Your Free family account for ${params.childName || 'your child'} is active.`,
          params.actionUrl
            ? `Confirm your email address (valid for 24 hours): ${params.actionUrl}`
            : '',
          '',
          `Need help? Contact us at ${PIKKO_CONTACT_EMAIL}`,
        ]
          .filter(Boolean)
          .join('\n'),
      };

    case 'email-verification':
      return {
        subject: 'PIKKO — Confirm your email address',
        html: wrapPikkoHtmlTemplate({
          title: 'Confirm Your Email Address',
          preheader: 'Complete your PIKKO email verification.',
          parentName: safeName,
          bodyParagraphsHtml: [
            `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">Tap the button below to confirm your email address on your PIKKO parent account.</p>`,
          ],
          ctaLabel: 'Verify Email Address',
          ctaUrl: params.actionUrl,
          footerNote: 'This verification link expires in 24 hours.',
        }),
        text: [
          `Hi ${safeName},`,
          '',
          params.actionUrl ? `Verify your PIKKO email address: ${params.actionUrl}` : '',
          'This link expires in 24 hours.',
          `Support: ${PIKKO_CONTACT_EMAIL}`,
        ]
          .filter(Boolean)
          .join('\n'),
      };

    case 'password-reset':
      return {
        subject: 'PIKKO — Reset your account password',
        html: wrapPikkoHtmlTemplate({
          title: 'Reset Your PIKKO Password',
          preheader: `Single-use password reset link (expires in ${expires}).`,
          parentName: safeName,
          bodyParagraphsHtml: [
            `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">We received a request to reset the password for your PIKKO parent account.</p>`,
            `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">Use the button below within <strong>${escapeHtml(expires)}</strong> to choose a new password. If you did not request this change, you can safely ignore this message.</p>`,
          ],
          ctaLabel: 'Reset Password',
          ctaUrl: params.actionUrl,
          footerNote: `For security, this link expires in ${expires} and can only be used once.`,
        }),
        text: [
          `Hi ${safeName},`,
          '',
          `Reset your PIKKO password using this single-use link (expires in ${expires}):`,
          params.actionUrl || '',
          '',
          `If you did not request a reset, contact ${PIKKO_CONTACT_EMAIL}.`,
        ]
          .filter(Boolean)
          .join('\n'),
      };

    case 'pin-recovery':
      return {
        subject: 'PIKKO — Single-use Parent PIN recovery link',
        html: wrapPikkoHtmlTemplate({
          title: 'Recover Your 6-Digit Parent PIN',
          preheader: `Single-use Parent PIN recovery link (expires in ${expires}).`,
          parentName: safeName,
          bodyParagraphsHtml: [
            `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">We received a request to reset the 6-digit Parent PIN protecting your PIKKO family controls.</p>`,
            `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">Open the button below within <strong>${escapeHtml(expires)}</strong> to create a new 6-digit PIN. Your old PIN stops working immediately once saved.</p>`,
          ],
          ctaLabel: 'Reset 6-Digit Parent PIN',
          ctaUrl: params.actionUrl,
          footerNote: `For your child's safety, this link expires in ${expires} and works once.`,
        }),
        text: [
          `Hi ${safeName},`,
          '',
          `Reset your 6-digit PIKKO Parent PIN (single-use link, valid ${expires}):`,
          params.actionUrl || '',
          '',
          `Need assistance? Contact ${PIKKO_CONTACT_EMAIL}.`,
        ]
          .filter(Boolean)
          .join('\n'),
      };

    case 'security-password-changed':
      return {
        subject: 'PIKKO Security Alert — Your password was updated',
        html: wrapPikkoHtmlTemplate({
          title: 'Password Updated Successfully',
          preheader: 'Security notification: your PIKKO account password changed.',
          parentName: safeName,
          bodyParagraphsHtml: [
            `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">Your PIKKO parent account password was just updated.</p>`,
            `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">If you made this change, no further action is needed. If you did not authorise this update, contact us immediately at <a href="mailto:${PIKKO_CONTACT_EMAIL}" style="color:#6D28D9;font-weight:700;">${PIKKO_CONTACT_EMAIL}</a>.</p>`,
          ],
          footerNote: 'Sent by PIKKO Security Notifications.',
        }),
        text: [
          `Hi ${safeName},`,
          '',
          'Your PIKKO parent account password was just updated.',
          `If this was not you, contact us immediately at ${PIKKO_CONTACT_EMAIL}.`,
        ].join('\n'),
      };

    case 'security-pin-changed':
      return {
        subject: 'PIKKO Security Alert — Your 6-digit Parent PIN was updated',
        html: wrapPikkoHtmlTemplate({
          title: 'Parent PIN Updated Successfully',
          preheader: 'Security notification: your 6-digit PIKKO Parent PIN changed.',
          parentName: safeName,
          bodyParagraphsHtml: [
            `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">Your 6-digit PIKKO Parent PIN has been changed and your previous PIN is no longer active.</p>`,
            `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">If you did not authorise this change, please contact <a href="mailto:${PIKKO_CONTACT_EMAIL}" style="color:#6D28D9;font-weight:700;">${PIKKO_CONTACT_EMAIL}</a> right away.</p>`,
          ],
          footerNote: 'Sent by PIKKO Security Notifications.',
        }),
        text: [
          `Hi ${safeName},`,
          '',
          'Your 6-digit PIKKO Parent PIN was just updated and your previous PIN no longer works.',
          `If this was not you, contact us immediately at ${PIKKO_CONTACT_EMAIL}.`,
        ].join('\n'),
      };

    case 'parent-notification':
    default:
      return {
        subject: 'PIKKO Family Account Update',
        html: wrapPikkoHtmlTemplate({
          title: 'PIKKO Parent Account Notification',
          preheader: params.detailText || 'Update for your PIKKO parent account.',
          parentName: safeName,
          bodyParagraphsHtml: [
            `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">${escapeHtml(
              params.detailText || 'Your PIKKO parent account settings have been updated.'
            )}</p>`,
          ],
          ctaLabel: params.actionUrl ? 'Open PIKKO' : undefined,
          ctaUrl: params.actionUrl,
        }),
        text: [
          `Hi ${safeName},`,
          '',
          params.detailText || 'Your PIKKO parent account settings have been updated.',
          `Support: ${PIKKO_CONTACT_EMAIL}`,
        ].join('\n'),
      };
  }
}

export async function sendTransactionalEmail(
  options: {
    to: string;
    subject: string;
    html: string;
    text: string;
  },
  transportOverride?: MailTransportLike,
  fetchOverride?: FetchLike,
  env: NodeJS.ProcessEnv = process.env
): Promise<EmailDeliveryResult> {
  const config = getEmailConfigStatus(env);

  if (!transportOverride && !config.configured) {
    return {
      attempted: false,
      sent: false,
      provider: 'none',
      fromAddress: config.fromAddress,
      fromName: config.fromName,
      replyTo: config.replyTo,
      reason: 'MISSING_SMTP_CONFIG',
      missingEnvVars: config.missingEnvVars,
      error: `Email transport is not configured (missing: ${config.missingEnvVars.join(', ')}).`,
    };
  }

  if (!transportOverride && config.provider === 'gmail-api') {
    const fetchFn: FetchLike = fetchOverride || (fetch as unknown as FetchLike);
    return sendViaGmailApi(options, config, fetchFn, env);
  }

  try {
    const pass = (env.SMTP_PASS || env.GMAIL_APP_PASSWORD || '').trim();
    const transport: MailTransportLike =
      transportOverride ||
      nodemailer.createTransport({
        host: config.host!,
        port: config.port,
        secure: config.secure,
        auth: {
          user: config.user!,
          pass,
        },
      } as SMTPTransport.Options);

    const info = await transport.sendMail({
      from: {
        name: config.fromName,
        address: config.fromAddress,
      },
      replyTo: config.replyTo,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });

    return {
      attempted: true,
      sent: true,
      provider: 'smtp',
      fromAddress: config.fromAddress,
      fromName: config.fromName,
      replyTo: config.replyTo,
      messageId: info.messageId,
    };
  } catch (err) {
    return {
      attempted: true,
      sent: false,
      provider: 'smtp',
      fromAddress: config.fromAddress,
      fromName: config.fromName,
      replyTo: config.replyTo,
      reason: 'SMTP_DELIVERY_FAILED',
      error: err instanceof Error ? err.message : 'SMTP delivery failed.',
    };
  }
}

export async function sendPikkoTemplateEmail(
  to: string,
  type: PikkoEmailTemplateType,
  params: {
    parentName: string;
    childName?: string;
    actionUrl?: string;
    expiresInText?: string;
    detailText?: string;
  },
  transportOverride?: MailTransportLike,
  fetchOverride?: FetchLike,
  env: NodeJS.ProcessEnv = process.env
): Promise<EmailDeliveryResult> {
  const content = buildPikkoEmailContent(type, params);
  return sendTransactionalEmail(
    {
      to,
      subject: content.subject,
      html: content.html,
      text: content.text,
    },
    transportOverride,
    fetchOverride,
    env
  );
}
