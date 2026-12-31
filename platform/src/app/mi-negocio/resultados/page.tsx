import { TradePage, type PageProps } from '@/ui/trade/page';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Resultados de mi negocio', robots: { index: false } };
export default function Page(props: PageProps) {
  return <TradePage {...props} mode="results" />;
}
