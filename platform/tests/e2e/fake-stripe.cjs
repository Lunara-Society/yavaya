/**
 * Stands in for Stripe on this machine, to look at the card of "Planes para negocios" without one (docs/PLANS-BUSINESS.md). It is loaded
 * into the server that is being looked at, and never into the real one:
 *
 *   NODE_OPTIONS="--require $PWD/tests/e2e/fake-stripe.cjs" FAKE_STRIPE=/tmp/fake-stripe.json STRIPE_SECRET_KEY=sk_live_standin npx next start
 *
 * What it knows is in the file of FAKE_STRIPE, where the browser check writes that the card was registered or that a month was paid.
 */
const fs = require('node:fs');

const FILE = process.env.FAKE_STRIPE;
if (FILE) {
  const load = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return { sessions: {}, subs: {}, bills: {}, n: 0 }; } };
  const real = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input && input.url ? input.url : input));
    if (url.host !== 'api.stripe.com') return real(input, init);
    const [all, said, [, , what, id, , act]] = [load(), new URLSearchParams(String(init.body ?? '')), url.pathname.split('/')];
    const key = url.pathname.split('/')[4];
    let out;
    if (what === 'checkout' && !key) {
      const name = `cs_live_${Date.now()}${String((all.n += 1)).padStart(4, '0')}`;
      all.sessions[name] = { status: 'open', subscription: null, back: said.get('success_url'), note: said.get('custom_text[submit][message]') };
      out = { id: name, url: `${new URL(said.get('success_url')).origin}/planes?stripe=${name}` };
    } else if (what === 'checkout') {
      if (act === 'expire' || url.pathname.endsWith('/expire')) all.sessions[key].status = 'expired';
      out = { id: key, ...all.sessions[key], customer_details: { email: 'mirna@example.com' } };
    } else if (what === 'invoices') {
      const bill = all.bills[url.searchParams.get('subscription')];
      out = { data: bill ? [bill] : [] };
    } else {
      const sub = (all.subs[id] ??= { status: 'trialing', cancel_at_period_end: false });
      if (init.method === 'DELETE') sub.status = 'canceled';
      if (said.has('trial_end')) sub.trial_end = Number(said.get('trial_end'));
      if (said.has('cancel_at_period_end')) sub.cancel_at_period_end = said.get('cancel_at_period_end') === 'true';
      out = { id, ...sub };
    }
    fs.writeFileSync(FILE, JSON.stringify(all));
    return new Response(JSON.stringify(out), { status: 200, headers: { 'content-type': 'application/json' } });
  };
}
