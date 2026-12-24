# Visits from Google Play's app

The app that Google Play gives out sells nothing digital, and may not lead people to buy it elsewhere
(<https://support.google.com/googleplay/android-developer/answer/9858738>). It does open pages of this site, and the site sells tokens,
Roxi's plans and credits, and the gems of Yavaya Play.

- That app adds `?tienda=google` to every page it opens (`app-next/src/links/page.ts`). The middleware remembers it for two hours
  (`yv_tienda`), and forgets it when the person opens the site by themselves in their browser.
- For such a visit `/tokens`, `/pricing`, `/account/tokens`, `/roxi…` and `/play…` show "Esta página no está en la app", their links are not
  drawn, and the four checkouts refuse (`server/store-visit.ts`). The page does not say where else to buy: that is not allowed either.
- Tokens that somebody has can still be used in the app (renewing a listing). Physical goods, services and rides are not concerned.
- **Nothing financial either.** The app declares to Google that it has no financial features (`docs/PLAY-FORMS.md`, 8). So for such a visit `/account/invite`
  (tokens for bringing a friend: "rewards, points … and other incentives") is closed too, and `/community/about` leaves out the section about raising
  money ("crowdfunding"), which does not exist yet.
- A new shop for something digital goes into `SHOPS`, and anything on Google's list of financial features into `FINANCIAL` (`config/app-store.ts`). The shop's
  checkout calls `refuseSaleInStoreApp()`.

Tests: `tests/unit/store-visit.test.ts`, `tests/e2e/store-visit.cjs`.
