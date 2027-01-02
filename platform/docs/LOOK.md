# How Yavaya looks: "La ciudad", and "La plaza" under it

**What everybody sees is the city by night** (the second half of this page): Granada from above with its lamps on, and a place in it
for each district. Under it, one switch away, is the street of painted houses by daylight ("La plaza", the first half), which was the
site for one day. The owner said of it: "this was okay but not what I want", and then "this is the interface I didn't want. When will
this interface be gone?" Each has its own switch in Admin → Diseño del sitio, and the older looks stay behind them.

## La plaza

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
| Width | Nothing wider than the screen, from 390 px, and no words wider than the card or the button they are on | |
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

Whoever chose dark colours sees the same street with its lamps on. Santuario has no night.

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

## La ciudad

On 1 January 2027 the owner said of the daylight street: "this was okay but not what I want". He sent, as inspiration only, a
picture of Granada at night in gold and mint, to be made "much better", with the words that decide everything else here:

> It would be creating a website where intelligence is present everywhere, yet complexity is visible nowhere.

So the home page is a city seen from the air, and the city is the menu: one touches the place that one needs. Under it there is one
box, and whatever is written in it is answered where it is.

**To turn it on or off:** Admin → Diseño del sitio → "La ciudad de noche" (`look.ciudad`, `SITE_LOOK_RULES.ciudad`, on for everybody
since 1 January 2027, at his word). It stands on the plaza, so without the plaza there is no city. **The city has one light.** While it
is on there is no day to choose, in the menu or in Ajustes, and whoever had chosen it before sees the city too (`siteTheme`,
config/preferences.ts); their choice is kept and counts again if he goes back. Every rule of it begins at
`[data-city][data-theme="dark"]` or at one of its own pieces (`.cy-…`), and a test keeps it so.

### Seeing it first

While its switch is off, `https://yavaya.lat/?mirar=ciudad` shows it in that browser, and `/?mirar=no` puts it back
(`config/look-preview.ts`). It is remembered for sixty days. It changes colours and pictures and nothing else: there is nothing behind it
to protect, so it needs no account.

### What light means

- **Gold** is Yavaya, where one is, and the one thing to do next.
- **Mint** is what can be touched, and the thin line of a thing. It is not on the ground: the lines that first drew the streets went
  away on 1 January 2027, when the owner asked whether they were needed. A street is lit by its lamps.
- Everything else is night: dark papers one on the other, without glass and without glow. Nothing shines by itself outside of the
  picture, where what shines is a lamp or a window.

One family of letters, Jakarta. The name YAVAYA, the Guardian and Roxi's face are as they were.

### The home page (`ui/ciudad`)

1. The city (`scene.tsx`). A still picture, whole and useful before any script has run: names, lines and what they lead to are
   plain links from the server. On a telephone four places say their name, the ones that stand where they stand in the real town
   (below); from 1,400 px all fifteen do. A place that is touched turns to gold at once, before its page is here. On a screen that is
   wider than tall the box lies over the lake, at the left; on one that is taller than wide, whatever its width, it is under the city.
2. The box ("¿Qué necesitas hoy?"), Roxi's face beside it, and three tools.
3. Everything there is in the city, with what was published there today; the everyday tools; Roxi; trust; and the plans.
   Roxi is in the photograph that the owner sent on 1 January 2027 (`tools/roxi/README.md`): over her words on a telephone, at
   their left on a computer. It is cut and nothing else; the page's own night comes over its edges and never over her.

### The box

What somebody writes is answered right under it, at each pause, from what was here already and used to be behind a page each:

| What they write | What they see | From |
| --- | --- | --- |
| "bicicleta", "¿dónde venden bicis?" | What people have published, in every district at once, and whose each thing is | `discovery/everywhere.ts` |
| "¿cuánto cuesta el arroz?" | The price in their country's own office, with its month, and who sells it | `discovery/at-once.ts` |
| "¿cuánto cuesta una refri?" | What the ads ask for one, and the ones that there are | `roxi/writing/talk.ts`, `thingPriced` |
| "busco trabajo", "hay trabajo en León" | The newest offers there; if there are none there, it says so and shows the others | `newest` in `everywhere.ts` |
| "¿cuánto es el 15 % de 350?", "¿quién eres?" | Roxi's answer, in a line or a number | `roxi/writing/glance.ts` |
| "¿cuánto me toca de aguinaldo si gano 9000 y entré en marzo?" | The sum, its parts with a bar each, the law it comes from, and the numbers that she took from the sentence | `sumSaid` in `at-once.ts` |
| "¿cuánto me toca de aguinaldo?" | The one question that is missing. The answer goes on in the same sentence, and a chip is added to it | `asksFor` in `at-once.ts` |
| "busco trabajo en Granada y vivo en Nandaime, necesito regresar a casa todos los días" | What was understood, what there is, how far it is, and that nobody has said when the last bus leaves | `discovery/details.ts` |
| "ocupo un fontanero en Masaya hoy" | The form of Servicios, with the kind of help and "today" already in it | `helpOf` in `ui/plaza/ask.ts` |
| "¿cómo llego de Masaya a Managua?" | How far it is, and that the timetable and the fare are missing here | `onTheWay` in `at-once.ts` |
| "mi perro se perdió", "¿qué bus tomo?", "iglesia", "borrar mi cuenta" | The page that is for it, by its name, and the guide when there is one | `ui/plaza/ask.ts`, and where she would send them |
| "huele a gas", "quiero morirme" | The telephones of their country and nothing else. Nothing for sale stands beside them | `glance.ts` |
| Something that she does *with* them | That she can, and the way to her page with what they wrote already there | `glance.ts`, `hers` |
| A thing that nobody has | That nobody has it, by its name, and how to ask for it | |
| What nobody here understood | That she did not understand, and what is nearest, as on her own page | |

**Roxi listens first, and the search looks for what she understood**: "¿dónde venden gas?" is gas, and "quiero adoptar un perro" is the animals.
Until 1 January 2027 at noon the search was given the whole sentence, and "¿cuánto cuesta el arroz?" brought rooms to rent, because "cuánto"
is one letter away from "cuarto". So a question is never put right as if it were the name of a thing (`exactly`), and only of a thing is it
said that nobody has published it (`wishOf` in `at-once.ts`).

**The details, and not only the subject** (1 January 2027, `server/domains/discovery/details.ts`). Somebody who writes a whole sentence has
said the place, the money, the day and where they live, and was sent to a page to say all of it again: of 31 everyday sentences measured that
evening, 7 were answered well, and every sum that was told whole was answered "I did not understand you", because a sum of hers has no lines
and nobody looked for it. Now the details are taken out of the sentence one by one, and what is left ("busco trabajo", "refri usada") goes to
what was here already, which does well with a few words and badly with many.

- What was understood is said back in a few words each (`understood`), so that a mistake is seen at once. These are not buttons: no outline.
- **What nobody has said is shown as missing, never left out and never guessed** (`facts`, a row without an amount): the last bus, a fare, what
  it costs to have a fridge brought. It is drawn as an opening, dark inside with gold on its two edges.
- A coin that they did not name is not named for them: "hasta 5,000", and not "C$5,000".
- Towns are read by their name (`geography/by-name.ts`): departments, cities and towns, not the 49,000 villages, of which 200 are called San
  José. "Limón", "mora" and "frontera" are places only when they are written as one, after a word that leads there.
- The distance is in a straight line, and says so. There is no timetable between towns here: it has to be found, with its source, before it is said.
- `tests/unit/details.test.ts` holds what it reads and what it must not read; the 2,378 sentences that Roxi knows were read by it to find what it
  took for a town or for money and was not.

It asks nobody outside, and it keeps nothing: the words come in the body of the request, which no log writes down. Nothing happens
by asking: no reminder, no list, no count. What is asked for in Servicios says what happens in somebody's house, so only
members find it. `tests/integration/at-once.test.ts` holds it to all this. Without JavaScript it is a plain form (`/buscar`).

The places where something was found grow bright in the city, and only those: it is the one light that says something, and it says
what is true.

**The city answers too** (2 January 2027). With the keyboard up a telephone has only a strip of the city over the box, and it showed roofs
whatever was asked. Now it turns to what was found (`turn.ts`): the name and its ground come into the strip, and as the page goes back up
the city goes back with it. Then the city holds its own light back for a second, and a light leaves the box, runs along the real streets to
the place (`wayTo` in `traffic.ts`: the shortest way over the map's own streets), climbs its thread and lights its name (`find` in `alive.ts`).
Meanwhile only the places that were found have their names: Servicios stands between the cathedral and the park, and theirs covered it.
Once for each thing that is asked, not for each letter, and again when they press the arrow. It is a light, and not a way to walk: nothing
says that it is, and no distance is told from it. The answer itself never waits for any of this: a line of light writes it in less than half a
second, and what was understood is underlined in gold. The telephones of an emergency are there at once, with nothing that moves.

The box keeps its own words (`defaultValue`, and not a value that React puts back): while the page was waking, whoever wrote at once lost
their first letters, and whoever wrote before it woke was never answered. `tests/e2e/ciudad.cjs` writes while it wakes, at four moments.

### Explorar

The round button with four arrows. The city fills the screen; it is moved with a finger, brought nearer with two, with the buttons
or with the wheel, and every place is also in a row below, for whoever does not want to look for it. A place that is chosen here
does not open at once: its building rises from the ground, the roof comes down on its walls, and it ends whole, beside what can be done
in it. It is as large as the room over its card lets it be: nothing may lie over the cathedral or the market. A drag never opens anything. The
telephone's "back", Escape and the arrow ("Volver") leave, and whoever leaves is where they were. Nobody needs it to use Yavaya.

### Life

Until 2 January 2027 one thing happened at a time, with quiet after it. That day the owner sent two videos (a portal that opens at
night and throws its light on the floor, holograms in lines, things built and dissolved in light, interface sounds) and wrote: "I want
that we use more special effects wherever you think it fits", "I want a high tech and advanced website", "The Granada city on our
website can be so much more alive too". Since then the city lives all the time, and there is one rule for an effect: **it belongs to the
city, or it answers somebody**. It is made of real things (the houses, the streets, the lake, a door), it is gold or mint, it is over
soon, and nobody has to wait for it. What only decorates stays out as before: no sparkles that float, no glow round a card, nothing that
pulses by itself, no violet.

What there is, all drawn by the telephone itself, without a library (`engine.ts`, `traffic.ts`, `alive.ts`):

- **The traffic.** Cars, taxis, pickups, mototaxis, motorbikes, the yellow buses, the carriages of Granada, people on foot, food stalls
  that smoke and boats on the lake. They go along the real streets (`streets.ts`), turn where streets cross, and the houses hide them. In
  each house somebody puts the light out now and then (`windows.ts`). None of it is a person, a trip or a sale, it is never said to be,
  and nothing counts it.
- **Depth.** The picture knows how far everything in it is. It holds its place as a small aircraft does, leans with the telephone or the
  mouse, rises as the page goes up, and in the walk the near roofs pass before the far ones. It moves by a smoothed distance (`softly`,
  in `engine.ts`): by the exact one, trees were torn into threads.
- **The light of the hand.** It falls on the walls and roofs that look at it, as a lantern would.
- **The wave.** From the door of the cathedral when the page is opened, and from wherever the city is touched: it runs over the real
  ground and shows the houses in lines, gold at its front and mint behind. The first one wakes the city: before it has passed, a street is
  empty.
- **The street that is touched** lights up from end to end and says its real name (OpenStreetMap; a piece that has no name there says
  nothing).

It comes last, after everything that somebody is waiting for, and it is not needed:

- never for whoever asked their telephone for less movement, or pressed "Detener el movimiento" (remembered in that browser), nor for
  whoever saves data or has little signal (`quiet.ts`);
- the water and the mist first, with what was there already; what is heavier (the shape of the houses, the people) after them;
- not while the page is hidden, the city is out of sight, or somebody is writing, except for as long as it takes to show what was found;
- never in more points than the telephone's glass shows (`POINTS`): with "Desktop site" on, the page is as large as a computer's;
- a telephone that cannot keep up draws fewer points, then fewer times, and if it still cannot, the city stays still.

### The real hour: day and night

Since 2 January 2027 the city follows the real hour of Granada (`hour.ts`, `sky.ts`), worked out from the telephone's own clock: nobody is asked and
nothing is sent. The first version stayed at night with the sky of each hour. The same day the owner wrote "I want the day and night
circle", and since then it is day when it is day. Only the city: the header, the papers and the box are the dark ones of always.

- **One drawing, every hour.** The workshop drew the same city by day (`tools/ciudad`, `city.py … day=1` and `day.py`): everything in the
  light of the sky alone, and what each of three suns gives it, the one of the morning, of noon and of the afternoon. The telephone
  mixes them (`engine.ts`), and so the shadows go from one side to the other and the light from rose to white to gold. At dusk the lamps of
  the night come on over the last of the day. The sky, its clouds, the lake and the blue of the distance are drawn by it for each hour.
  Two pictures, 126 KB on a telephone, fetched only when there is day.
- **How many go about, and which windows are lit.** Full from five to eight in the evening; at three in the morning three cars and hardly
  a lit window, and the houses go to sleep one after the other. The numbers were written by hand, as a town like this is. They count nobody.
- **The moon** is the one of that very moment: as much of it lit as there is, on the side that it is, and only if it is up in Granada, also by
  day. It comes up at the left, which is the east, and sets behind the Mombacho. Its place in the picture is not its real height, which
  would not fit. At night it leaves a path on the lake. Checked against five eclipses in `tests/unit/ciudad.test.ts`.
- **The bell** gives the hour in as many strokes as it is, and a small one for each quarter, for whoever has the sound on. At the hour a
  light goes over the streets from the cathedral for everybody else.
- It says "Granada, 9:07 a. m." and how the moon is, on its own dark paper, as every name over the city. There is no weather: for that there is
  no source that we may use yet.
- The page still comes with the picture of the night, and the day comes with the wave that wakes the city. Whoever asked for less movement, or
  saves data, has the night of always; whoever presses "Detener el movimiento" keeps the hour that
  they were looking at, and so does a telephone that cannot keep up.

### Doors of light

Whoever goes into one of the fifteen places, from any page, sees a door of Granada open where they touched (`doors.ts`): its light falls on
the page, the place builds itself inside it out of cubes of light, they walk through, and the same building is left standing at the head of
the page that they asked for. **It delays nobody.** The page is asked for by the same link at the same instant, the door stands open only for
as long as that takes, and nothing under it stops answering. The first three take a little over a second, and the next ones less; with no page after
2.6 seconds it closes by itself. Only the first page of a place has one: what people do every day, behind it, opens at once. It is not hung for whoever
asked for quiet, saves data, or has a telephone that cannot draw it.

### Sound

It is made note by note by the browser (`sound.ts`), so there is nothing to download and no recording of anybody: the lake, a marimba in
the park now and then, the hooves of a carriage, the bell of the cathedral at the real hour; and a note where the city is touched, and a
door. By day the birds of the park are heard (güis, zanate, dove, robin), by night the crickets, and they change places slowly at dawn
and dusk, by the same clock as the light. What moves says what it does in `ears.ts`, and does not know whether somebody hears it. The
city is heard while it is in sight, and nowhere else.

**It begins with the first click** (`listening.ts`, and `where.ts` for where it does not), wherever that is: a street, a button, the box. The owner asked for it on 2 January 2027
("make it so that the first click any user does will activate sound"); until then it was off until somebody pressed for it. No browser lets
a page sound before a click. What keeps that from being rude:

- It comes in softly, and its button says that it is on: beside the one that stops the movement, and in the menu of every page.
- Whoever turns it off does not hear it again by itself (`yav_sin_sonido`, in that browser only, and in the privacy page), nor does whoever
  pressed "Detener el movimiento".
- **Nothing begins in Violeta, Salud, Santuario and "Avísame cuando llegue"**, nor with a click that goes there: a telephone that sounds can
  put somebody in danger, or disturb whoever is ill or praying. Nor where there is another sound, or somebody is listened to (Roxi, the films).
  A new page of that kind goes into `PRIVATE` or `ITS_OWN`.

### In the hand

Where the telephone can (Android), what happens is felt too (`felt.ts`): a tap where the city is touched, one more when the street has a name, two
when a light arrives, and the door. Never where nothing sounds, nor for whoever turned the sound off or stopped the movement.

### Every other page

The same header, dark papers and dock. A district opens with its own building, lit, and the thin gold line that came from the city
under its name (`head.tsx`). "Publicar", in the middle of the dock, asks what one has (`/publicar`) instead of asking which district
it goes in.

**Santuario** is the one place with a light of its own. In October the owner asked for a chapel by candlelight, "white and soft gold", at
any hour, and in every other look it is a white page. In the city it stands in the same night as everything else and its candles light
it: white letters, soft gold where the rest has mint, and papers as warm as wood (the end of `app/sanctuary/barrio.css`). Around it, the
header, the dock and the foot are the city's.

### Telephones that are not updated any more

Android 6 stops at Chrome 106, and a Samsung browser of 2022 is a Chromium 99 to 106. They do not know `svh`, and the oldest of them
neither `cqw` and `cqh`, nor `translate:`, nor `:has()`. Found while filming the first version: without them the city had no height at
all, and the page began at the box. So the scene says its sizes once, in variables (`--screen`, `--high`, `--cw`, `--ch`): first in units
that every one of them knows, and again in the newer ones inside `@supports`. A name and a building are put in their place with
`transform`, and the first page is known by `data-home`. Keep it that way when something is added to `portada.css`: a newer rule may make
the city nicer, and never be what holds it up.

`tests/e2e/ciudad.cjs` opens the city with those units made unreadable and asks for the same names in the same places. On 1 January 2027
it was also opened in the real Chromium 102 and 106: the home page, the walk, the box, Mercadito, Servicios, Roxi and Publicar.

### "Desktop site"

A browser on a telephone can be told to ask for the page of a computer, and many turned it on once without knowing. Then every page is
980 wide on a screen of some 412, and everything is less than half its size. The owner's own browser was like that on 1 January 2027, so
**look at every page 980 wide too**, and not only 390 and 1366; it is also the width of a tablet on its side. `standard.cjs --tablet`
measures it, and the first time it found the words of the way in written over the lights of the city, and a district's page squeezed
between its two sides. The first page tells them how to take "Desktop site" off, in letters that can be read there (`.cy-desk`), by CSS
alone: a finger, a page of 900 or more, and a screen under 640. A tablet and a computer never see it.

Since that evening the whole first page is as large there as on any other telephone: the header, the city, the box, the places, the
things for every day, Roxi, the foot and the bar under the thumb, with three things beside each other and not five or six. It is one
block of rules, the last of the rules by width in `portada.css`. His own video had shown why: the first screen was already large and
everything under it was not. What the page says about it comes after the first screen now, and speaks of the other pages, which still
come small: only whoever looks can change that, in their browser.

### What is real in the picture, and what is not

The streets, blocks and shore are the real ones of Granada (© colaboradores de OpenStreetMap, ODbL: the credit is at the foot and may not
be taken away), and so are the heights of the Mombacho. The lake is nearer than it is and the volcano is turned a little, so that they
are seen together. The houses are imagined. All of it is drawn by us: `tools/ciudad/README.md`.

**Where the places stand.** Until that evening all fifteen stood where there was room for them. The owner: "Use correct location. The
Santuario should obviously be where the cathedral is. And same with market. Communication can maybe be the park. Work can be any office
building, Claro for example. We will figure out others soon." So, from the real map:

| Place | Where it is |
| --- | --- |
| Santuario | The cathedral, which is also its building everywhere on the site |
| Mercadito | The municipal market, four blocks to the south, between Calle Atravesada and Calle Vega; its building is made after the real one, with its tower |
| Comunidad | The central park |
| Trabajo | The corner of the Plaza de la Independencia where the offices of Claro are. Ours has no name on it: the name and the sign are theirs |
| The other eleven | Where there is room for them, off the streets, until he says where |

`tools/ciudad/view.py` has the positions, in metres, and says what goes into `ui/ciudad/places.ts`; the names over them are put by hand,
so that none hides another or the cathedral.

### What was already here

Before building anything, what Roxi and Yavaya could already do was gone through, one by one, in `config/capabilities.ts`: of 57, 38 are
real, 18 wait for a key, a payment or a paper, and one is a demonstration. Nothing had to be invented for the box:

- **Joined:** understanding by words, by sound and by meaning; the prices; the bus finder; some 600 lessons and 66 guides and calculators
  with their sources; the search of each district; the scam check and the numbers to call. Each had its page; now one box reaches them all.
- **Missing, and made now:** one search through every district, an answer in the home page itself, and the city.
- **Not needed:** another assistant, another database, another server.

### Measuring it

```bash
npx vitest run tests/unit/ciudad.test.ts tests/integration/at-once.test.ts
BASE=http://localhost:3000 node tests/look/standard.cjs --city            # every open page of the city, on a telephone
BASE=… node tests/look/standard.cjs --city --wide /mercadito /work        # some of them, on a computer
```

The standard is the one above, by night. On 1 January 2027, before it went out, these were measured and none was under it: the 80 pages
that anybody can open, on a telephone; one of each kind on a computer; the ones with something in them, as a member; and the home page
with each kind of answer in its box, with its menu and its zones open, and in the walk. At 320 px nothing was wider than the screen.
Every push measures them again (`tests/look/run.sh`), and the street by daylight too, because it has to open as it was: there its switch
is turned and the city is seen by its link. `tests/e2e/ciudad.cjs` goes through a whole visit; it only reads, so it runs on the live
site too.

The same telephone and the same slow connection as below, the same day:

| Page | The plaza, by day | The city, by night |
| --- | --- | --- |
| Home | 673 KB, seen at 1.6 s | 599 KB, 1.9 s |
| Mercadito | 429 KB, 1.4 s | 390 KB, 1.3 s |
| Sign-in | 438 KB, 1.5 s | 500 KB, 1.4 s |

Whoever does not see the city does not pay for it: its styles and its movement are asked for apart, and `scripts/check-budget.mjs` holds
what each of them may weigh.

**Not known yet:** how it moves on a real prepaid telephone. It was only seen on a computer that draws without a graphics card.

## Adding to it

- **A page:** put it in `SiteShell`. If it belongs to a district that has no tone of its own, pass `house`. Use `.btn`,
  `.btn-gold`, `.btn-line`; no colour written by hand.
- **An everyday tool:** its object in `tools/calle/things.py`, its line in `EVERYDAY` and its words in
  `i18n/dictionaries/plaza.ts`. The home page shows whole rows (`ON_HOME`).
- **A district:** a house in `tools/calle/doors.py` and `HOUSES`, and a place in `tools/ciudad/places.py` and `PLACES`. The tests ask
  for the pictures and check the letters.
- **Something that can be published:** a line in `ui/ciudad/publish.ts`.
