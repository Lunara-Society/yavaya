// Every screen of the app, by its address (src/roxi/driver.ts): the rooms, all their tools, and some that start with something.
// Not the two that open the camera, nor the street, which has stopped the virtual phone: run.sh leaves them for the end.
import { isHere } from '../../src/hub/medical.ts';
import { ROOMS } from '../../src/hub/rooms.ts';

const rooms = Object.keys(ROOMS).map((district) => `/app/${district}`);
const seen = new Set(['film', 'read', 'street']);
const tools = Object.entries(ROOMS).flatMap(([district, { tools: own }]) => own.filter((tool) => !seen.has(tool) && seen.add(tool)).map((tool) => `/app/${district}/${tool}`));
const said = ['me duele la rodilla izquierda', 'cuando hay luna llena', 'mi papa se desmayo', 'vendo mi bici a 1500'].map((text) => `/app/mercado/ask?with=${encodeURIComponent(text)}`);
const doubts = ['Felicidades, su numero fue seleccionado como ganador. Reclame su premio en https://bit.ly/3xYz y deposite 500 de tramite', 'Sabemos donde vive. Si llama a la policia atengase a las consecuencias'].map((text) => `/app/barrio/trick?with=${encodeURIComponent(text)}`);
const aid = ['respira', 'respira:baby', 'ahoga', 'quema', 'convulsion', 'parto', 'ritmo'].map((topic) => `/app/salud/aid?with=${topic}`);
const letters = ['nombre', 'casa', 'letreros'].map((start) => `/app/aprender/letters?with=${start}`);
const sunrise = ['gente', 'los-mios', 'codigo'].map((page) => `/app/salud/sunrise?with=${page}`);
const vitals = ['presion:128/82', 'presion:190/112', 'fiebre:38.5'].map((start) => `/app/salud/vitals?with=${encodeURIComponent(start)}`);
const started = [`/app/mercado/bring?with=${encodeURIComponent('Vendo bicicleta de montaña aro 26. Poco uso. C$ 3,200')}`, '/mercadito/listo#t=Bicicleta+de+monta%C3%B1a&p=3200&c=sports', ...aid, ...letters, ...sunrise, ...vitals, '/app/movilidad/moto?with=chain', ...['tap', 'gas', 'flapper.4', 'washer.6', 'weigh', 'smell'].map((start) => `/app/hogar/inside?with=${start}`), '/app/hogar/works?with=4x5', '/app/hogar/furniture?with=table', '/app/hogar/furniture?with=shelf.120x180', '/app/salud/sheet?with=23', '/app/santuario/candle?with=mi%20abuela', '/app/mercado/ask', '/app/salud/safety'];
// EXPO_PUBLIC_MEDICAL=none visits the app made for Google Play. Finds "aid" in "/app/salud/aid?with=parto". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5C%2Fapp%5C%2F%5B%5E%2F%5D%2B%5C%2F%28%5B%5E%3F%5D%2B%29
const toolOf = (address) => /^\/app\/[^/]+\/([^?]+)/.exec(address)?.[1] ?? '';
console.log([...rooms, ...tools, ...started, ...said, ...doubts].filter((address) => isHere(toolOf(address))).join('\n'));
