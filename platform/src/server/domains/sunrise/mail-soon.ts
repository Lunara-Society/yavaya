import 'server-only';
import { after } from 'next/server';
import { db } from '@/server/db/client';
import { mailSunrises } from './service';

/**
 * Sends what somebody asked to be written to about as soon as the answer has
 * gone out, instead of at the next quarter of an hour. If it cannot, the
 * schedule still will: the rows stay unsent.
 */
export const mailSoon = (): void =>
  after(() =>
    mailSunrises(db()).catch((error: unknown) => {
      console.error('sunrise.mail_soon', error instanceof Error ? error.message : 'failed');
      return null;
    }),
  );
