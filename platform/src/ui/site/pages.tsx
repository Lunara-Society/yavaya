import type { ReactNode } from 'react';
import Link from 'next/link';
import { BUS_RULES, BUSINESS_PLANS, GO_PLAN_RULES, packageSavingPercent, ROXI_CREDIT_PACKS, ROXI_PLANS, SITE_STATS_RULES, TOKEN_PACKAGES, TOKEN_RULES } from '@/config/business-rules';
import { STUDIO_3D } from '@/config/studio-3d';
import { TokenPack } from '@/ui/tokens/pack';
import { fillTokenRow, type TokenFacts } from '@/ui/tokens/facts';
import { DistrictScene } from './art';
import type { SiteContent } from '@/i18n/site';
import {
  Badge,
  Cards,
  Checks,
  DISTRICT_IDS,
  DistrictNext,
  DistrictStatus,
  districtState,
  Gate,
  Note,
  PageHero,
  PAGE_PATHS,
  SampleCard,
  SectionHead,
  Steps,
  Table,
  type SiteState,
} from './blocks';
import { Icon, type IconName } from './icons';
import { Md, Paras } from './md';

/**
 * The public pages' bodies. Layout differs per district on purpose — dense
 * for Mercadito, a route for YavayaGo, a calm column for Community, progress
 * for Impact — so no district is the same grid recoloured.
 */

type Cta = { href: string; label: string };

export function DistrictsBody({ c, more }: { c: SiteContent; more?: ReactNode }) {
  const p = c.pages.districts;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} lead={p.lead} photo="districts" />
      <section className="section">
        <div className="wrap">
          <div className="gates">
            {DISTRICT_IDS.map((id) => {
              const d = c.districts[id];
              return (
                <Gate
                  key={id}
                  c={c}
                  id={id}
                  text={d.purpose}
                  bottom={`${d.color} · ${c.ui.states[districtState(id)]} · ${d.phase}`}
                />
              );
            })}
          </div>
        </div>
      </section>
      {more}
      <DistrictsLayer c={c} />
    </>
  );
}

/** What is under all fifteen: the same in both looks of the page. */
export function DistrictsLayer({ c }: { c: SiteContent }) {
  const p = c.pages.districts;
  return (
    <section className="section alt">
      <div className="wrap narrow">
        <SectionHead {...p.layer} />
        <Checks items={p.layer.items} />
        <p className="mt">
          <Link className="btn btn-gold" href={PAGE_PATHS.trust}>
            {c.nav.trust}
          </Link>
        </p>
      </div>
    </section>
  );
}

export function MercaditoBody({ c }: { c: SiteContent }) {
  const p = c.pages.mercadito;
  return (
    <>
      <PageHero
        eyebrow={p.eyebrow}
        title={p.title}
        lead={p.lead}
        tinted
        art={<DistrictScene id="mercadito" priority />}
        badge={
          <>
            <DistrictStatus c={c} id="mercadito" />{' '}
            <Link className="btn btn-gold" href="/mercadito" style={{ marginLeft: 12 }}>
              {p.enter}
            </Link>
          </>
        }
      />
      <section className="section">
        <div className="wrap">
          <SectionHead {...p.catsHead} />
          <ul className="dense">
            {p.categories.map((k) => (
              <li key={k.name}>
                <Icon name={k.icon as IconName} />
                <b>{k.name}</b>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <SectionHead {...p.cardHead} />
          <div className="anatomy">
            <SampleCard c={c} icon={p.sample.icon} sample={p.sample} />
            <div>
              <ol>
                {p.cardParts.map((x) => (
                  <li key={x}>
                    <Md text={x} />
                  </li>
                ))}
              </ol>
              <p className="muted mt">{c.ui.demoExplain}</p>
            </div>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <div className="split">
            <div>
              <SectionHead {...p.protectHead} />
              <Checks items={p.protect} />
            </div>
            <div>
              <SectionHead {...p.newSellerHead} />
              <Checks items={p.newSeller} />
              <div className="mt">
                <Note text={p.payNote} />
              </div>
            </div>
          </div>
        </div>
      </section>
      <DistrictNext c={c} id="mercadito" />
    </>
  );
}

export function YavayaGoBody({ c }: { c: SiteContent }) {
  const p = c.pages.yavayago;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} lead={p.lead} tinted badge={<DistrictStatus c={c} id="yavayago" />} art={<DistrictScene id="yavayago" priority />} />
      <section className="section">
        <div className="wrap">
          <SectionHead {...p.routeHead} />
          <ol className="route">
            {p.route.map((r) => (
              <li key={r.title}>
                <strong>{r.title}</strong>
                <span>
                  <Md text={r.text} />
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <div className="split">
            <div>
              <SectionHead {...p.customerHead} />
              <Checks items={p.customer} />
            </div>
            <div>
              <SectionHead {...p.driverHead} />
              <Checks items={p.driver} />
            </div>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <SectionHead {...p.focusHead} />
          <Cards items={p.focus} cols="g4" />
          <div className="mt">
            <Note text={p.payNote} />
          </div>
        </div>
      </section>
      <DistrictNext c={c} id="yavayago" />
    </>
  );
}

export function WorkBody({ c }: { c: SiteContent }) {
  const p = c.pages.work;
  return (
    <>
      <PageHero
        eyebrow={p.eyebrow}
        title={p.title}
        lead={p.lead}
        tinted
        art={<DistrictScene id="work" priority />}
        badge={
          <>
            <DistrictStatus c={c} id="work" />{' '}
            <Link className="btn btn-gold" href="/work" style={{ marginLeft: 12 }}>
              {p.enter}
            </Link>
          </>
        }
      />
      <section className="section">
        <div className="wrap">
          <SectionHead {...p.diffHead} />
          <Cards items={p.diff} tone />
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <SectionHead {...p.fieldsHead} />
          <Table head={p.fieldsTable.head} rows={p.fieldsTable.rows} />
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <SectionHead {...p.plansHead} />
          <div className="plans">
            {p.plans.map((pl, i) => (
              <div key={pl.name} className={`plan${i === 1 ? ' featured' : ''}`}>
                <h3>{pl.name}</h3>
                <div className="price">{pl.price}</div>
                <div className="per">{pl.per}</div>
                <div className="when">
                  <Badge c={c} state={pl.launch ? 'dev' : 'planned'} /> <span className="muted">{pl.when}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt">
            <Note text={p.plansNote} />
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <div className="split">
            <div>
              <SectionHead {...p.employerHead} />
              <Checks items={p.employer} />
            </div>
            <div>
              <SectionHead {...p.proHead} />
              <Checks items={p.pro} />
            </div>
          </div>
        </div>
      </section>
      <DistrictNext c={c} id="work" />
    </>
  );
}

export function CommunityBody({ c, causes }: { c: SiteContent; causes: boolean }) {
  const p = c.pages.community;
  return (
    <>
      <PageHero
        eyebrow={p.eyebrow}
        title={p.title}
        lead={p.lead}
        tinted
        art={<DistrictScene id="community" priority />}
        badge={
          <>
            <DistrictStatus c={c} id="community" />{' '}
            <Link className="btn btn-gold" href="/community" style={{ marginLeft: 12 }}>
              {p.enter}
            </Link>
          </>
        }
      />
      <section className="section">
        <div className="wrap">
          <div className="calm">
            {p.spaces.map((s) => (
              <article key={s.title}>
                <h3>{s.title}</h3>
                <p>
                  <Md text={s.text} />
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <div className="split">
            <div>
              <SectionHead {...p.yesHead} />
              <Checks items={p.yes} />
            </div>
            <div>
              <SectionHead {...p.noHead} />
              <Checks items={p.no} cross />
            </div>
          </div>
          <div className="mt">
            <Note text={p.modNote} />
          </div>
        </div>
      </section>
      {causes ? <CausesSection c={c} /> : null}
      <DistrictNext c={c} id="community" />
    </>
  );
}

/**
 * Causes: what was the Impact district, now a section of Community. Not
 * built; shown so its rules are public before the first cause exists.
 */
function CausesSection({ c }: { c: SiteContent }) {
  const p = c.pages.impact;
  return (
    <>
      <section className="section" id="causes">
        <div className="wrap">
          <SectionHead eyebrow={p.eyebrow} title={p.title} lead={p.lead} />
          <div className="promise">
            {p.promise.map((x) => (
              <div key={x.title}>
                <b>{x.big}</b>
                <h3>{x.title}</h3>
                <p className="muted mb0">
                  <Md text={x.text} />
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <SectionHead {...p.reviewHead} />
          <Steps items={p.review} />
          <div className="mt">
            <SectionHead {...p.typesHead} />
            <Table head={p.typesTable.head} rows={p.typesTable.rows} />
            <div className="mt">
              <Note text={p.typesNote} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export function ServicesBody({ c }: { c: SiteContent }) {
  const p = c.pages.services;
  return (
    <>
      <PageHero
        eyebrow={p.eyebrow}
        title={p.title}
        lead={p.lead}
        tinted
        art={<DistrictScene id="services" priority />}
        badge={
          <>
            <DistrictStatus c={c} id="services" />{' '}
            <Link className="btn btn-gold" href="/services" style={{ marginLeft: 12 }}>
              {p.enter}
            </Link>
          </>
        }
      />
      <section className="section">
        <div className="wrap">
          <Note text={p.statusNote} />
          <div className="mt">
            <SectionHead {...p.urgentHead} />
            <Cards items={p.urgent} tone />
            <p className="muted mt">{p.urgentNote}</p>
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <SectionHead {...p.areasHead} />
          <Table head={p.areasTable.head} rows={p.areasTable.rows} />
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <div className="split">
            <div>
              <SectionHead {...p.howHead} />
              <Steps items={p.how} />
            </div>
            <div>
              <SectionHead {...p.credHead} />
              <Checks items={p.cred} />
              <div className="mt">
                <Note text={p.freeNote} />
              </div>
            </div>
          </div>
        </div>
      </section>
      <DistrictNext c={c} id="services" />
    </>
  );
}

export function AnimalsBody({ c }: { c: SiteContent }) {
  const p = c.pages.animals;
  return (
    <>
      <PageHero
        eyebrow={p.eyebrow}
        title={p.title}
        lead={p.lead}
        tinted
        art={<DistrictScene id="animals" priority />}
        badge={
          <>
            <DistrictStatus c={c} id="animals" />{' '}
            <Link className="btn btn-gold" href="/animals" style={{ marginLeft: 12 }}>
              {p.enter}
            </Link>
          </>
        }
      />
      <section className="section">
        <div className="wrap">
          <div className="organic">
            <div>
              <SectionHead {...p.pillarsHead} />
              <Cards items={p.pillars} cols="g2" tone />
            </div>
            <div className="blob">
              <Icon name="animals" />
            </div>
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <SectionHead {...p.adoptHead} />
          <Steps items={p.adopt} />
          <div className="mt">
            <Note text={p.adoptNote} />
          </div>
        </div>
      </section>
      <DistrictNext c={c} id="animals" />
    </>
  );
}

/** `film` is the guide video, shown after the page has said what it has to say. */
export function TrustBody({ c, film }: { c: SiteContent; film?: ReactNode }) {
  const p = c.pages.trust;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} lead={p.lead} photo="trust" />
      <section className="section">
        <div className="wrap">
          <p className="quote">
            <Md text={p.rule} />
          </p>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <SectionHead {...p.pyramidHead} />
          <div className="pyramid">
            {p.pyramid.map((tier, i) => (
              <div key={tier.name} className="tier">
                <div className="tier-n">{i}</div>
                <div>
                  <h3>{tier.name}</h3>
                  <dl>
                    <dt>{p.pyramidLabels.needs}</dt>
                    <dd>{tier.needs}</dd>
                    <dt>{p.pyramidLabels.can}</dt>
                    <dd>{tier.can}</dd>
                  </dl>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <SectionHead {...p.verifyHead} />
          <Table head={p.verifyTable.head} rows={p.verifyTable.rows} />
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <SectionHead {...p.defenseHead} />
          <Cards items={p.defense} />
          <div className="mt">
            <Note text={p.defenseNote} />
          </div>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <SectionHead {...p.districtHead} />
          <Table head={p.districtTable.head} rows={p.districtTable.rows} />
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <div className="split">
            <div>
              <SectionHead {...p.guardianHead} />
              <Checks items={p.guardian} />
              <p className="muted mt">
                <Md text={p.guardianNote} />
              </p>
            </div>
            <div>
              <SectionHead {...p.businessHead} />
              <Checks items={p.business} />
            </div>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <SectionHead {...p.formulaHead} />
          <Table head={p.formulaTable.head} rows={p.formulaTable.rows} />
        </div>
      </section>
      {film ? <div className="wrap gv-end section-film">{film}</div> : null}
    </>
  );
}

export function ReputationBody({ c }: { c: SiteContent }) {
  const p = c.pages.reputation;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} lead={p.lead} photo="reputation" />
      <section className="section">
        <div className="wrap">
          <div className="split">
            <div>
              <SectionHead {...p.scoreHead} />
              <p className="muted">
                <Md text={p.scoreNote} />
              </p>
            </div>
            <div className="grid g2">
              <div className="card">
                <h3>{p.plusTitle}</h3>
                <Checks items={p.plus} />
              </div>
              <div className="card">
                <h3>{p.minusTitle}</h3>
                <Checks items={p.minus} cross />
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <SectionHead {...p.levelsHead} />
          <ol className="ladder">
            {p.levels.map((l, i) => (
              <li key={l.name}>
                <div className="n">{String(i + 1).padStart(2, '0')}</div>
                <h3>{l.name}</h3>
                <p>{l.unlock}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <SectionHead {...p.medalsHead} />
          <div className="medals">
            {p.medals.map((m) => (
              <div key={m.name} className="medal">
                <i aria-hidden="true">{m.symbol}</i>
                <span>{m.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <div className="split">
            <div>
              <SectionHead {...p.earnHead} />
              <Checks items={p.earn} />
            </div>
            <div>
              <SectionHead {...p.journeyHead} />
              <Steps items={p.journey} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/** `film` is the guide video, shown after the page has said what it has to say. */
export function TokensBody({ c, film, facts }: { c: SiteContent; film?: ReactNode; facts: TokenFacts }) {
  const p = c.pages.tokens;
  const cost = { one: p.costOne, many: p.costMany };
  // Rows are filled from live prices and settings; a row whose price is unavailable is left out.
  const fill = (rows: ReadonlyArray<readonly string[]>) => rows.map((row) => fillTokenRow(row, facts, cost)).filter((row): row is string[] => row !== null);
  // The lead names the free allowance too, so it reads the same setting as the tables below it.
  const lead = fillTokenRow([p.lead], facts, cost)?.[0] ?? '';
  const offered = TOKEN_PACKAGES.filter((pk) => pk.enabled && pk.tokens <= TOKEN_RULES.maxTokensPerPurchase);
  const best = [...offered].sort((a, b) => a.priceMinor / a.tokens - b.priceMinor / b.tokens)[0];
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} lead={lead} photo="tokens" />
      <section className="section">
        <div className="wrap">
          <Cards items={p.pillars} />
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <SectionHead {...p.packagesHead} />
          {/* Prices come from the catalogue, never from copy: one source of truth. */}
          <ul className="tk-packs">
            {offered.map((pk) => {
              const saving = packageSavingPercent(pk, offered);
              return (
                <TokenPack
                  key={pk.key}
                  pack={pk}
                  name={p.packageNames[pk.key] ?? pk.key}
                  tokensWord={p.tokensWord}
                  perToken={p.perToken.replace('{price}', usd(Math.round(pk.priceMinor / pk.tokens)))}
                  saving={saving > 0 ? p.saving.replace('{percent}', String(saving)) : null}
                  bestLabel={p.bestValue}
                  best={pk === best}
                >
                  <Link className="tk-buy" href="/account/tokens#paquetes">
                    <span>{p.buyCta}</span>
                  </Link>
                </TokenPack>
              );
            })}
          </ul>
          <div className="mt">
            <Note text={p.packagesNote} />
          </div>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <div className="split">
            <div>
              <SectionHead {...p.useHead} />
              <Table head={p.useTable.head} rows={fill(p.useTable.rows)} />
            </div>
            <div>
              <SectionHead {...p.earnHead} />
              <Table head={p.earnTable.head} rows={fill(p.earnTable.rows)} />
            </div>
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap narrow">
          <SectionHead {...p.payHead} />
          <Checks items={p.pay} />
          <p className="mt">
            <Link className="btn btn-line" href={PAGE_PATHS.pricing}>
              {c.nav.pricing}
            </Link>
          </p>
        </div>
      </section>
      {film ? <div className="wrap gv-end section-film">{film}</div> : null}
    </>
  );
}

/** Prices on the pricing page come from the rules, never typed into the text: a retuned plan cannot leave this page behind. */
const dollars = (cents: number) => `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
const PRICE_FACTS: Record<string, string> = {
  roxi_pro: dollars(ROXI_PLANS.pro.priceMinor),
  roxi_max: dollars(ROXI_PLANS.max.priceMinor),
  roxi_pack: dollars(Math.min(...ROXI_CREDIT_PACKS.map((pack) => pack.priceMinor))),
  studio_3d: dollars(STUDIO_3D.priceMinor),
  // Only for Nicaragua, so with the sign that people use there.
  business: `C$${BUSINESS_PLANS.normal.priceMinor / 100}`,
  go_plan: dollars(GO_PLAN_RULES.planPriceUsdCents),
  go_free: String(GO_PLAN_RULES.freeOrdersPerMonth),
  go_founding: String(GO_PLAN_RULES.foundingMonths),
};
const fillPrice = (cell: string) => cell.replace(/\{(\w+)\}/g, (match, key: string) => PRICE_FACTS[key] ?? match);

export function PricingBody({ c }: { c: SiteContent }) {
  const p = c.pages.pricing;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} lead={p.lead} photo="tokens" />
      <section className="section">
        <div className="wrap">
          <div className="split">
            <div>
              <SectionHead {...p.freeHead} />
              <Checks items={p.free} />
            </div>
            <div>
              <SectionHead {...p.classesHead} />
              <Table head={p.classesTable.head} rows={p.classesTable.rows} />
            </div>
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <SectionHead {...p.paidHead} />
          <Table head={p.paidTable.head} rows={p.paidTable.rows.map((row) => row.map(fillPrice))} />
          <div className="mt">
            <Note text={p.paidNote} />
          </div>
          <div className="btn-row mt">
            <Link className="btn btn-line" href={PAGE_PATHS.work}>
              {c.districts.work.name}
            </Link>
            <Link className="btn btn-line" href={PAGE_PATHS.tokens}>
              {c.nav.tokens}
            </Link>
            <Link className="btn btn-line" href={PAGE_PATHS.studio}>
              {c.nav.studio}
            </Link>
            <Link className="btn btn-line" href={PAGE_PATHS.plans}>
              {c.nav.plans}
            </Link>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <SectionHead {...p.founderHead} />
          <Steps items={p.founder} />
          <p className="quote mt">
            <Md text={p.founderQuote} />
          </p>
        </div>
      </section>
    </>
  );
}

/** What /transparency says works today: read from the capability register, as /status is. */
export type TransparencyNow = {
  eyebrow: string;
  title: string;
  lead: string;
  counts: string;
  demo: string;
  statusLink: string;
  evidenceLabel: string;
  rows: Array<{ key: string; name: string; detail: string; state: SiteState; label: string; evidence?: string }>;
};

export function TransparencyBody({ c, now }: { c: SiteContent; now?: TransparencyNow }) {
  const p = c.pages.transparency;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} lead={p.lead} photo="transparency" />
      {now ? (
        <section className="section">
          <div className="wrap narrow">
            <SectionHead eyebrow={now.eyebrow} title={now.title} />
            <p className="lead">{now.lead}</p>
            <p>
              <strong>{now.counts}</strong>
            </p>
            <div className="register">
              {now.rows.map((row) => (
                <div key={row.key} className="reg-row" style={{ marginBottom: 8 }}>
                  <div>
                    <h3>{row.name}</h3>
                    <p>{row.detail}</p>
                    {row.evidence ? (
                      <details className="reg-note">
                        <summary>{now.evidenceLabel}</summary>
                        <p>{row.evidence}</p>
                      </details>
                    ) : null}
                  </div>
                  <span className={`badge badge-${row.state}`}>{row.label}</span>
                </div>
              ))}
            </div>
            <p className="mt">{now.demo}</p>
            <p>
              <a className="btn btn-line" href="/status">
                {now.statusLink}
              </a>
            </p>
          </div>
        </section>
      ) : null}
      <section className="section">
        <div className="wrap">
          <SectionHead {...p.willHead} />
          <Cards items={p.will} />
          <div className="mt">
            <Note text={p.nowNote} />
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <SectionHead {...p.demoHead} />
          <Steps items={p.demo} />
          <div className="mt">
            <Checks items={p.demoRules} />
          </div>
        </div>
      </section>
      <section className="section">
        <div className="wrap narrow">
          <SectionHead {...p.northHead} />
          <Paras text={p.north} />
        </div>
      </section>
    </>
  );
}

/** One capability row as the status page shows it. */
export type StatusRow = {
  key: string;
  name: string;
  detail: string;
  state: SiteState;
  label: string;
  /** What would have to change, for anything not REAL. Operator-facing, untranslated. */
  note?: string;
  /** How a REAL claim is known, in the reader's language, when the register says. */
  evidence?: string;
};

export function StatusBody({
  c,
  groups,
  legend,
  noteLabel,
  evidenceLabel,
}: {
  c: SiteContent;
  groups: { title: string; rows: StatusRow[] }[];
  /** The notes are operator text kept in English; this says so in the reader's language. */
  noteLabel: string;
  evidenceLabel: string;
  legend: { state: SiteState; label: string; explain: string }[];
}) {
  const p = c.pages.status;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} lead={p.lead} photo="status" />
      <section className="section">
        <div className="wrap narrow">
          <div className="register">
            {groups.map((g) => (
              <div key={g.title}>
                <h2 className="reg-group">{g.title}</h2>
                {g.rows.map((row) => (
                  <div key={row.key} className="reg-row" style={{ marginBottom: 8 }}>
                    <div>
                      <h3>{row.name}</h3>
                      <p>{row.detail}</p>
                      {row.evidence ? (
                        <details className="reg-note">
                          <summary>{evidenceLabel}</summary>
                          <p>{row.evidence}</p>
                        </details>
                      ) : null}
                      {row.note ? (
                        <details className="reg-note">
                          <summary>{noteLabel}</summary>
                          <p lang="en">{row.note}</p>
                        </details>
                      ) : null}
                    </div>
                    <span className={`badge badge-${row.state}`}>{row.label}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap narrow">
          <SectionHead {...p.legendHead} />
          <div className="register">
            {legend.map((l) => (
              <div key={l.state} className="reg-row">
                <div>
                  <p>{l.explain}</p>
                </div>
                <span className={`badge badge-${l.state}`}>{l.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export function RoadmapBody({ c }: { c: SiteContent }) {
  const p = c.pages.roadmap;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} lead={p.lead} photo="roadmap" />
      <section className="section">
        <div className="wrap narrow">
          <div className="grid">
            {p.phases.map((ph) => (
              <div key={ph.title} className="card">
                <div className="btn-row" style={{ alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <h3 className="h-md" style={{ margin: 0 }}>
                    {ph.title}
                  </h3>
                  <Badge c={c} state={ph.state as SiteState} />
                </div>
                <Paras text={ph.text} />
                <ul className="tags mt">
                  {ph.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap narrow">
          <SectionHead {...p.rulesHead} />
          <Checks items={p.rules} />
        </div>
      </section>
    </>
  );
}

export function AboutBody({ c }: { c: SiteContent }) {
  const p = c.pages.about;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} lead={p.lead} photo="districts" />
      <section className="section">
        <div className="wrap">
          <div className="split">
            <div>
              <SectionHead {...p.notHead} />
              <Checks items={p.not} cross />
            </div>
            <div>
              <p className="quote">
                <Md text={p.is} />
              </p>
              <p className="lead mt">
                <Md text={p.isLead} />
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <SectionHead {...p.missionHead} />
          <Cards items={p.mission} />
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <div className="split">
            <div>
              <SectionHead {...p.goldenHead} />
              <Checks items={p.golden} />
            </div>
            <div>
              <SectionHead {...p.moatHead} />
              <Table head={p.moatTable.head} rows={p.moatTable.rows} />
            </div>
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="wrap">
          <SectionHead {...p.countriesHead} />
          <ul className="tags">
            {p.countries.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <SectionHead {...p.visionHead} />
          <div className="grid g2">
            {p.vision.map((v) => (
              <div key={v} className="card">
                <p className="quote mb0" style={{ fontSize: '1.35rem' }}>
                  <Md text={v} />
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export function HelpBody({ c }: { c: SiteContent }) {
  const p = c.pages.help;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} lead={p.lead} photo="street" />
      <section className="section">
        <div className="wrap narrow">
          <div className="faq">
            {p.faq.map((q) => (
              <details key={q.q}>
                <summary>{q.q}</summary>
                <div className="a">
                  <Paras text={q.a} />
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export function TermsBody({ c }: { c: SiteContent }) {
  const p = c.pages.terms;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} lead={p.lead} />
      <section className="section">
        <div className="wrap">
          <div className="prose">
            <p className="muted">{p.version}</p>
            {p.sections.map((s) => (
              <div key={s.title}>
                <h2>{s.title}</h2>
                <Paras text={s.text} />
                {'list' in s && s.list ? (
                  <ul>
                    {s.list.map((i) => (
                      <li key={i}>
                        <Md text={i} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/** Numbers the privacy text quotes from the rules, so the page and the scheduler can never disagree. */
const PRIVACY_NUMBERS: Record<string, number> = { keepDays: SITE_STATS_RULES.keepDays, asked: BUSINESS_PLANS.keepAskedDays, ended: BUSINESS_PLANS.keepEndedDays, places: BUS_RULES.remembers };
const withNumbers = (text: string) => text.replace(/\{(\w+)\}/g, (match, name: string) => (name in PRIVACY_NUMBERS ? String(PRIVACY_NUMBERS[name]) : match));

export function PrivacyBody({ c }: { c: SiteContent }) {
  const p = c.pages.privacy;
  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} lead={p.lead} />
      <section className="section">
        <div className="wrap">
          <div className="prose">
            {p.sections.map((s) => (
              <div key={s.title} id={'id' in s ? s.id : undefined}>
                <h2>{s.title}</h2>
                <Paras text={withNumbers(s.text)} />
                {'list' in s && s.list ? (
                  <ul>
                    {s.list.map((i) => (
                      <li key={i}>
                        <Md text={withNumbers(i)} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

function usd(minor: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(minor / 100);
}
