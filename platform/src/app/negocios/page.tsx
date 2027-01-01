import { siteContext } from '@/ui/site/context';
import { districtPreview } from '@/ui/site/share-meta';
import type { Metadata } from 'next';
import { BoardHome } from '@/ui/boards/pages';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return districtPreview('negocios', t('search.negocios.title'), t('search.negocios.description'));
}

export default function Page({ searchParams }: { searchParams: Promise<{ sub?: string; kind?: string; q?: string; page?: string; mine?: string; place?: string; alert?: string; saved?: string; error?: string }> }) {
  return <BoardHome district="negocios" searchParams={searchParams} />;
}
