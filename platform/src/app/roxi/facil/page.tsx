import { publicAlternates } from '@/server/seo';
import type { Metadata, Viewport } from 'next';
import { easyWords } from '@/i18n/easy';
import { guidesContent } from '@/i18n/guides';
import { getTranslator } from '@/i18n/server';
import { serverEnv } from '@/config/env';
import { db } from '@/server/db/client';
import { nearAvailable, peopleOf } from '@/server/domains/near/service';
import { EMERGENCY } from '@/server/domains/roxi/guides/facts';
import { PAY_COUNTRIES } from '@/server/domains/roxi/guides/pay';
import { memberPlace } from '@/server/domains/roxi/world';
import { EasyScreen } from '@/ui/roxi/easy';
import { shellContext } from '@/ui/shell-context';
import { wellAction } from './actions';
import './facil.css';

const PAGE = '/roxi/facil';
export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { title, description } = easyWords(locale);
  return { title, description, alternates: await publicAlternates(PAGE), manifest: `${PAGE}/app.webmanifest` };
}
export const viewport: Viewport = { themeColor: '#0b2027' };
export const dynamic = 'force-dynamic';

/**
 * The simple screen (docs/roxi/EASY.md): without the site's bars, because every other thing on it is one more to press by
 * mistake. What was prepared lives on the telephone; an account only adds that "Estoy bien" reaches everybody at once.
 */
export default async function EasyPage() {
  const { locale, member, userId } = await shellContext();
  const [place, people] = userId ? await Promise.all([memberPlace(db(), userId), nearAvailable() ? peopleOf(db(), userId) : []]) : [null, []];
  const names = guidesContent(locale).countries;
  return (
    <main className="fz">
      <EasyScreen
        words={easyWords(locale)}
        locale={locale}
        address={`${serverEnv().APP_URL}${PAGE}`}
        countries={PAY_COUNTRIES.map((code) => ({ code, name: names[code]!, ...EMERGENCY[code]! }))}
        member={member ? { name: member.displayName.split(' ')[0]!, country: place?.code.split('.')[1], people: people.length } : undefined}
        well={wellAction}
      />
    </main>
  );
}
