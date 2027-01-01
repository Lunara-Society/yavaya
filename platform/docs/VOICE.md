# How Yavaya talks

On 31 December 2026 the owner looked for "yavaya" in Google, saw **"Yavaya — El hogar digital de Centroamérica"**, and wrote: "This is an
issue. The digital home... Word like digital and AI makes people feel uncomfortable and don't wanna interact with it. We need to change that. We need
something much better." The next day Google still showed it, and he wrote again: "We can't have digital or AI. People think everything is AI and will
never open the website. Change that."

He is right, and the same words were everywhere: the About page called Yavaya "la infraestructura digital", the footer "un ecosistema", the Trust
page "la plataforma más segura", and a page explained that "el foso es la confianza". That is how a company talks to an investor. Nobody who wants to
sell a bicycle talks like that.

## The phrase

**La plaza de Centroamérica.** In English, **the town square of Central America**.

Every town here has a plaza. It is where people buy and sell, find work, ask for a hand and get to know each other: exactly what Yavaya is for, and
nobody has to explain it. It says what it is like and not what it is made of. It is also what the site looks like (docs/LOOK.md).

Because all of Yavaya is the plaza now, the district Comunidad is no longer "la plaza": its own title is "Aquí nos ayudamos".

## The rules

1. **Say what a person can do**, with the verb that they would use: comprar, vender, buscar trabajo, pedir una mano. Not what the thing is.
2. **Never the words of technology:** digital, inteligencia artificial, IA, plataforma, ecosistema, infraestructura, algoritmo, holograma. Say the page, the
   place, the list, the person, the program.
3. **Never the words of a company:** usuarios (they are people), "identidad" (their name), "reputación que genera valor" (their good name), funciones
   (what it does), "densidad, no escala".
4. **Short sentences, "tú"**, and one idea in each. If a grandmother would ask "¿y eso qué es?", it is written again.
5. **The truth stays whole.** Plain words are never a way of hiding something.

## What is still said, on purpose

- **Roxi is a program and not a person.** She says it when somebody asks who she is, it is in the small print of a conversation by voice, on the Help page and
  under every text that a program wrote. "Un programa, no una persona" tells more people the truth than "inteligencia artificial".
- **The privacy page says it by its name, once**, where it explains what runs Roxi and which companies read what people tell her: whoever wants to know
  exactly finds it there. Google may not take a line of that page as a description (`nosnippet`), because out of its place it would say that Yavaya is that.
- **A video that a program made says "Hecho por computadora"** (Mirador, the studio): it is not a recording, and everybody understands it.
- **"Conecta ChatGPT o Claude"** (`/conecta`) is for whoever already uses one of them, and calls them by their names.
- A paper of Costa Rica is called "hoja de delincuencia digital" and that is its name.
- The founder's own pages (Roxi's brain, her school) may name things for the one person who reads them.

`tests/unit/plain-words.test.ts` holds all of this, both ways: it fails when one of those words comes back to a page, and it fails when the truth about Roxi
goes missing. It also checks that the title and the description fit whole in a result of Google.

## When the words of a page change

Google keeps showing what it read the last time. On 1 January 2027 that was the home page of 19 December and the About page of 10 December, so
the new words had been live for a night and nobody saw them from there. So, when the title, the description or the words of the pages change:

1. Write the day in `PAGES_CHANGED` (`src/server/seo.ts`): it is the date of every page of ours in the sitemap, and the sign that Google
   goes by to come back. Only when something did change, or it stops believing it.
2. Once it is live, `node scripts/tell-search.mjs`: Bing and the others that take a notice (IndexNow) read the pages again.
3. Google takes no notice from a program. In Search Console (the owner's, verified for yavaya.lat) send the sitemap again, and in the
   inspection of the home page press "Request indexing". It is usually read again within days, and nobody can promise when.

## Not done yet

- **The narrated guide** (`/guia`) says "el hogar digital de Centroamérica y México" out loud, in her voice of October. It waits for ElevenLabs.
- **"Tokens"** is a word of the same kind. It is in the terms that people accepted and in the shop of the site, so it is the owner's to decide.
- The live agents of ElevenLabs carry the old words until they are updated (docs/roxi/README.md); they are off.
