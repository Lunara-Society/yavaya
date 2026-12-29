import assert from 'node:assert/strict';
import test from 'node:test';
import { ROOMS } from '../hub/rooms.ts';
import { ASK, CUES } from '../words/ask.ts';
import { TOOLS } from '../words/hubs.ts';
import { districtOf, partIn, saleIn, thingIn, understand } from './askFacts.ts';
import { listen, sound } from './listen.ts';

// How people here write it, and what should come first. Misspelled on purpose where people misspell it.
const SAID: Record<string, readonly string[]> = {
  sell: ['vendo mi bici a 1500', 'quiero vender un celular', 'kiero bender mi moto', 'remato ropa de niño', 'vendo frijol rojo', 'Vendo casa en Masaya en 45000 dólares', 'necesito vender unas gallinas', 'ofrezco nacatamales los sábados', 'vendo 3 quintales de maíz', 'vendo zapatos número 38', 'como vendo algo aqui', 'quien compra maiz', '2 manzanas de tierra en venta'],
  shop: ['busco una refri barata', 'quiero comprar una moto', 'quién vende queso', 'dónde venden uniformes', 'busco cocina de gas', 'necesito una cama', 'donde consigo repuestos para lavadora', 'cuanto cuesta un celular'],
  wanted: ['avisame cuando vendan una guitarra', 'avísenme cuando haya un sofá'],
  mine: ['ya vendí la mesa', 'ver mis anuncios', 'borrar un anuncio'],
  fiado: ['doña Ana me debe 200', 'apuntar un fiado', 'cuanto me deben', 'le presté 500 a Juan', 'la libreta', 'juan me pagó un abono'],
  stall: ['mi pulpería', 'quiero mi código para pegar en el puesto', 'mi tienda'],
  present: ['un video de mi producto para mi estado de whatsapp', 'que Roxi presente mi producto', 'promocionar mis pasteles'],
  film: ['quiero filmar lo que vendo', 'grabar un video'],
  street: ['caminar por el mercado', 'pasear un rato'],
  bring: ['vi un anuncio en facebook y quiero traer al vendedor', 'invitar a quien vende en marketplace'],
  godparent: ['mi vecina no sabe usar el teléfono y quiere vender', 'ayudar a un vecino a vender'],
  alerts: ['quitar los avisos', 'notificaciones'],
  company: ['no quiero ir sola al hospital', 'nadie me acompaña a la cita', 'busco una enfermera para cuidar a mi mamá', 'me siento muy sola', 'voy sola al ospital', 'mi mamá necesita compañía', 'me operan el lunes', 'estoy solo y no tengo a nadie', 'alguien que me acompane'],
  sunrise: ['vivo sola', 'mi mamá vive sola y me preocupa', 'mi abuelo vive solo', 'quiero saber si mi mamá amaneció bien', 'que sepan que estoy bien', 'estar pendiente de mi papá', 'si me pasa algo nadie se entera', 'bibo solo'],
  sheet: ['me duele la rodilla', 'tengo dolor de cabeza', 'tengo fiebre y tos', 'que le digo al doctor', 'me duele mucho la espalda baja', 'tengo calentura', 'ando mareada', 'me siento mal', 'me duelen los pies'],
  read: ['leeme este papel', 'no sé leer', 'qué dice esta carta', 'no veo bien la letra', 'me llegó una carta en inglés', 'mi abuela no puede leer', 'leer la receta del doctor', 'traducir un papel', 'la letra es muy pequeña', 'no miro bien'],
  speak: ['no puedo hablar', 'mi mamá es sorda', 'perdí la voz'],
  care: ['recordarme tomar la pastilla', 'mis medicinas', 'se me olvida la insulina', 'medicna de la presión', 'pastiyas'],
  vitals: ['tengo la presión en 150 95', 'me salió la azúcar en 210', 'mi mamá tiene la presión alta', 'mi hijo tiene 39 de fiebre', 'satura 88', 'tengo diabetes', 'me dijeron que soy hipertensa', 'medirme la presión', 'precion arterial'],
  calm: ['tengo mucha ansiedad', 'no puedo dormir', 'estoy muy nerviosa', 'quiero relajarme', 'estoy triste', 'mucho estres'],
  aid: ['me quemé con aceite caliente', 'me picó un alacrán', 'me mordió un perro', 'mi mujer va a tener el bebé, rompió fuente', 'le dio corriente', 'me picaron unas abejas', 'primeros auxilios', 'le dio insolación', 'se le hinchó la cara'],
  emergency: ['necesito una ambulancia', 'no puede respirar', 'mi papá se desmayó', 'hay un incendio', 'me robaron el celular', 'mi marido me pega', 'me quiero morir', 'llamen a la policia', 'ambulansia', 'tengo un dolor en el pecho', 'le picó una culebra', 'emerjencia', 'está sangrando mucho'],
  trick: ['me llegó un mensaje raro', 'dicen que gané un premio', 'será verdad este mensaje', 'me piden un código', 'creo que es una estafa', 'me quieren estafar', 'un mensaje del banco', 'me escribió un número desconocido', 'me están extorsionando'],
  cuts: ['se fue la luz', 'no hay agua', 'cuándo vuelve la luz', 'apagón en mi barrio', 'no ay lus', 'no hay internet', 'me cortaron la luz'],
  furniture: ['quiero hacer una mesa de madera', 'necesito un estante para la cocina', 'como hago una banca'],
  works: ['cuántos bloques necesito para un cuarto', 'cuanto cemento lleva una pared', 'quiero construir un cuarto de 4 por 5', 'cuanta pintura ocupo'],
  measures: ['cuántas libras tiene un quintal', 'cuánto es una manzana en metros', 'convertir hectáreas'],
  moon: ['cuándo hay luna llena', 'luna tierna', 'cuándo sembrar el frijol', 'a qué hora anochece', 'cómo está la marea'],
  harvest: ['cuánto gasté en la cosecha', 'mi siembra de maíz'],
  price: ['a cuánto vendo las rosquillas', 'qué precio le pongo', 'poner precio a mis tortillas', 'cuánto gano por cada pan', 'cuanto cobro por un corte de pelo'],
  quote: ['hacer un presupuesto', 'una cotización para un cliente', 'proforma'],
  inside: ['huele a gas', 'el inodoro no deja de correr', 'gotea la llave', 'se me va el agua del inodoro', 'cómo cambio el empaque', 'cuánto gas me queda', 'la llave del baño gotea', 'el recibo del agua vino caro'],
  power: ['qué gasta tanta luz', 'el recibo de la luz vino muy caro', 'cómo ahorrar luz', 'cuánto gasta el aire acondicionado', 'creo que tengo una fuga de luz'],
  cv: ['quiero hacer mi hoja de vida', 'curriculum', 'hacer mi CV'],
  interview: ['tengo una entrevista mañana', 'tengo una entrevista de trabajo mañana', 'qué digo en la entrevista', 'me pueden pedir prueba de embarazo para un trabajo'],
  english: ['quiero aprender inglés', 'quiero hablar inglés', 'practicar inglés para un call center', 'cómo se pronuncia'],
  bridge: ['qué hora es en Madrid', 'cuándo llamar a mi familia', 'ke ora es en Miami'],
  gift: ['mandarle un regalo a mi mamá', 'quiero regalar flores', 'es el cumpleaños de mi hija'],
  moto: ['cuándo le cambio el aceite a la moto', 'cambio de aceite', 'la cadena de mi moto está floja', 'cuántas libras de aire lleva la llanta', 'mi moto no frena bien', 'cuánto gasta mi moto de gasolina', 'cuánto rinde mi moto', 'mantenimiento de la moto', 'mi moto no arranca', 'cuanto me cuesta cada kilometro', 'la candela de la moto', 'bujia'],
  trip: ['repartir la gasolina', 'cuánto pone cada quien', 'vamos de viaje a la playa'],
  pet: ['vacunas de mi perro', 'cuándo le toca la vacuna a mi gata', 'desparasitar al cachorro', 'una placa para el collar', 'carné de vacunas de mi mascota', 'antirrábica gratis', 'mi perrita tiene lombrices'],
  poster: ['se perdió mi perro', 'perdí a mi gata', 'se me escapó el perro', 'hacer un cartel'],
  candle: ['una vela para mi abuela', 'murió mi tío', 'quiero rezar', 'encender una bela'],
  rescue: ['me quiero ir de aquí', 'que me llamen para irme', 'un hombre me sigue', 'me siento incómoda en esta cita', 'tengo miedo'],
  safety: ['me estafaron', 'bloquear a alguien', 'borrar mi cuenta'],
  board: ['busco cuarto en alquiler', 'alquilo una casa', 'raid a Managua', 'busco apartamento'],
  room: ['busco trabajo', 'necesito trabajo de cocinera', 'busco chamba', 'necesito un plomero', 'adoptar un gatito', 'mandar un paquete a Granada', 'busco electricista', 'donar ropa', 'mi vaca está enferma'],
};

test('what people say leads to what helps, also when it is misspelled', () => {
  const wrong = Object.entries(SAID).flatMap(([id, lines]) => lines.map((line) => ({ line, id, got: understand(line)[0]?.id ?? 'nothing' }))).filter(({ id, got }) => got !== id);
  assert.deepEqual(wrong, []);
});

test('nothing said, nothing answered; and words nobody taught it are not forced into a tool', () => {
  assert.deepEqual(understand('   '), []);
  assert.deepEqual(understand('¿?'), []);
  assert.deepEqual(understand('asdfgh qwerty'), []);
});

test('what was already said is not asked again', () => {
  assert.deepEqual(understand('vendo mi bici a 1500')[0]!.screen, { kind: 'sell', fields: { title: 'Bici', price: '1500' } });
  assert.deepEqual(understand('busco una refri barata')[0]!.screen, { kind: 'shop', query: 'refri' });
  assert.deepEqual(understand('me duele la rodilla izquierda')[0]!.screen, { kind: 'tool', district: 'salud', tool: 'sheet', with: '23' });
  assert.deepEqual(understand('me duele la rodilla')[0]!.screen, { kind: 'tool', district: 'salud', tool: 'sheet' });
  assert.deepEqual(['huele a gas', 'cuánto gas me queda', 'el inodoro bota agua', 'gotea la llave'].map((said) => { const { screen } = understand(said)[0]!; return 'with' in screen ? screen.with : null; }), ['smell', 'weigh', 'toilet', 'tap']);
  assert.deepEqual(understand('un cuarto de 4 x 5')[0]!.screen, { kind: 'tool', district: 'hogar', tool: 'works', with: '4x5' });
  assert.deepEqual(understand('una vela para mi abuela Rosa')[0]!.screen, { kind: 'tool', district: 'santuario', tool: 'candle', with: 'mi abuela Rosa' });
});

test('the name and the price of what is sold are told apart', () => {
  assert.deepEqual(saleIn('Vendo terreno de 2 manzanas a 15000 dólares'), { title: 'Terreno de 2 manzanas', price: '15000' });
  assert.deepEqual(saleIn('vendo casa en Masaya'), { title: 'Casa en Masaya', price: '' });
  assert.deepEqual(saleIn('vendo 3 quintales de frijol a C$ 1,200'), { title: '3 quintales de frijol', price: '1200' });
  assert.deepEqual(saleIn('quiero vender mi casa y no sé el precio'), { title: 'Casa', price: '' });
  assert.equal(thingIn('¿Quién vende queso seco?'), 'queso seco');
});

test('the part that hurts is marked only when it is certain which one', () => {
  assert.deepEqual(partIn(listen('me duele la espalda baja')), { zone: 8, part: 'Espalda' });
  assert.deepEqual(partIn(listen('me duele la espalda')), { zone: null, part: 'Espalda' });
  assert.equal(partIn(listen('tengo fiebre')), null);
});

test('words are compared by how they sound', () => {
  [['vaca', 'baca'], ['hospital', 'ospital'], ['llave', 'yabe'], ['quiero', 'kiero'], ['zapato', 'sapato'], ['gente', 'jente'], ['comprar', 'conprar'], ['excelente', 'exelente']].forEach(([a, b]) => assert.equal(sound(a!), sound(b!), `${a} ${b}`));
  assert.notEqual(sound('pero'), sound('perro'));
  assert.notEqual(sound('noche'), sound('noce'));
});

test('everything it can lead to exists, and every example shown is understood', () => {
  Object.keys(CUES).forEach((id) => { const [kind, where] = id.split(':'); assert.ok(where ? ROOMS[where] && ['board', 'room'].includes(kind!) : TOOLS[id], id); });
  ASK.examples.forEach(({ said, district }) => assert.equal(districtOf(understand(said)[0]!), district, said));
});

test('home suggestions fit and lead to the advertised task from Mercadito', () => {
  for (const {said, district} of ASK.examples) {
    assert.ok(said.length <= 20);
    assert.equal(districtOf(understand(said, 'mercado')[0]!), district, said);
  }
  assert.deepEqual(understand('Busco una moto')[0]!.screen, {kind:'shop', query:'moto'});
  assert.deepEqual(understand('Vendo mi bici')[0]!.screen, {kind:'sell', fields:{title:'Bici'}});
  for (const said of ['Busco trabajo', 'Busco empleo', 'Busco chamba']) {
    assert.deepEqual(understand(said)[0]!.screen, {kind:'hub', district:'trabajo'});
  }
  assert.equal(understand('Hacer mi CV')[0]!.id,'cv');
  for (const said of ['Enviar un paquete', 'Necesito un envío', 'Necesito transporte']) {
    assert.deepEqual(understand(said)[0]!.screen, {kind:'hub', district:'yavayago'});
  }
});

test('a shopping request keeps the product, town and price words without the command', () => {
  for (const said of ['Busco una moto económica en Managua', 'Roxi, busco una moto económica en Managua']) {
    assert.deepEqual(understand(said)[0]?.screen, {kind:'shop', query:'moto económica en Managua'});
  }
  for (const said of ['Quiero comparar dos motos en Managua','Compará dos motos en Managua']) {
    assert.deepEqual(understand(said)[0]?.screen, {kind:'shop',query:'motos en Managua'});
  }
  assert.deepEqual(understand('Busco una moto en Managua por menos de US$1,500')[0]?.screen,
    {kind:'shop',query:'moto en Managua por menos de US$1,500'});
  assert.deepEqual(understand('Busco una refri hasta US$ 500')[0]?.screen,
    {kind:'shop',query:'refri hasta US$ 500'});
  assert.deepEqual(understand('Avisame si aparece una moto en Managua por menos de C$ 25,000')[0]?.screen,
    {kind:'tool',district:'mercado',tool:'wanted',with:'moto en Managua por menos de C$ 25,000'});
});

test('alert wording uses the existing editable Lo busco form, with just one offer and no automatic subscription', () => {
  const wanted={kind:'tool',district:'mercado',tool:'wanted',with:'moto en Managua'};
  for(const phrase of ['Avisame si hay una','Roxi, avisame si aparece una','Avísame cuando vendan una',
    '¿Me avisás si aparece una','Quiero una alerta de','Avisame cuando haya una']) {
    const hits=understand(phrase+' moto en Managua');
    assert.deepEqual(hits[0]?.screen,wanted,phrase);
    assert.equal(hits.filter(hit=>hit.id==='wanted').length,1);
  }
  for (const said of ['No me avises si aparece una moto','Ya no quiero una alerta de motos']) {
    assert.equal(understand(said)[0]?.id,'alerts');
    assert.equal(understand(said).some(hit=>hit.id==='wanted'),false);
  }
});

test('retired lessons and the Aprender board are absent from search, including near Aprender', () => {
  for (const query of ['clases de guitarra','quiero aprender a leer','memorizar palabras','el abecedario','aprender inglés','leeme este papel']) {
    for (const hit of understand(query,'aprender')) {
      assert.notEqual(districtOf(hit),'aprender',query);
      assert.ok(!['letters','cards'].includes(hit.id),query);
    }
  }
  assert.deepEqual(understand('practicar inglés para un call center')[0]?.screen,
    {kind:'tool',district:'trabajo',tool:'english'});
});
