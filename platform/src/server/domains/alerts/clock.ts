import 'server-only';
import { ALERT_RULES } from '@/config/business-rules';
import { db } from '@/server/db/client';
import { deliverDueReminders } from '@/server/domains/roxi/items';
import { alertsAvailable, ringWaiting } from './service';

/**
 * The scheduler comes every fifteen minutes, and "recuérdame a las 5" is not "a las 5 y cuarto". So the web server itself
 * looks every few seconds for reminders whose hour has come and for notices that have to ring. The scheduler does the
 * same work (jobs/run.ts), for the day when this one is not there; neither says anything twice.
 */
let started = false;
let busy = false;
let lastTrouble = '';

export function startRinging(): void {
  if (started) return;
  started = true;
  setInterval(() => {
    if (busy || !alertsAvailable()) return;
    busy = true;
    void (async () => {
      try {
        await deliverDueReminders(db());
        await ringWaiting(db());
        lastTrouble = '';
      } catch (error) {
        // The same trouble every twenty seconds is one line, not thousands.
        const trouble = error instanceof Error ? error.message : String(error);
        if (trouble !== lastTrouble) console.error('alerts.clock', trouble);
        lastTrouble = trouble;
      } finally { busy = false; }
    })();
  }, ALERT_RULES.everySeconds * 1000).unref();
}
