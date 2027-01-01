import type { Metadata } from 'next';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { PrivacyBody } from '@/ui/site/pages';

export async function generateMetadata(): Promise<Metadata> {
  const { c } = await siteContext();
  // It names things as they are, and it is read by whoever looks for it: no line of it, out of its place, as the description of Yavaya (docs/VOICE.md).
  return { title: c.pages.privacy.title, description: c.pages.privacy.description, robots: { nosnippet: true } };
}

export default async function Page() {
  const { c, t, language, theme, member } = await siteContext();
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="privacy">
      <PrivacyBody c={c} />
    </SiteShell>
  );
}
