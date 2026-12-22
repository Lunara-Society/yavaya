import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cvHtml, quoteHtml, totalOf, type Quote } from './documents.ts';

const words = { doc: 'Presupuesto', for: 'Para', date: 'Fecha', total: 'Total', signature: 'Firma', days: 'Tarda', daysShow: (n: number) => `${n} días`, valid: 'Vale por', halfLine: (m: string) => `Mitad: ${m}` };
const quote: Quote = { id: 'q', you: 'Taller <b>Pérez</b> & hijos', trade: 'Electricista', phone: '8888', client: 'Ana', job: 'Instalación', items: [{ what: 'Mano de obra', amount: 3000 }, { what: 'Cable', amount: 1500 }], days: 2, valid: 15, half: true, notes: 'Sin lámparas\nCon factura', day: '22/12/2026' };

test('a quote adds up and shows names as they are written', () => {
  const html = quoteHtml(quote, (value) => `C$ ${value}`, words);
  assert.equal(totalOf(quote), 4500);
  assert.ok(html.includes('C$ 4500') && html.includes('Mitad: C$ 2250'));
  assert.ok(html.includes('Taller &lt;b&gt;Pérez&lt;/b&gt; &amp; hijos') && !html.includes('<b>Pérez'));
  assert.ok(html.includes('Sin lámparas<br>Con factura'));
});

test('a CV leaves out what was not answered', () => {
  const html = cvHtml({ name: 'Rosa', want: 'Cocinera', phone: '8888', town: 'Masaya', about: '', jobs: [], study: '', skills: ['Cocinar'], other: '', reference: '' }, { about: 'Sobre mí', jobs: 'Experiencia', study: 'Estudios', skills: 'Sé hacer', reference: 'Referencia' });
  assert.ok(html.includes('Sé hacer') && html.includes('<li>Cocinar</li>'));
  assert.ok(!html.includes('Experiencia') && !html.includes('Referencia'));
});
