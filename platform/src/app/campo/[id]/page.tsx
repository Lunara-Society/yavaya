import { BoardPost, boardPostMetadata } from '@/ui/boards/pages';

export const dynamic = 'force-dynamic';
export function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return boardPostMetadata('campo', params);
}

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; reported?: string }> }) {
  return <BoardPost district="campo" params={params} searchParams={searchParams} />;
}
