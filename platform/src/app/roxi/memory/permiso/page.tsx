import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslator } from '@/i18n/server';
import type { MessageKey } from '@/i18n';
import { db } from '@/server/db/client';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import { signInPath } from '@/server/auth/sign-in-path';
import { currentSession } from '@/server/auth/context';
import { itemsAvailable } from '@/server/domains/roxi/items';
import { memoryState } from '@/server/domains/roxi/memory';
import { savePermissionAction } from '../../actions';
import '../memory.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t('roxi.memory.permission.title') };
}
export const dynamic = 'force-dynamic';

/**
 * "¿Quieres que te recuerde?" — asked once, in two parts, and changed here
 * whenever the member likes (docs/roxi/MEMORY.md). Both switches start off:
 * a yes nobody gave is not a yes. What is kept, by whom, for how long and
 * how to undo it are on the same screen, because consent has to be informed.
 */
export default async function RoxiMemoryPermissionPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { t, language, theme, member, userId } = await shellContext();
  const session = await currentSession();
  if (!userId || !member || !session) redirect(await signInPath());
  if (!itemsAvailable()) redirect('/roxi/memory');
  const { error } = await searchParams;
  const { permission } = await memoryState(db(), userId, session.sessionId);
  const errorKey = error && /^(roxi\.[a-z_.]+|error\.[a-z_.]+)$/.test(error) ? (error as MessageKey) : null;
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <section className="mm-permit">
        <img src="/roxi/roxi-portrait-720.webp" alt="Roxi" width={720} height={800} />
        <div className="mm-permit-words">
          <h1 className="rx-title">{t('roxi.memory.permission.title')}</h1>
          <p className="rx-lead">{t('roxi.memory.permission.lead')}</p>
          {errorKey ? <p className="rx-banner is-warn" role="alert">{t(errorKey)}</p> : null}
          <form action={savePermissionAction}>
            <label className="mm-switch">
              <span>
                <b>{t('roxi.memory.permission.general')}</b>
                <small id="mm-general">{t('roxi.memory.permission.general_note')}</small>
              </span>
              <input type="checkbox" role="switch" name="general" value="yes" defaultChecked={permission.general} aria-describedby="mm-general" />
            </label>
            {/* Usable only with the first one on; the server holds the same rule. */}
            <label className="mm-switch is-second">
              <span>
                <b>{t('roxi.memory.permission.sensitive')}</b>
                <small id="mm-sensitive">{t('roxi.memory.permission.sensitive_note')}</small>
              </span>
              <input type="checkbox" role="switch" name="sensitive" value="yes" defaultChecked={permission.sensitive} aria-describedby="mm-sensitive" />
            </label>
            <div className="mm-permit-go">
              <button type="submit" className="rx-cta">{t('roxi.memory.permission.save')}</button>
              <a href="/roxi/memory">{t('roxi.memory.permission.not_now')}</a>
            </div>
            <p className="rx-small">{t('roxi.memory.permission.without')}</p>
          </form>
        </div>
      </section>
      <section className="rx-section mm-facts">
        <div>
          <h2>{t('roxi.memory.permission.never_title')}</h2>
          <p>{t('roxi.memory.permission.never')}</p>
        </div>
        <div>
          <h2>{t('roxi.memory.permission.how_title')}</h2>
          <ul>
            <li>{t('roxi.memory.permission.how_who')}</li>
            <li>{t('roxi.memory.permission.how_long')}</li>
            <li>{t('roxi.memory.permission.how_provider')}</li>
            <li>{t('roxi.memory.permission.how_change')}</li>
          </ul>
        </div>
      </section>
    </AppShell>
  );
}
