import path from 'node:path';
import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import {
  getEmailConfigStatus,
  PIKKO_CONTACT_EMAIL,
  sendPikkoTemplateEmail,
} from '../server/emailService.ts';

dotenv.config({ quiet: true });

async function main(): Promise<void> {
  const recipient = (process.argv[2] || '').trim();
  if (!recipient || !recipient.includes('@')) {
    console.error('Usage: npm run email:test-gmail -- <recipient@example.com>');
    process.exit(1);
  }

  const status = getEmailConfigStatus(process.env);
  if (!status.configured) {
    console.error(
      `Email delivery not configured (provider=${status.provider}, missing=${status.missingEnvVars.join(', ')}).`
    );
    process.exit(1);
  }

  const origin = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  const verifyResult = await sendPikkoTemplateEmail(recipient, 'registration-welcome-verify', {
    parentName: 'PIKKO Verification Test',
    childName: 'Pico',
    actionUrl: `${origin}/#verify-email=live-gmail-test-token`,
  });

  const resetResult = await sendPikkoTemplateEmail(recipient, 'password-reset', {
    parentName: 'PIKKO Verification Test',
    actionUrl: `${origin}/#reset-password=live-gmail-reset-token`,
    expiresInText: '15 minutes',
  });

  console.log(
    JSON.stringify(
      {
        sender: PIKKO_CONTACT_EMAIL,
        provider: status.provider,
        verificationEmail: verifyResult,
        passwordResetEmail: resetResult,
      },
      null,
      2
    )
  );

  if (!verifyResult.sent || !resetResult.sent) {
    process.exit(1);
  }
}

const isCliEntry =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCliEntry) {
  main().catch((err) => {
    console.error('[PIKKO Gmail Test Error]', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
