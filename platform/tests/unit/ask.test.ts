import { describe, expect, it } from 'vitest';
import { SERVICE_CATEGORY_KEYS } from '@/config/services';
import { whereTo } from '@/ui/plaza/ask';

/** The box of the home page (ui/plaza/ask.ts): whatever somebody writes there leads to a place that has an answer. */
const to = (said: string, talk = true) => decodeURIComponent(whereTo(said, { talk }));

describe('the box of the home page', () => {
  it('looks for a thing in Mercadito', () => {
    for (const thing of ['bicicleta', 'llantas', 'celular samsung', 'cama matrimonial', 'iPhone 12', 'silla de ruedas', 'tomate', 'zapatos']) expect(to(thing)).toBe(`/mercadito?q=${thing}`);
    expect(to('Busco una bicicleta')).toBe('/mercadito?q=bicicleta');
    expect(to('comprar zapatos')).toBe('/mercadito?q=zapatos');
  });

  it('sends whoever needs somebody to Servicios, already at that kind of help', () => {
    expect(to('plomero')).toBe('/services?cat=home_repairs');
    expect(to('Necesito un electricista')).toBe('/services?cat=home_repairs');
    expect(to('una niñera')).toBe('/mercadito?q=una niñera'); // Not said as something they look for: the article alone is left as it is.
    expect(to('niñera')).toBe('/services?cat=children_lessons');
    expect(to('busco un mecánico')).toBe('/services?cat=vehicles');
    expect(to('albañil en Masaya')).toBe('/services?cat=home_repairs');
    const kinds = ['plomero', 'jardinero', 'mecanico', 'tutor', 'abogada', 'barbero', 'fotografo'].map((trade) => to(trade).split('=')[1]);
    for (const kind of kinds) expect(SERVICE_CATEGORY_KEYS).toContain(kind);
  });

  it('knows a job, a bus, a house and a lost dog', () => {
    expect(to('trabajo')).toBe('/work');
    expect(to('trabajo de cocinera')).toBe('/work?q=cocinera');
    expect(to('busco empleo')).toBe('/work');
    expect(to('bus')).toBe('/bus');
    expect(to('taxi')).toBe('/movilidad');
    expect(to('perro')).toBe('/animals');
    expect(to('farmacia')).toBe('/salud?q=farmacia');
    expect(to('cuarto barato')).toBe('/hogar?q=cuarto barato');
    expect(to('clases')).toBe('/aprender?q=clases');
  });

  it('knows what a few words say together, and the pages of Yavaya itself', () => {
    expect(to('comida a domicilio')).toBe('/yavayago');
    expect(to('comida para perro')).toBe('/mercadito?q=comida para perro');
    expect(to('clases de inglés')).toBe('/aprender?q=clases de ingles');
    expect(to('taxi al aeropuerto')).toBe('/movilidad');
    expect(to('iglesia')).toBe('/sanctuary');
    for (const said of ['publicar', 'cómo publico', '¿Cómo publico?', 'quiero poner un anuncio']) expect(to(said), said).toBe('/publicar');
    for (const said of ['borrar mi cuenta', 'quiero eliminar mi cuenta', '¿cómo borro mi cuenta?', 'delete my account']) expect(to(said), said).toBe('/account/delete');
  });

  it('gives Roxi what is said to somebody, and after the # so that no server is told', () => {
    for (const said of ['¿es estafa?', 'me deportaron y no tengo cédula', 'hola', 'ayuda', 'dinero', 'necesito dinero', '¿cuánto me toca de aguinaldo?', 'quiero vender mi moto']) expect(to(said)).toBe(`/roxi/chat#di=${said}`);
  });

  it('never leads to her where her pages do not exist', () => {
    for (const said of ['¿es estafa?', 'hola', 'necesito dinero', 'me deportaron y no tengo cédula']) expect(to(said, false)).toMatch(/^\/mercadito\?q=/);
    expect(to('plomero', false)).toBe('/services?cat=home_repairs');
  });

  it('is only the home page when nothing is said, and cannot be made to leave the site', () => {
    for (const nothing of ['', '   ', '?', '¿?']) expect(to(nothing)).toBe('/');
    for (const odd of ['https://example.com', '//example.com', '/\\example.com', 'javascript:alert(1)']) expect(whereTo(odd, { talk: true })).toMatch(/^\/(mercadito|roxi)/);
    expect(whereTo('a'.repeat(5000), { talk: true }).length).toBeLessThan(200);
  });
});
