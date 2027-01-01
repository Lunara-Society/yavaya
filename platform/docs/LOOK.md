# "La plaza": how Yavaya looks

Yavaya is the plaza of a town in Central America, by daylight: a street of fifteen painted houses, each with its board,
its door and its things outside. Whoever arrives sees one question, "¿Qué necesitas hoy?", one box to answer it, and the
street. It is what the words say too (docs/VOICE.md: "La plaza de Centroamérica").

**Why.** On 31 December 2026 the owner looked at how a search engine described Yavaya and said that words such as "digital"
and "AI" make people uncomfortable, that he wanted "something much better", and that "the visual interface needs a massive
update". Until then the site was a night of black, gold and lit colours. That says *machine* and *luxury*; people who sell
tamales, look for a plumber or are afraid of being cheated have to feel that the place is theirs.

**To go back:** Admin → Diseño del sitio → "La plaza". Off, the site is at once as it was before (`look.plaza`,
`SITE_LOOK_RULES.plaza`, on by default). Every rule of the new look begins at `html[data-look="plaza"]`, and a test keeps it so.

## The standard

These are measured, not felt. `tests/unit/plaza.test.ts` checks the first group in every run, and
`tests/look/standard.cjs` opens the real pages and measures the second one. Both run in the automatic checks: every open page
on a telephone by day, one of each kind by night and on a computer, and 29 with something in them, as a visitor and as a member
(`tests/look/run.sh`, `tests/look/examples.ts`). An empty page hides what is wrong with a card: until 1 January 2027 only empty
ones had been looked at, and the small letters, a label over the prices and white words on white paper were all where somebody
had published something.

| What | How much | Why |
| --- | --- | --- |
| Letters against their paper, also on boards, walls and pictures, by day and by night | 4.5 to 1 at least; 3 to 1 from 24 px; 7 to 1 for the main text | A cheap screen in the sun |
| Smallest letters | 13 px; what is read, 16 px or more | Whoever reads slowly or sees little |
| What a thumb touches | 44 px high at least on a telephone | Older hands, a moving bus |
| Width | Nothing wider than the screen, from 390 px | |
| Spaced capitals, glass, glows | None | They are the signs of a machine, and the capitals are the hardest to read |
| Movement without end | None. What moves is moved by whoever looks | docs/DESIGN-SYSTEM.md, "Motion with a reason" |
| The wall that opens a district, on a telephone | Under 60 KB | Prepaid data |
| Words | No "digital", "IA", "plataforma", "ecosistema" (`tests/unit/plain-words.test.ts`) | docs/VOICE.md |
| The first screen | One question, one main button | |

And what cannot be measured is asked of every new page:

1. Would somebody who has never used an app know what to do here in five seconds?
2. Is there one thing to do next, and is it the largest?
3. Does anything on it say something that is not true today?

## The pieces

- **Light.** The sun is at the upper left, in the pictures and in the CSS: every shadow falls to the lower right. Nothing
  glows by itself.
- **Paper.** White for the page; cream (`--surface-2`) for whatever speaks to somebody; white with an edge for whatever they
  open. No shades from one colour to another.
- **Paint.** Mango `#f7b32b` with a thick lower edge is the main button, everywhere; añil `#1c4f9c` is a link. Inside a
  district both are the paint of its board (`HOUSES` in `ui/plaza/houses.ts`). "Entrar" and "Vender" are always mango.
- **Letters.** Calistoga for titles and boards: it was drawn after the painted signs of shops (SIL Open Font License,
  `public/fonts/LICENSE-calistoga.txt`). It has one weight, and the browser is told not to invent others. Jakarta for
  everything else, as before. The name YAVAYA keeps its own letters: a 2 KB file has only the ones of its name.
- **Pictures.** Made by us (`tools/calle/README.md`), and the foot of every page says that they are not places nor adverts.
  Pictures with people are not used to say who is here: nobody is invented.

### The frame (`ui/plaza/frame.tsx`)

A header with the name, "Entrar" and "Menú", which says what it is. The menu has everything: the account, the fifteen
districts, the everyday tools, Yavaya's own pages, the place, the language and "De día / De noche". Under the thumb: Inicio,
Distritos, **Vender**, Confianza (Mirador or the panel for whoever has them) and the account. At the foot, the whole street.

### The home page (`ui/plaza/home.tsx`)

1. The greeting of the hour, the question and one box. What is written goes where there is an answer (`ui/plaza/ask.ts`):
   a trade to Servicios, a job to Trabajo, a thing to Mercadito, a sentence to Roxi. It is decided on their telephone and
   what goes to Roxi goes after the "#", so no server keeps it. Without JavaScript the box still works (`/buscar`).
2. The street. The scroll itself opens each door as it passes; with the hand still, nothing moves.
3. "Para el día a día": what anybody can do here on an ordinary day, each with an object.
4. Roxi at her window, in her approved portrait. It says that she is a program and not a person.
5. The fifteen districts as pieces of wall, trust, and the plans for businesses.

### A district's page

It opens with its own wall and what stands beside its door in the street, and under it the words and the first step, on
white (`ui/plaza/wall.tsx`, `pages.css`). Where the title said only the district's name, the board is the title: the `h1`
is still there for whoever listens to the page. The wall gives its place to the answer of a search,
and stays for whoever comes by a link that Facebook, an advert or our own app wrote on (`ui/site/front-page.ts`).

### What just happened

One message at a time, at the end of the page and before the street, on a slip of paper ("Lo último"). It used to float over the
page with a green dot and covered prices. Its place is kept whether there is a message or not, so nothing jumps.

### A member's own page

It keeps the colours that its owner chose, and everything put inside takes them (`.idp` in `pages.css`).

### Prices

With the sign that people write at home: C$5,200, Q 100, L 200, ₡5,000, B/. 40, US$40 (`formatPrice`). Never the code of a bank
("NIO 5,200"), and never a bare "$", which would be pesos for some and dollars for others.

### By night

Whoever chose dark colours sees the same street with its lamps on. Nobody is shown it without asking: with nothing chosen,
the site is by day. Santuario has no night.

## Measuring it

```bash
npx vitest run tests/unit/plaza.test.ts tests/unit/ask.test.ts
BASE=http://localhost:3000 node tests/look/standard.cjs                # every open page, telephone, by day
BASE=… node tests/look/standard.cjs --night --wide /mercadito /work    # some of them, by night, on a computer
STATE=session.json BASE=… node tests/look/standard.cjs /account        # as somebody who signed in
```

## Before and after

The first time somebody opens a page, on a simple telephone with a slow connection (1.6 Mbit/s, 150 ms, a processor four
times slower; the middle of three tries, on a build, 31 December 2026). "Seen" is when the largest thing of the first screen
is there.

| Page | Before | Now |
| --- | --- | --- |
| Home | 1,021 KB, seen at 1.5 s | 662 KB, 1.5 s |
| Mercadito | 411 KB, 2.2 s | 352 KB, 1.3 s |
| Trabajo | 383 KB, 1.5 s | 346 KB, 1.4 s |
| Help | 429 KB, 2.1 s | 367 KB, 1.5 s |
| Roxi's guides | 348 KB, 1.4 s | 342 KB, 1.5 s |
| Sign-in | 432 KB, 1.5 s | 435 KB, 1.4 s |

The first measuring found 73 places under the standard on 12 pages. The day it went out there were none on the 79 pages that
anybody can open (by day and by night on a telephone, by day on a computer), nor on the 68 that only a member, the team or the
owner opens, nor on the 32 filled with examples, by day and by night, with everything that is folded opened. Nor on yavaya.lat
itself: its 194 addresses were measured on 1 January 2027, and that is where the last faults were found, because only there are
real shops, real videos and six hundred lessons. So measure the live site after publishing (`BASE=https://yavaya.lat`), and measure
signed in as the owner: on an empty page, signed in as nobody, the small things do not show.

## Adding to it

- **A page:** put it in `SiteShell`. If it belongs to a district that has no tone of its own, pass `house`. Use `.btn`,
  `.btn-gold`, `.btn-line`; no colour written by hand.
- **An everyday tool:** its object in `tools/calle/things.py`, its line in `EVERYDAY` and its words in
  `i18n/dictionaries/plaza.ts`. The home page shows whole rows (`ON_HOME`).
- **A district:** a house in `tools/calle/doors.py` and `HOUSES`. The tests ask for the pictures and check the letters.
