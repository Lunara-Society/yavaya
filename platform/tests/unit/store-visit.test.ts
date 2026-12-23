import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { isShop, STORE_COOKIE } from '@/config/app-store';
import { middleware } from '@/middleware';

const visit = (path: string, { cookie = false, site = 'same-origin', headers = {} }: { cookie?: boolean; site?: string; headers?: Record<string, string> } = {}) =>
  middleware(new NextRequest(`https://yavaya.lat${path}`, { headers: { host: 'yavaya.lat', 'sec-fetch-dest': 'document', 'sec-fetch-site': site, ...(cookie ? { cookie: `${STORE_COOKIE}=1` } : {}), ...headers } }));
const closed = (response: Response) => (response.headers.get('x-middleware-rewrite') ?? '').endsWith('/fuera-de-la-app');
const told = (response: Response) => response.headers.get('x-middleware-request-x-yavaya-store');

describe("who comes from Google Play's app", () => {
  it('finds none of the shops for digital things, and everything else', () => {
    for (const path of ['/tokens', '/pricing', '/account/tokens', '/account/tokens?purchase=cancelled', '/roxi', '/roxi/connections', '/play']) expect(closed(visit(path, { cookie: true })), path).toBe(true);
    for (const path of ['/', '/mercadito', '/mercadito/abc', '/account', '/salud', '/yavayago', '/players']) expect(closed(visit(path, { cookie: true })), path).toBe(false);
    expect(isShop('/tokens-de-prueba')).toBe(false);
  });

  it('is known by the mark that the app puts, and stays known on the next pages', () => {
    const first = visit('/mercadito?tienda=google', { site: 'none' });
    expect(first.cookies.get(STORE_COOKIE)?.value).toBe('1');
    expect(told(first)).toBe('1');
    expect(closed(visit('/tokens?tienda=google', { site: 'none' }))).toBe(true);
    expect(told(visit('/mercadito', { cookie: true }))).toBe('1');
  });

  it('is nobody else: their own browser keeps its shops, and a header made up by it says nothing', () => {
    expect(closed(visit('/tokens'))).toBe(false);
    const own = visit('/tokens', { cookie: true, site: 'none' });
    expect(closed(own)).toBe(false);
    expect(own.cookies.get(STORE_COOKIE)?.value).toBe('');
    expect(told(visit('/mercadito', { headers: { 'x-yavaya-store': '1' } }))).toBeNull();
  });
});
