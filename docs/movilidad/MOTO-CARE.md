# What "Tu moto al día" says, and where it comes from

The rules are in `app-next/src/moto/motoFacts.ts` (tested in `motoFacts.test.ts`), the sentences in `app-next/src/words/moto.ts`.
Every number was read in the owner's manual of each motorcycle, by eye, on 22 December 2026. They are where the app starts: the
rider can write their own over them, and the app says that the manual of their own motorcycle decides.

| Manual | Where |
|---|---|
| Honda XR150L, 2025 | https://motos.honda.com.ar/assets/uploads/models/XR150L%202025.pdf (plan: pages 48 and 49; before riding: 50; tyres: 58; oil: 65; chain: 57 and 76; numbers: 106) |
| Yamaha YBR125, 2013 | https://motomundohn.com/assets/taller/Manuales%20de%20Usuario/_250cc/4P2-F8199-S3%20YBR125ED%20MANUAL%20DE%20USUARIO.pdf (plan: 6-3 to 6-7; plug: 6-10; air filter: 6-13; brakes: 6-23 to 6-25; numbers: 8-1 and 8-2) |
| Yamaha FZ15, 2020 | https://cdn.yamahaumb.com/downloads/fz15v3-manual-propietario.pdf (plan: 7-2 to 7-5; tyres: 7-16; numbers: 9-1) |
| Bajaj Boxer BM150 | https://cdn.globalbajaj.com/-/media/Mexico/Documents/Boxer/Boxer-BM150/Manual-de-usuario-Boxer-BM-150.pdf (air: pages 2 and 22; oil: 21; plug and chain: 25 and 26; plan: 27 to 31) |

"Otra" has the shortest wait that any of the four gives for each part (a test keeps it so). Suzuki and others: no manual of the maker
in Spanish was found; an unofficial translation was not used.

## The waits, in kilometres

| | Honda XR | Yamaha YBR | Yamaha FZ | Bajaj Boxer |
|---|---|---|---|---|
| Chain: clean, tighten, oil | 1,000 | 500, and after washing or rain | 500, and after washing or rain | 500 |
| Oil, changed | 1,000, then every 4,000 or a year | 1,000, then every 3,000 | 1,000, then every 3,000 | 500 to 750, then every 5,000 |
| Brakes, looked at | 1,000, then every 4,000 or a year | 1,000, then every 3,000 | 1,000, then every 3,000 | 5,000; linings changed at 15,000 |
| Air filter | changed at 16,000, sooner with dust or damp | cleaned at 3,000, changed at 6,000 | looked at every 3,000, changed at 16,000 | cleaned at 5,000, changed at 15,000 |
| Spark plug | looked at every 4,000, changed at 8,000 | cleaned at 3,000, changed at 6,000 | looked at every 3,000, changed at 12,000 | looked at every 5,000, changed at 15,000 |
| Valves | 1,000, then every 4,000 | every 3,000 | 1,000, then every 3,000 | 500 to 750, then every 5,000 |
| Brake fluid | 2 years | 2 years | 2 years | 30,000 |
| Air in the tyres | once a month, cold (page 58) | before every ride | before every ride | not said |

The app asks for air once a month on all of them (Honda's sentence), and looks at the tyres in the check before riding.

## What is printed on their last pages

| | Honda XR | Yamaha YBR | Yamaha FZ | Bajaj Boxer |
|---|---|---|---|---|
| Oil | 1.0 l, 10W-30, JASO MA | 1.0 l, 10W-30 to 20W-50 (the app says 20W-50, for hot places), JASO MA | 1.0 l, 10W-40, JASO MA | 1.0 l, 20W-50, JASO MA2 |
| Air alone, front and back | 150 and 150 kPa, 22 and 22 pounds | 25 and 29 | 29 and 33 | 25 and 28 |
| Air with somebody or a load | 150 and 200 kPa, 22 and 29 | 29 and 33 | 29 and 33 | 25 and 32 |
| How far the chain moves | 20 to 30 mm; over 60, do not ride | 20 to 30 mm | 30 to 40 mm | 25 to 30 mm |
| Plug, and its gap | NGK CPR8EA-9, 0.8 to 0.9 mm | NGK CR6HSA, 0.6 to 0.7 mm | NGK CPR8EA-9, 0.8 to 0.9 mm | Champion PRZ9HC, 0.7 to 0.8 mm |
| Least tread | 3 mm | 1 mm | 1 mm | not said |

## The rest

- The steps of each job follow the same manuals. No petrol on the chain, and no oil on tyres or brakes: Honda, page 57. The look of the
  plug: Yamaha, 6-10 (light brown is right; another colour is for a mechanic to judge). Fluid of the brakes only from a sealed bottle,
  and it eats paint: Yamaha, 6-24.
- The look before riding is Honda's list (page 50), shortened to what is seen in half a minute, and the helmet.
- Helmet: worn properly, more than six times less risk of dying: https://who.int/es/news-room/fact-sheets/detail/road-traffic-injuries
- Why it matters here: riders were 27 % of the people killed on the roads of the Americas in 2023 (PAHO, 19 March 2026), and there are more
  than 5.8 million motorcycles in Guatemala, El Salvador, Honduras, Nicaragua and Costa Rica (Divergentes, 20 October 2025).
- Petrol is sold by the litre in Nicaragua (https://ine.gob.ni/wp-content/uploads/2022/04/RES_monitoreo.pdf), Costa Rica and Panama
  (https://telemetro.com/nacionales/gasolina-sube-y-diesel-baja-panama-revisa-los-nuevos-precios-provincia-n6101102), and by the gallon in
  Guatemala, El Salvador and Honduras (https://infobae.com/el-salvador/2026/09/17/cuanto-cuesta-cargar-combustible-en-centroamerica-precios-por-galon-en-cada-pais).
  The app never gives a price: it only uses what the rider paid.

## How it works

- **Kilometres**: the last reading, and since then what the rider says they ride in a week. A counter that is broken is no trouble: they are
  counted from the day it was written down, and the app says "más o menos".
- **Nobody remembers when**: that part is due today, and counted from there. A new motorcycle has its first service.
- **Reminders** are set on the phone for a hundred days, at 8 in the morning, never two within three days, and what comes round (the chain)
  is said again even if nobody writes down that it was done.
- **The 3D motorcycle** (`engine/motoShape.ts`, `motoScene.ts`, made with `engine/forge.ts`) is our own and of no brand: no logo, and no maker's
  shape. The brands are only named in words, to say whose numbers they are.
- Everything stays on the phone (`yavaya-motos.json`).
