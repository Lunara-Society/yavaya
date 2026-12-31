import Link from 'next/link';
import type { MessageKey, Translator } from '@/i18n';
import { PAGE_PATHS } from '@/ui/site/blocks';

/** What a neighbour asks Roxi, one touch away. */
const ASKS: readonly MessageKey[] = ['plaza.roxi.ask_1', 'plaza.roxi.ask_2', 'plaza.roxi.ask_3'];

/**
 * Roxi at her window, as whoever lives on the street would be, and what she says beside it. The picture of the window has its
 * opening empty (tools/calle/window.py), and behind it is her approved portrait as it is: nothing of her is drawn or changed.
 *
 * She looks like a person, so she says here, before anybody writes to her, that she is not one (docs/VOICE.md).
 */
export function RoxiWindow({ t, night }: { t: Translator; night: boolean }) {
  const after = night ? '-n' : '';
  return (
    <section className="pz-window" aria-labelledby="pz-r">
      <div className="pz-window-pic" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized, served from /public */}
        <span className="pz-her"><img src="/roxi/roxi-portrait-720.webp" width={720} height={800} alt="" loading="lazy" decoding="async" /></span>
        <picture>
          <source media="(min-width: 1200px)" type="image/avif" srcSet={`/calle/ventana${after}.avif`} />
          <source media="(min-width: 1200px)" srcSet={`/calle/ventana${after}.webp`} />
          <source type="image/avif" srcSet={`/calle/ventana-m${after}.avif`} />
          {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized, served from /public */}
          <img src={`/calle/ventana-m${after}.webp`} width={800} height={800} alt="" loading="lazy" decoding="async" />
        </picture>
      </div>
      <div className="pz-says">
        <h2 id="pz-r">{t('plaza.roxi.title')} <span>{t('plaza.roxi.offer')}</span></h2>
        <p>{t('plaza.roxi.text')}</p>
        <ul className="pz-asks">{ASKS.map((ask) => <li key={ask}><a href={`${PAGE_PATHS.chat}#di=${encodeURIComponent(t(ask))}`}>{t(ask)}</a></li>)}</ul>
        <p><Link className="btn btn-gold" href={PAGE_PATHS.chat}>{t('plaza.roxi.go')}</Link></p>
        <p className="pz-small">{t('plaza.roxi.honest')}</p>
      </div>
    </section>
  );
}
