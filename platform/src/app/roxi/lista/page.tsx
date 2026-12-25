import type { Metadata } from 'next';
import { getTranslator } from '@/i18n/server';
import { writingWords } from '@/i18n/writing';
import { db } from '@/server/db/client';
import { itemsAvailable } from '@/server/domains/roxi/items';
import { markOfMember } from '@/server/domains/roxi/list';
import { memberClock, memberPlace } from '@/server/domains/roxi/world';
import { AppShell } from '@/ui/components/app-shell';
import { Shopping } from '@/ui/roxi/shopping';
import { shellContext } from '@/ui/shell-context';
import './lista.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { list } = writingWords(locale);
  return { title: list.title, description: list.lead, alternates: { canonical: '/roxi/lista' } };
}
export const dynamic = 'force-dynamic';

/** The shopping list, for everybody (docs/roxi/LIST.md). What is on it is not in this page: it lives on the telephone, so that the page can be kept for when there is no signal. */
export default async function ListPage() {
  const { t, locale, language, theme, member, userId } = await shellContext();
  const { list, ui } = writingWords(locale);
  const [clock, place] = userId ? await Promise.all([memberClock(db(), userId), memberPlace(db(), userId)]) : [null, null];
  const country = place?.code.split('.')[1];
  const { title, lead, empty, add, placeholder, left, done, share, tidy, usual, read, total, spent, price, remove, offline, kept, keptHere, all, talk, stop, listening } = list;
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <Shopping
        words={{ title, lead, empty, add, placeholder, left, done, share, tidy, usual, read, total, spent, price, remove, offline, kept, keptHere, all, talk, stop, listening, quiet: ui.quiet, blocked: ui.blocked, unheard: ui.unheard }}
        locale={locale} money={clock?.currency ?? null} member={Boolean(userId) && itemsAvailable()} {...(userId && itemsAvailable() ? { who: markOfMember(userId) } : {})} {...(country ? { country } : {})}
      />
    </AppShell>
  );
}
