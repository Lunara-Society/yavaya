import type { Metadata } from 'next';
import { getTranslator } from '@/i18n/server';
import { workflowWords } from '@/i18n/workflows';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import { db } from '@/server/db/client';
import { memberClock } from '@/server/domains/roxi/world';
import { businessAvailable, businessSummary, periodOf } from '@/server/domains/roxi/business';
import { signInPath } from '@/server/auth/sign-in-path';
import { Workbench } from '@/ui/roxi/workbench';
import './taller.css';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  return { title: workflowWords(locale).title, robots: { index: false } };
}
export default async function WorkbenchPage() {
  const { t, locale, language, theme, member, userId } = await shellContext();
  const words = workflowWords(locale);
  const available = Boolean(userId && businessAvailable());
  const totals = userId && available ? await businessSummary(db(), userId, periodOf((await memberClock(db(), userId)).today, 'day')) : [];
  const money = (value: number, currency: string) => currency + ' ' + value.toLocaleString(locale, { maximumFractionDigits: 2 });
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <section className="rx-hero">
        <a href="/roxi/chat">Roxi ←</a>
        <h1 className="rx-title">{words.title}</h1><p className="rx-lead">{words.lead}</p>
      </section>
      <section className="rx-section rx-card rw-card" id="business">
        <h2>{words.business}</h2><p>{words.businessLead}</p>
        {!userId ? <p><a className="rx-door-btn" href={await signInPath()}>{words.account}</a></p> : !available ? <p>{words.unavailable}</p> : <>
          <h3>{words.day}</h3>
          {totals.length === 0 ? <p>{words.empty}</p> : totals.map(row => <div key={row.currency}>
            <dl className="rx-ledger">
              <dt>{words.bookedSales}</dt><dd>{money(row.sales, row.currency)}</dd>
              <dt>{words.costCoverage}</dt><dd>{money(row.costedSales, row.currency)}</dd>
              <dt>{words.cash}</dt><dd>{money(row.cashDifference, row.currency)}</dd>
            </dl>
            {row.cashDifference < 0 && <p>{words.reviewCash}</p>}
            {row.costedSales < row.sales && <p>{words.reviewCosts}</p>}
          </div>)}
          <ul className="rw-reports">
            {(['day', 'week', 'month'] as const).map(period => <li key={period}><a className="rx-door-btn" href={`/api/roxi/business/report?period=${period}`}>{words.report} · {words[period]}</a></li>)}
          </ul><p><a className="rx-door-btn" href="/roxi/negocio">{words.openLedger}</a></p>
        </>}
      </section>
      <Workbench words={words} />
      <p className="rx-small">{words.private}</p>
    </AppShell>
  );
}
