# "Modo fácil", the simple screen (25 December 2026)

One screen with a few very large buttons, for whoever finds a telephone hard: `/roxi/facil`. Built from the owner's yes to idea 14
("Modo abuela"). It is called "Modo fácil" on the page, because nobody wants to be told that they are old.

## What is on it

The day and the hour, a greeting with their name, and a button for each thing: up to four people with their face, "Hablar con Roxi" (straight
to talking, `/roxi/chat#manos`), "Estoy bien", "¿Qué tengo hoy?" (with an account) and "Necesito ayuda", which opens the three emergency numbers
of their country and their people. "Escuchar" reads the screen aloud, for whoever does not read.

It has none of the bars of the site: every other thing would be one more to press by mistake. "Cambiar esta pantalla" and "Ir a Yavaya" are at the end, small.

## How it is prepared

- Whoever helps fills in a name, a country and the people. **No account is needed**, and **Yavaya never receives any of it**: it is kept in the
  telephone's own storage (`yavaya-facil-1`). A test in the browser looks at everything that leaves.
- "Mandarla a otro teléfono" makes a link for WhatsApp. The names and numbers go after the `#`, which a browser does not send to any server, and
  the address forgets them as soon as it opens. Photos do not travel.
- **On the other telephone it is looked at before it is kept.** A link could carry the number of somebody who wants to pass for a daughter, so it
  shows each number, large, and asks. Nothing of a link is believed: names lose any code, a number is only digits, a photo from a link is refused.
- The icon that is put on the telephone from here opens straight on it (`/roxi/facil/app.webmanifest`).

## "Estoy bien"

- With an account and somebody in "Mi gente" ([NEAR.md](../NEAR.md)), one touch tells all of them. It says "Listo. Ya lo saben" only when somebody was
  told; if nobody was, it says so and asks them to call.
- Without an account it opens WhatsApp with the first person and the words ready. They press send.

## What it must not become

An emergency service (it says that they have to call), a way to watch somebody, or a place for medicines and readings: the store's app declares
no health tools, and this is closed there with everything under `/roxi`.

**Not tried yet** on a real telephone, nor by an older person. That matters more here than anywhere else.

Code: `src/ui/roxi/easy.tsx`, `easy-store.ts`, `src/app/roxi/facil/`, `src/i18n/easy/`. Tests: `tests/unit/roxi-easy.test.ts`, `tests/e2e/roxi-easy.cjs`.
