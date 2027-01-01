import 'dotenv/config';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { closeDb, db } from '@/server/db/client';
import { locations, userProfiles, users, workEmployers } from '@/server/db/schema';
import { grantRole } from '@/server/domains/access/authorize';
import { lostFoundInputSchema, publishLostFound } from '@/server/domains/animals/lost-found';
import { applyAsRescuer, listingInputSchema as animalInput, publishAnimal, rescuerInputSchema, reviewRescuer } from '@/server/domains/animals/service';
import { boardInputSchema, createBoardPost } from '@/server/domains/boards/service';
import { createPost, postInputSchema as noteInput } from '@/server/domains/community/service';
import { addMenuItem, reviewStore, saveStore, setStoreOpen, STORE_PHOTO_PURPOSE, storeInputSchema } from '@/server/domains/go/service';
import { register } from '@/server/domains/identity/service';
import { storeImages } from '@/server/domains/media/service';
import { listingInputSchema } from '@/server/domains/mercadito/rules';
import { publishListing } from '@/server/domains/mercadito/service';
import { lightCandle } from '@/server/domains/sanctuary/candles';
import { churchInputSchema, devotionalInputSchema, publishDevotional, registerChurch, reviewChurch } from '@/server/domains/sanctuary/service';
import { createRequest, providerInputSchema, requestInputSchema, saveProvider } from '@/server/domains/services/service';
import { publishToday } from '@/server/domains/today/service';
import { DAY } from '@/server/domains/trade/rules';
import { tradeCommand } from '@/server/domains/trade/service';
import { employerInputSchema, postInputSchema as jobInput, publishPost, saveEmployer } from '@/server/domains/work/service';

/**
 * Something in every district, so that the pages are measured with what people put in them (run.sh, docs/LOOK.md). Until 1 January 2027
 * only empty pages had been looked at, and the small letters of the cards, a label that covered the prices and white words on white paper
 * were all where somebody had published something.
 *
 * In a LOCAL database only, with a picture store (tests/e2e/media-stand-in.cjs). The photos are our own drawings of things. Prints who can
 * sign in and the addresses.
 *
 *   npx tsx --conditions=react-server tests/look/examples.ts > /tmp/examples.json
 */
const PASSWORD = 'a-sufficiently-long-passphrase';
const PHONE = '+50588881234';

async function main() {
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? '')) throw new Error('examples only runs against a local database.');
  const [managua] = await db().select({ id: locations.id }).from(locations).where(eq(locations.code, 'ca.ni.mn.managua'));
  const locationId = managua!.id;
  const person = async (displayName: string) => {
    const email = `look-${crypto.randomUUID().slice(0, 8)}@example.com`;
    const { userId } = await register(db(), { email, password: PASSWORD, displayName, locale: 'es', acceptedTerms: true }, { networkHash: null, addressHash: `look-${crypto.randomUUID()}`, deviceFingerprint: null, userAgent: 'look' });
    const [{ yayId }] = (await db().update(users).set({ status: 'active', emailVerifiedAt: new Date() }).where(eq(users.id, userId)).returning({ yayId: users.yayId })) as [{ yayId: string }];
    const more = { locationId, whatsappE164: PHONE };
    await db().insert(userProfiles).values({ userId, ...more }).onConflictDoUpdate({ target: userProfiles.userId, set: more });
    return { userId, email, yayId };
  };
  const photos = async (ownerUserId: string, purpose: string, ...things: string[]) =>
    storeImages({ ownerUserId, purpose, files: await Promise.all(things.map((one) => sharp(`public/calle/cosas/${one}.webp`).resize(900, 900, { fit: 'contain', background: '#f3e6cf' }).flatten({ background: '#f3e6cf' }).jpeg().toBuffer())) });
  const [ana, rosa, julio, marta, shop, reviewer] = [await person('Ana Lucía Torres'), await person('Rosa Prado'), await person('Julio Mendoza'), await person('Marta Elena Ruiz'), await person('Ferretería El Sol'), await person('Revisora')];

  // Mercadito: a short title, a long one, one photo and several.
  const ad = async (seller: string, title: string, description: string, price: string, category: string, condition: string, things: string[]) => {
    const listingId = crypto.randomUUID();
    const images = await photos(seller, 'listing_photo', ...things);
    await db().transaction((tx) => publishListing(tx, { listingId, sellerUserId: seller, images, input: listingInputSchema.parse({ title, description, price, currency: 'NIO', category, condition, locationId }) }));
    return `/mercadito/${listingId}`;
  };
  const camera = await ad(rosa.userId, 'Cámara de rollo Canon AE-1', 'Funciona. Con correa y un rollo de regalo.', '4100', 'electronics', 'used', ['imagen', 'papeles']);
  const mine = await ad(ana.userId, 'Ollas de barro para frijoles', 'De San Juan de Oriente. Curadas y listas para usar.', '350', 'home', 'new', ['alcanza']);
  await ad(marta.userId, 'Maleta grande con ruedas, casi nueva, usada en un solo viaje a Costa Rica', 'Tiene un rayón pequeño.', '1900', 'fashion', 'like_new', ['lista']);

  // Servicios: a provider, something that hurries and something that does not.
  await db().transaction((tx) => saveProvider(tx, { userId: julio.userId, input: providerInputSchema.parse({ headline: 'Techos y plomería, 20 años de oficio', bio: 'Reparo techos de teja y lámina, goteras y tuberías. Atiendo emergencias de noche.', categories: ['home_repairs'], locationId, whatsapp: PHONE, licenceClaim: '' }) }));
  const ask = (by: string, title: string, body: string, urgent: boolean) => db().transaction((tx) => createRequest(tx, { requesterUserId: by, input: requestInputSchema.parse({ category: 'home_repairs', title, body, locationId, urgent, anonymous: false }) }));
  const roof = await ask(ana.userId, 'Se me gotea el techo', 'Está lloviendo fuerte y entra agua por el techo de la cocina. Necesito a alguien hoy.', true);
  await ask(marta.userId, 'Pintar dos cuartos', 'Son dos cuartos de tres por cuatro. Yo pongo la pintura.', false);

  // Trabajo: from an employer that was checked.
  await db().transaction((tx) => saveEmployer(tx, { userId: shop.userId, input: employerInputSchema.parse({ kind: 'business', name: 'Ferretería El Sol', registration: 'J0310000012345', about: 'Ferretería familiar en el centro de León desde 1998. Contratamos vendedores y técnicos.', website: '', locationId, whatsapp: PHONE }) }));
  await db().update(workEmployers).set({ status: 'approved' }).where(eq(workEmployers.userId, shop.userId));
  const job = await db().transaction((tx) => publishPost(tx, { employerUserId: shop.userId, input: jobInput.parse({ kind: 'job', employment: 'full_time', field: 'technology', title: 'Técnico de soporte para oficina', description: 'Buscamos una persona para dar soporte a 30 computadoras, redes e impresoras. Horario de lunes a viernes.', requirements: 'Dos años de experiencia.', payText: 'C$18,000 al mes', companyName: 'Ferretería El Sol', locationId, placeMode: 'onsite', whatsapp: PHONE, noFeePromise: true }) }));

  // Comunidad, Hogar, and what is for today.
  const note = await db().transaction((tx) => createPost(tx, { authorUserId: marta.userId, input: noteInput.parse({ kind: 'help_request', title: 'Necesito ayuda para mudarme', body: 'El sábado por la mañana, dos horas, tengo que bajar muebles de un segundo piso.', locationId, anonymous: false }) }));
  const house = async (by: string, title: string, priceText: string, kind: string, things: string[]) => {
    const images = things.length ? await photos(by, 'board_photo', ...things) : [];
    return db().transaction((tx) => createBoardPost(tx, { authorUserId: by, images, input: boardInputSchema.parse({ district: 'hogar', subdistrict: 'rentals', kind, title, body: 'Con patio, agua todo el día y cerca de la parada de buses.', priceText, locationId }) }));
  };
  const rent = await house(rosa.userId, 'Casa de dos cuartos en alquiler', 'C$5,500 al mes', 'offer', ['llego']);
  await house(julio.userId, 'Busco un cuarto para una persona', 'Hasta C$2,000 al mes', 'request', []);
  const until = new Date(Date.now() + 3 * 3_600_000);
  await db().transaction((tx) => publishToday(tx, rosa.userId, { kind: 'work', title: 'Cargar una mudanza', amountMinor: 40_000, untilAt: until, locationId }));
  await db().transaction((tx) => publishToday(tx, marta.userId, { kind: 'food', title: 'Nacatamales, quedan 12', amountMinor: 8_000, untilAt: until, locationId }));

  // Animales: one that looks for a home and one that is lost.
  await db().transaction((tx) => applyAsRescuer(tx, { userId: marta.userId, input: rescuerInputSchema.parse({ kind: 'organisation', name: 'Rescate Patitas', about: 'Rescatamos perros y gatos de la calle desde 2019. Los esterilizamos y vacunamos antes de darlos en adopción.', locationId, whatsapp: PHONE }) }));
  await db().transaction((tx) => grantRole(tx, { userId: reviewer.userId, roleKey: 'district_reviewer', grantedBy: null }));
  await db().transaction((tx) => reviewRescuer(tx, { actor: { userId: reviewer.userId, status: 'active' }, rescuerUserId: marta.userId, decision: 'approve', note: null }));
  const dog = await photos(marta.userId, 'animal_photo', 'hoy').then((images) => db().transaction((tx) => publishAnimal(tx, { rescuerUserId: marta.userId, images, input: animalInput.parse({ species: 'dog', name: 'Canela', sex: 'female', size: 'medium', ageMonths: 18, sterilised: true, vaccinated: false, dewormed: true, healthNotes: '', temperament: 'Tranquila, se lleva bien con niños.', description: 'La encontramos en el mercado, muy flaca. Hoy está sana y busca una familia que la quiera.', locationId }) })));
  const lost = await photos(ana.userId, 'animal_photo', 'guias').then((images) => db().transaction((tx) => publishLostFound(tx, { authorUserId: ana.userId, images, input: lostFoundInputSchema.parse({ kind: 'lost', species: 'dog', name: 'Toby', description: 'Perro café con collar rojo. Se asustó con los cohetes y salió corriendo.', locationId, seenOn: new Date().toISOString().slice(0, 10), whatsapp: PHONE }) })));

  // Santuario: a church that was checked, with its hours and its word for today; somebody who asks for prayer, and a candle that burns.
  await db().transaction((tx) => grantRole(tx, { userId: reviewer.userId, roleKey: 'moderator', grantedBy: null }));
  const church = await db().transaction((tx) => registerChurch(tx, { ownerUserId: ana.userId, services: [{ weekday: 0, startTime: '09:00', title: 'Culto dominical' }, { weekday: 3, startTime: '19:00', title: 'Oración de miércoles' }], input: churchInputSchema.parse({ name: 'Iglesia Luz del Valle', denomination: 'Evangélica', description: 'Una congregación pequeña y familiar. Todos son bienvenidos a nuestros cultos.', locationId, address: 'Del parque central, dos cuadras al norte', whatsapp: PHONE, streamUrl: 'https://www.youtube.com/@luzdelvalle' }) }));
  await db().transaction((tx) => reviewChurch(tx, { actor: { userId: reviewer.userId, status: 'active' }, churchId: church, decision: 'approve', note: null }));
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Managua' }).format(new Date());
  const word = await db().transaction((tx) => publishDevotional(tx, { actorUserId: ana.userId, churchId: church, input: devotionalInputSchema.parse({ forDate: today, title: 'El Señor es mi pastor', scripture: 'Salmo 23:1-4', body: 'Hoy recordamos que no caminamos solos. Que este día encuentres descanso y fuerza.' }) }));
  await db().transaction((tx) => createPost(tx, { authorUserId: rosa.userId, input: noteInput.parse({ kind: 'prayer', title: 'Oren por mi mamá', body: 'La operan el lunes. Les pido una oración por ella y por los doctores.', locationId: null, anonymous: false }) }));
  const { id: candle } = await db().transaction((tx) => lightCandle(tx, { userId: ana.userId, forName: 'Mamá', intention: 'Por su salud', anonymous: false }));

  // YavayaGo: a place that is open, with a photo and its dishes, and one that is closed and has neither.
  const place = async (owner: string, name: string, about: string, thing: string | null, dishes: ReadonlyArray<readonly [string, string, string, number]>) => {
    const [photo] = thing ? await photos(owner, STORE_PHOTO_PURPOSE, thing) : [];
    const input = storeInputSchema.parse({ name, category: 'food', about, locationId, address: 'Del parque central, media cuadra al sur', latitude: 12.1364, longitude: -86.2514, whatsapp: PHONE, hours: 'Lunes a sábado, 10 am a 8 pm', deliveryFee: '30', minimumOrder: '100', prepMinutes: 20 });
    const storeId = await db().transaction((tx) => saveStore(tx, { userId: owner, input, photo: photo ?? null }));
    await db().transaction((tx) => reviewStore(tx, { actor: { userId: reviewer.userId, status: 'active' }, storeId, decision: 'approve', note: null }));
    for (const [section, dish, description, price] of dishes) await db().transaction((tx) => addMenuItem(tx, { userId: owner, input: { section, name: dish, description, price } }));
    await db().transaction((tx) => setStoreOpen(tx, { userId: owner, open: dishes.length > 0 }));
    return `/yavayago/stores/${storeId}`;
  };
  const open = await place(rosa.userId, 'Comedor Doña Rosa', 'Comida casera: gallo pinto, sopas y refrescos naturales.', 'alcanza', [['Platos', 'Gallo pinto con queso', 'Con crema y tortilla.', 9_000], ['Platos', 'Sopa de mondongo', '', 16_000], ['Refrescos', 'Cacao con leche', 'Vaso grande.', 4_500]]);
  const shut = await place(marta.userId, 'Pulpería La Esquina', 'Lo de todos los días, cerca de tu casa.', null, []);

  // Lo Busco: Ana asks and two neighbours offer.
  const wanted = { id: crypto.randomUUID(), action: 'publish', title: 'Refrigeradora de dos puertas', details: 'Usada, que enfríe bien. La paso a traer.', locationId, category: 'home', currency: 'NIO', budget: '9,000', days: 7 };
  await tradeCommand(ana.userId, wanted);
  for (const [by, price] of [[rosa.userId, '7,800'], [julio.userId, '8,400']] as const)
    await tradeCommand(by, { action: 'quote', id: crypto.randomUUID(), requestId: wanted.id, title: wanted.title, days: 7, currency: 'NIO', delivery: new Date(Date.now() + 5 * DAY).toISOString().slice(0, 10), description: 'Con un mes de garantía.', lines: [{ name: 'Refrigeradora', kind: 'product', quantity: 1, price }, { name: 'Transporte', kind: 'labor', quantity: 1, price: '350' }] });

  const pages = ['/yavayago', open, shut, '/mercadito', camera, '/services', `/services/providers/${julio.yayId}`, '/work', `/work/posts/${job}`, '/hogar', `/hogar/${rent}`, '/animals', `/animals/${dog}`, '/animals/lost', `/animals/lost/${lost}`, '/hoy', `/members/${rosa.yayId}`, `/members/${rosa.yayId}/tarjeta`, '/sanctuary', `/sanctuary/churches/${church}`, `/sanctuary/words/${word}`, `/sanctuary/vela/${candle}`];
  const signedIn = [`/services/requests/${roof}`, '/community', `/community/${note}`, mine, `${mine}/edit`, '/mercadito/mine', '/services/mine', '/mi-negocio', '/lo-busco', '/cotizaciones', '/mi-negocio/resultados', '/notifications', '/account', '/roxi/hoy', '/sanctuary/prayer', '/sanctuary/vela', '/sanctuary/register', '/sanctuary/manage', `/sanctuary/manage/${church}`];
  console.log(JSON.stringify({ member: `${ana.email}:${PASSWORD}`, pages, signedIn }));
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => closeDb());
