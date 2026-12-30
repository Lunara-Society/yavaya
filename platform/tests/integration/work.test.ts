import { workSearch } from '@/server/domains/work/search';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { auditEvents, locations, users, workEmployers, workPosts } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import { grantRole } from '@/server/domains/access/authorize';
import { listNotifications } from '@/server/domains/notifications/service';
import {
  apply,
  closePost,
  decideApplication,
  employerInputSchema,
  employerReviewQueue,
  getEmployer,
  reviewEmployer,
  saveEmployer,
  expireWorkPosts,
  featurePost,
  getPost,
  listPosts,
  postInputSchema,
  profileInputSchema,
  publishPost,
  reportWork,
  resolveWorkTicket,
  saveProfile,
  workReviewQueue,
} from '@/server/domains/work/service';
import { getBalance, grantReward } from '@/server/domains/tokens/service';
import { WORK_RULES } from '@/config/business-rules';
import { resetTransactionalData } from '../helpers/database';

vi.mock('@/i18n/server', () => ({ getTranslator: async () => ({ locale: 'es' }) }));

const context = { networkHash: null, addressHash: 'work-test', deviceFingerprint: null, userAgent: 'vitest' };
let placeId: string;

async function member(name = 'Persona') {
  const { userId } = await register(
    db(),
    { email: `wk-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true },
    context,
  );
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  return userId;
}

const business = (overrides: Record<string, unknown> = {}) =>
  employerInputSchema.parse({
    kind: 'business',
    name: 'Ferretería El Sol',
    registration: 'J0310000012345',
    about: 'Ferretería familiar en el centro de León desde 1998. Contratamos vendedores y técnicos.',
    website: '',
    locationId: placeId,
    whatsapp: '+505 8888 3333',
    ...overrides,
  });

/** An employer a reviewer already approved: the state every post needs. */
async function verifiedEmployer(name = 'Ferretería') {
  const userId = await member(name);
  await db().transaction((tx) => saveEmployer(tx, { userId, input: business() }));
  await db().update(workEmployers).set({ status: 'approved' }).where(eq(workEmployers.userId, userId));
  return userId;
}

const job = (overrides: Record<string, unknown> = {}) =>
  postInputSchema.parse({
    kind: 'job',
    employment: 'full_time',
    field: 'technology',
    title: 'Técnico de soporte informático',
    description: 'Buscamos una persona para dar soporte a 30 computadoras de oficina, redes e impresoras. Horario de lunes a viernes.',
    requirements: 'Dos años de experiencia.',
    payText: 'C$18,000 al mes',
    companyName: 'Ferretería El Sol',
    locationId: placeId,
    placeMode: 'onsite',
    whatsapp: '+505 8888 2222',
    noFeePromise: true,
    ...overrides,
  });

const profile = (overrides: Record<string, unknown> = {}) =>
  profileInputSchema.parse({
    headline: 'Técnico en redes y soporte',
    about: 'Cinco años manteniendo redes de oficinas pequeñas y medianas en León y Chinandega.',
    fields: ['technology'],
    skills: 'Redes, Windows, impresoras',
    experienceYears: 5,
    portfolioLinks: [''],
    locationId: placeId,
    whatsapp: '+505 8888 3333',
    openToWork: true,
    ...overrides,
  });

beforeAll(async () => {
  const [place] = await db().select({ id: locations.id }).from(locations).where(eq(locations.level, 'city')).limit(1);
  placeId = place!.id;
});
beforeEach(async () => {
  await resetTransactionalData();
});
afterAll(async () => {
  await closeDb();
});

describe('posting without auctions', () => {
  it('requires the pay up front and the promise never to charge candidates', () => {
    expect(postInputSchema.safeParse({ ...job(), payText: '' }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...job(), noFeePromise: false }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...job(), kind: 'project', employment: 'full_time' }).success).toBe(false);
    expect(profileInputSchema.safeParse({ ...profile(), portfolioLinks: ['http://insecure.example'] }).success).toBe(false);
  });

  it('tells professionals in the field, once a day', async () => {
    const pro = await member('Carlos');
    await db().transaction((tx) => saveProfile(tx, { userId: pro, input: profile() }));
    const designer = await member('Diseñadora');
    await db().transaction((tx) => saveProfile(tx, { userId: designer, input: profile({ fields: ['design'] }) }));
    const employer = await verifiedEmployer('Ferretería');
    await db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job() }));
    await db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job({ title: 'Técnico de redes' }) }));
    expect((await listNotifications(db(), pro)).map((n) => n.titleKey)).toEqual(['notify.work.new_posts']);
    expect(await listNotifications(db(), designer)).toHaveLength(0);
    expect((await listPosts(db(), { locale: 'es', field: 'technology' })).items).toHaveLength(2);
  });
});

describe('applying', () => {
  it('needs a profile; the employer sees the candidate, shortlists, and the candidate gets the contact', async () => {
    const employer = await verifiedEmployer('Ferretería');
    const postId = await db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job() }));
    const candidate = await member('Carlos');
    await expect(db().transaction((tx) => apply(tx, { candidateUserId: candidate, postId, message: 'Me interesa mucho el puesto, tengo experiencia.' }))).rejects.toMatchObject({ messageKey: 'work.error.need_profile' });
    await db().transaction((tx) => saveProfile(tx, { userId: candidate, input: profile() }));
    const appId = await db().transaction((tx) => apply(tx, { candidateUserId: candidate, postId, message: 'Me interesa mucho el puesto, tengo experiencia.' }));
    await expect(db().transaction((tx) => apply(tx, { candidateUserId: employer, postId, message: 'Mi propia oferta, por probar.' }))).rejects.toMatchObject({ messageKey: 'work.error.need_profile' });
    expect((await listNotifications(db(), employer)).map((n) => n.titleKey)).toContain('notify.work.application');

    const asEmployer = await getPost(db(), { postId, viewerId: employer, viewerIsModerator: false, locale: 'es' });
    expect(asEmployer?.applications[0]).toMatchObject({ id: appId, whatsappE164: '+50588883333' });
    expect(asEmployer?.applications[0]?.candidate?.headline).toBe('Técnico en redes y soporte');
    expect((await getPost(db(), { postId, viewerId: candidate, viewerIsModerator: false, locale: 'es' }))?.employerWhatsapp).toBeNull();

    await db().transaction((tx) => decideApplication(tx, { employerUserId: employer, applicationId: appId, step: 'shortlist', note: null }));
    expect((await getPost(db(), { postId, viewerId: candidate, viewerIsModerator: false, locale: 'es' }))?.employerWhatsapp).toBe('+50588882222');
    await db().transaction((tx) => decideApplication(tx, { employerUserId: employer, applicationId: appId, step: 'hire', note: '¡Bienvenido!' }));
    expect((await listNotifications(db(), candidate)).map((n) => n.titleKey)).toEqual(expect.arrayContaining(['notify.work.application_shortlisted', 'notify.work.application_hired']));
  });

  it('closing a post tells everyone still waiting', async () => {
    const employer = await verifiedEmployer();
    const postId = await db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job() }));
    const candidate = await member();
    await db().transaction((tx) => saveProfile(tx, { userId: candidate, input: profile() }));
    await db().transaction((tx) => apply(tx, { candidateUserId: candidate, postId, message: 'Me interesa mucho el puesto, tengo experiencia.' }));
    await db().transaction((tx) => closePost(tx, { employerUserId: employer, postId, outcome: 'filled' }));
    expect((await listNotifications(db(), candidate)).map((n) => n.titleKey)).toContain('notify.work.post_closed');
  });

  it('expires old posts', async () => {
    const employer = await verifiedEmployer();
    const postId = await db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job() }));
    await db().update(workPosts).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(workPosts.id, postId));
    expect(await expireWorkPosts(db())).toEqual({ closed: 1 });
    expect((await listPosts(db(), { locale: 'es' })).items).toHaveLength(0);
  });
});

describe('reports', () => {
  it('lets a moderator remove a post that charges candidates', async () => {
    const employer = await verifiedEmployer();
    const postId = await db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job() }));
    const candidate = await member();
    await db().transaction((tx) => reportWork(tx, { reporterUserId: candidate, subject: 'post', subjectId: postId, category: 'scam', description: 'Piden C$500 por la capacitación.' }));
    const mod = await member('Moderadora');
    await db().transaction((tx) => grantRole(tx, { userId: mod, roleKey: 'moderator', grantedBy: null }));
    const [ticket] = await workReviewQueue(db(), { userId: mod, status: 'active' }, 'es');
    expect(ticket?.priority).toBe('high');
    await db().transaction((tx) => resolveWorkTicket(tx, { actor: { userId: mod, status: 'active' }, ticketId: ticket!.ticketId, decision: 'remove_post', note: 'Cobraba a los candidatos.' }));
    expect(await getPost(db(), { postId, viewerId: candidate, viewerIsModerator: false, locale: 'es' })).toBeNull();
    const audits = await db().select().from(auditEvents).where(and(eq(auditEvents.action, 'moderation.work_remove_post'), eq(auditEvents.subjectId, postId)));
    expect(audits).toHaveLength(1);
  });

  it('lets only a verified employer post, under the verified name', async () => {
    const userId = await member('Dueño');
    await expect(db().transaction((tx) => publishPost(tx, { employerUserId: userId, input: job() }))).rejects.toMatchObject({ messageKey: 'work.error.employer_needed' });
    await db().transaction((tx) => saveEmployer(tx, { userId, input: business() }));
    await expect(db().transaction((tx) => publishPost(tx, { employerUserId: userId, input: job() }))).rejects.toMatchObject({ messageKey: 'work.error.employer_pending' });

    const reviewer = await member('Revisora');
    await db().transaction((tx) => grantRole(tx, { userId: reviewer, roleKey: 'district_reviewer', grantedBy: null }));
    const queue = await employerReviewQueue(db(), { userId: reviewer, status: 'active' });
    expect(queue.map((e) => e.userId)).toContain(userId);
    await expect(db().transaction((tx) => reviewEmployer(tx, { actor: { userId: reviewer, status: 'active' }, employerUserId: userId, decision: 'reject', note: null }))).rejects.toMatchObject({ messageKey: 'work.error.review_note' });
    await db().transaction((tx) => reviewEmployer(tx, { actor: { userId: reviewer, status: 'active' }, employerUserId: userId, decision: 'approve', note: null }));
    expect((await listNotifications(db(), userId)).some((n) => n.titleKey === 'notify.work.employer_approved')).toBe(true);

    // A name typed into the post is ignored: a business posts as itself.
    const postId = await db().transaction((tx) => publishPost(tx, { employerUserId: userId, input: { ...job(), companyName: 'Banco Central' } as never }));
    const [post] = await db().select().from(workPosts).where(eq(workPosts.id, postId));
    expect(post!.companyName).toBe('Ferretería El Sol');
    const page = await listPosts(db(), { locale: 'es' });
    expect(page.items.find((p) => p.id === postId)?.employerVerified).toBe('business');
  });

  it('sends an employer back to review when who they are changes, but not for a new phone', async () => {
    const userId = await verifiedEmployer('Dueña');
    await db().transaction((tx) => saveEmployer(tx, { userId, input: business({ whatsapp: '+505 8888 4444' }) }));
    expect((await getEmployer(db(), userId))?.status).toBe('approved');
    const result = await db().transaction((tx) => saveEmployer(tx, { userId, input: business({ name: 'Banco Central de Nicaragua' }) }));
    expect(result.reReview).toBe(true);
    expect((await getEmployer(db(), userId))?.status).toBe('pending');
  });

  it('requires a registration number from a business, not from a person', () => {
    const raw = { kind: 'business', name: 'Ferretería El Sol', registration: '', about: 'Ferretería familiar en el centro de León desde 1998.', website: '', locationId: placeId, whatsapp: '+505 8888 3333' };
    expect(employerInputSchema.safeParse(raw).success).toBe(false);
    expect(employerInputSchema.safeParse({ ...raw, kind: 'person', name: 'María José López' }).success).toBe(true);
  });

  it('suspending an employer takes their offers down and tells waiting candidates', async () => {
    const employer = await verifiedEmployer();
    const postId = await db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job() }));
    const candidate = await member('Carlos');
    await db().transaction((tx) => saveProfile(tx, { userId: candidate, input: profile() }));
    await db().transaction((tx) => apply(tx, { candidateUserId: candidate, postId, message: 'Tengo cinco años de experiencia en soporte y redes.' }));
    const reviewer = await member('Revisora');
    await db().transaction((tx) => grantRole(tx, { userId: reviewer, roleKey: 'moderator', grantedBy: null }));
    await db().transaction((tx) => reviewEmployer(tx, { actor: { userId: reviewer, status: 'active' }, employerUserId: employer, decision: 'suspend', note: 'Pedía dinero a candidatos.' }));
    const [post] = await db().select().from(workPosts).where(eq(workPosts.id, postId));
    expect(post!.status).toBe('removed');
    expect((await listNotifications(db(), candidate)).some((n) => n.titleKey === 'notify.work.post_closed')).toBe(true);
    await expect(db().transaction((tx) => saveEmployer(tx, { userId: employer, input: business() }))).rejects.toMatchObject({ messageKey: 'work.error.employer_suspended' });
  });
});

async function giveTokens(userId: string, amount: number) {
  await db().transaction((tx) => grantReward(tx, { userId, ruleKey: 'test.tokens', amount, dedupeKey: crypto.randomUUID() }));
}

describe('what employers pay', () => {
  it('publishes free within the allowance, then charges per post, once per retried submission', async () => {
    const employer = await verifiedEmployer();
    for (let i = 0; i < WORK_RULES.freeOpenPosts; i += 1) {
      await db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job({ title: `Puesto número ${i + 1}` }) }));
    }
    await expect(
      db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job({ title: 'Uno más' }) })),
    ).rejects.toMatchObject({ code: 'insufficient_tokens' });

    await giveTokens(employer, 5);
    const postId = crypto.randomUUID();
    const first = await db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job({ title: 'Uno más' }), postId }));
    const retry = await db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job({ title: 'Uno más' }), postId }));
    expect(retry).toBe(first);
    expect(await getBalance(db(), employer)).toBe(2);
  });

  it('features a post first on the board, labelled, and never for someone else', async () => {
    const employer = await verifiedEmployer();
    const other = await verifiedEmployer('Panadería');
    const mine = await db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job({ title: 'Cajera' }) }));
    await db().transaction((tx) => publishPost(tx, { employerUserId: other, input: job({ title: 'Panadero' }) }));
    await giveTokens(employer, 3);
    await giveTokens(other, 3);

    await expect(
      db().transaction((tx) => featurePost(tx, { employerUserId: other, postId: mine, purchaseId: crypto.randomUUID() })),
    ).rejects.toMatchObject({ code: 'not_found' });
    await db().transaction((tx) => featurePost(tx, { employerUserId: employer, postId: mine, purchaseId: crypto.randomUUID() }));
    expect(await getBalance(db(), employer)).toBe(0);

    const { items } = await listPosts(db(), { locale: 'es' });
    expect(items[0]?.id).toBe(mine);
    expect(items[0]?.featured).toBe(true);
    expect(items[1]?.featured).toBe(false);
  });
});

describe('Trabajo board and application boundaries', () => {
  it('keeps filters across pages and searches requirements and employer names', async () => {
    const employer = await verifiedEmployer();
    await db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job({ requirements: 'Conocimientos de Kubernetes.' }) }));
    const search = workSearch({q: ' Kubernetes ', employment: 'full_time', kind: 'job'});
    expect(search.href(2,'all')).toBe('/work?q=Kubernetes&employment=full_time&place=all&page=2');
    expect(workSearch({q:['x','y'],field:'invalid',page:'-4'}).filters).toMatchObject({page:1,field:undefined,look:undefined});
    for (const [q, employment, count] of [['Kubernetes','full_time',1],['Ferretería','full_time',1],['Kubernetes','part_time',0]] as const) {
      expect((await listPosts(db(), {locale:'es', ...workSearch({q,employment}).filters})).items).toHaveLength(count);
    }
  });

  for (const outcome of ['expired','declined'] as const) {
    it('removes contact access when ' + outcome, async () => {
      const employer = await verifiedEmployer();
      const postId = await db().transaction((tx) => publishPost(tx, { employerUserId: employer, input: job() }));
      const candidate = await member('Carlos');
      await db().transaction((tx) => saveProfile(tx, { userId: candidate, input: profile() }));
      const submit = () => db().transaction((tx) => apply(tx, { candidateUserId: candidate, postId, message: 'Me interesa mucho el puesto, tengo experiencia.' }));
      const applicationId = await submit();
      const decide = (step: 'shortlist'|'decline'|'hire') => db().transaction((tx) => decideApplication(tx,{ employerUserId: employer, applicationId, step, note:null }));
      await decide('shortlist');
      const view = (viewerId:string) => getPost(db(), {postId,viewerId,viewerIsModerator:false,locale:'es'});
      expect((await view(candidate))?.employerWhatsapp).toBeTruthy();
      if (outcome === 'expired') {
        await db().update(workPosts).set({expiresAt:new Date(Date.now()-1000)}).where(eq(workPosts.id,postId));
        expect((await listPosts(db(),{locale:'es'})).items).toHaveLength(0);
        expect((await view(candidate))?.post.status).toBe('closed');
        await expect(submit()).rejects.toMatchObject({messageKey:'work.error.closed'});
        await expect(decide('hire')).rejects.toMatchObject({messageKey:'work.error.closed'});
      } else await decide('decline');
      expect((await view(candidate))?.employerWhatsapp).toBeNull();
      expect((await view(employer))?.applications[0]?.whatsappE164).toBeNull();
    });
  }
});

it('returns only public offer data through the filtered mobile feed', async () => {
  const employer = await verifiedEmployer();
  const postId = await db().transaction(tx => publishPost(tx, { employerUserId: employer, input: job() }));
  const detail = await getPost(db(), {postId, viewerId:null, viewerIsModerator:false, locale:'es'});
  expect(detail?.post).not.toHaveProperty('whatsappE164');
  expect(detail?.post).not.toHaveProperty('employerUserId');
  expect(detail?.employerWhatsapp).toBeNull();
  await db().update(workPosts).set({ featuredUntil: new Date(Date.now()+60000) }).where(eq(workPosts.id,postId));
  const { GET } = await import('@/app/api/mobile/v1/feed/[district]/route');
  const read = async (search: string) => {
    const response = await GET(new Request('https://example.com/api/mobile/v1/feed/work?' + search), { params: Promise.resolve({ district:'work' }) });
    expect(response.headers.get('cache-control')).toBe('no-store');
    return response.json();
  };
  const feed = await read('q=soporte&employment=job');
  expect(feed).toMatchObject({workSearch:1,items:[{id:postId,featured:true,verified:true,detail:'C$18,000 al mes'}]});
  expect(JSON.stringify(feed)).not.toMatch(/whatsapp|88882222|88883333/i);
  expect((await read('remote=1')).items).toEqual([]);
});

import { changeDesk, savedBoard, roxiMatches, checkSearches } from '@/server/domains/work/desk';
import { schedule, interviews, remindMeetings } from '@/server/domains/work/interviews';
import { withdrawApplication } from '@/server/domains/work/service';

describe('Personal workspace', () => {
  it('keeps offers private, explains matches and drops already applied, expired and own offers', async () => {
    const employer = await verifiedEmployer();
    const candidate = await member('Carlos');
    await db().transaction(tx => saveProfile(tx, { userId: candidate, input: profile() }));
    await db().transaction(tx => saveProfile(tx, { userId: employer, input: profile() }));
    const postId = await db().transaction(tx => publishPost(tx, { employerUserId: employer, input: job() }));
    const matches = () => roxiMatches(db(), candidate, 'es');
    expect(await matches()).toMatchObject([{ id: postId, reason: 'local', keyword: 'Redes' }]);
    expect(await roxiMatches(db(), employer, 'es')).toEqual([]);
    const bookmark = (enabled: boolean) => db().transaction(tx => changeDesk(tx, candidate, { action: 'bookmark', id: postId, enabled }));
    await bookmark(true);
    await bookmark(true);
    expect((await savedBoard(db(),candidate,'es')).saved).toHaveLength(1);
    expect((await savedBoard(db(),employer,'es')).saved).toHaveLength(0);
    await db().transaction(tx => apply(tx, { candidateUserId: candidate, postId, message:'Me interesa mucho el puesto, tengo experiencia.' }));
    expect(await matches()).toEqual([]);
    await db().update(workPosts).set({expiresAt:new Date(0)}).where(eq(workPosts.id,postId));
    await expect(bookmark(true)).rejects.toMatchObject({messageKey:'work.error.closed'});
    await bookmark(false);
    expect((await savedBoard(db(),candidate,'es')).saved).toHaveLength(0);
  });

  it('alerts before a CV exists, honors exact filters and deduplicates across devices and repeated ticks', async () => {
    const employer = await verifiedEmployer();
    const candidate = await member();
    const other = await member();
    const search = (userId: string, query: string) => db().transaction(tx => changeDesk(tx, userId, { action:'save', query, enabled: true }));
    await search(candidate, 'q=soporte&employment=full_time&page=3');
    await search(candidate, 'employment=full_time&q=soporte');
    await search(other, 'remote=1&q=soporte');
    const list = async () => (await savedBoard(db(),candidate,'es')).searches;
    const [first] = await list();
    expect(await list()).toHaveLength(1);
    expect(first?.href).toBe('/work?q=soporte&employment=full_time&place=all');
    const change = (userId:string, action: string) => db().transaction(tx => changeDesk(tx,userId,{ action,id:first!.id,enabled:false }));
    await change(other, 'forget');
    expect(await list()).toHaveLength(1);
    const now = Date.now();
    await db().transaction(tx => publishPost(tx, { employerUserId: employer, input:job(), now:new Date(now+1000) }));
    expect((await checkSearches(db(),new Date(now+90000))).sent).toBe(1);
    expect((await checkSearches(db(),new Date(now+95000))).sent).toBe(0);
    expect((await listNotifications(db(),candidate))[0]?.titleKey).toBe('notify.work.search');
    expect(await listNotifications(db(),other)).toHaveLength(0);
    await change(candidate, 'alerts');
    expect((await list())[0]?.alerts).toBe(false);
    await change(candidate, 'forget');
    expect(await list()).toHaveLength(0);
  });
});

describe('Interview invitation lifecycle', () => {
  it('checks shortlist and actor, replaces stale slots, confirms once and hides after withdrawal', async () => {
    const employer = await verifiedEmployer();
    const candidate = await member('Carlos');
    const stranger = await member();
    await db().transaction(tx => saveProfile(tx, { userId: candidate, input: profile() }));
    const postId = await db().transaction(tx => publishPost(tx, { employerUserId: employer, input: job() }));
    const applicationId = await db().transaction(tx => apply(tx, { candidateUserId: candidate, postId, message:'Me interesa mucho el puesto, tengo experiencia.' }));
    const at = Date.now() + 1800000;
    const act = (userId:string, action:string, revision='', time=at) => db().transaction(tx => schedule(tx,userId,{
      action, applicationId, revision, mode:'phone', startsAt:new Date(time).toISOString(), zone:'America/Managua' }));
    const read = async () => (await interviews(db(),candidate))[0]!;
    await expect(act(employer,'propose')).rejects.toMatchObject({ messageKey:'work.meet.unavailable' });
    await db().transaction(tx => decideApplication(tx, { employerUserId:employer, applicationId, step:'shortlist', note:null }));
    await expect(act(employer,'propose','',0)).rejects.toMatchObject({messageKey:'work.meet.invalid'});
    await expect(act(candidate,'propose')).rejects.toMatchObject({messageKey:'error.forbidden'});
    await act(employer,'propose');
    const first = await read();
    expect(await interviews(db(),stranger)).toHaveLength(0);
    await expect(act(stranger,'accept', first.revision)).rejects.toMatchObject({ messageKey:'error.not_found' });
    await act(candidate,'change',first.revision);
    await act(employer,'propose',(await read()).revision,at+1000);
    await expect(act(candidate,'accept',first.revision)).rejects.toMatchObject({messageKey:'work.meet.stale'});
    const current = await read();
    await act(candidate,'accept',current.revision);
    expect((await read()).status).toBe('accepted');
    await expect(act(candidate,'accept',current.revision)).rejects.toMatchObject({messageKey:'work.meet.stale'});
    expect(await db().transaction(tx => remindMeetings(tx))).toBe(2);
    expect(await db().transaction(tx => remindMeetings(tx))).toBe(0);
    await act(employer,'cancel',(await read()).revision);
    expect((await read()).status).toBe('cancelled');
    await db().transaction(tx => withdrawApplication(tx, {candidateUserId:candidate,applicationId}));
    expect(await interviews(db(),employer)).toHaveLength(0);
  });
});
