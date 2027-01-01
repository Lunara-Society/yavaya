import type { Viewport } from 'next';
import { cityHere } from '@/ui/plaza/look';
import './barrio.css';

/**
 * Santuario's own stylesheet (barrio.css), loaded only on Santuario's pages.
 * The browser's own bar takes the chapel's ivory too, or the night of the city
 * around it; the light theme itself is set by the root layout
 * (config/preferences.ts, isCandlelit).
 */
export async function generateViewport(): Promise<Viewport> {
  return { themeColor: (await cityHere()) ? '#020606' : '#fbf6ea' };
}

export default function SanctuaryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
