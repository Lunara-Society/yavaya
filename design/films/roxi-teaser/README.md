# Roxi launch teaser (9:16, about 40 s)

Owner's brief (17 Dec): a high-end motion-graphics video. Roxi walks like a real person
through Central America and says, fast, what Yavaya is, that the app is coming soon, and how
"Roxi does it in the app" works, shown from her point of view. Her photo
(`roxi-reference.png`) is the starting point. Identity lock (AX-D086): her face, hair, earrings,
jacket with the gold YAVAYA lettering, trousers and boots never change.

## State

| Part | State |
|---|---|
| Motion graphics: map, YAVAYA title, the app's own screens, captions, end card | REAL (this folder) |
| Preview with her photo in place of the walking shots, with placeholder sound effects | REAL |
| Spanish voiceover in Roxi's voice (Cristina, `1CeqBeXMOqCleeQjfYfO`) | BLOCKED: the ElevenLabs subscription is `past_due` and every generation is refused until the invoice is paid. Nothing was charged. |
| Walking shots and point-of-view shots (AI video) | NOT STARTED: needs the paid ElevenLabs plan, and the owner's yes on the cost below |

The app screens use the app's real strings (`app-next/src/strings.ts`): "Roxi está buscando “…”…",
"Roxi está preparando tu anuncio…", "Roxi lo completó. Revísalo y publícalo tú.", "Publicar". The
listings and prices on screen are illustrative, and the end card says so ("Imágenes ilustrativas").
Roxi prepares; the member taps Publicar.

## Script (Spanish, read by Roxi)

> Soy Roxi. Y esta es mi tierra: Centroamérica.
> Yavaya es nuestro hogar digital: una cuenta, una reputación, un ecosistema.
> Y yo lo hago contigo. Dime: «Roxi, busca una bici en Antigua»… y la busco frente a tus ojos.
> ¿Quieres vender algo? Dime qué es. Yo lleno el título, la descripción, el precio y el lugar.
> Tú pones las fotos, lo revisas… y tocas Publicar. La última palabra siempre es tuya.
> Yavaya. La app llega muy pronto.

## Shots

| # | Time | Shot | Model (ElevenLabs) | Credits (estimate, 17 Dec) |
|---|---|---|---|---|
| 1 | 0–6 s | Roxi walks toward camera in a colonial courtyard; the map of Central America draws over it | kling-3-pro, 1080p, start frame = `roxi-reference.png` | ~4,070 |
| 2 | 6–11.6 s | She walks out onto a cobblestone street of Antigua; YAVAYA title | kling-3-pro, start frame = last frame of shot 1 | ~4,070 |
| 3 | 11.6–19.6 s | Her view: Chichicastenango market; the phone searches "bici en Antigua" | kling-2.5-turbo, 10 s | ~4,240 |
| 4 | 19.6–27 s | Her view: a street in Granada, Nicaragua; she fills in "Vender algo" | kling-2.5-turbo, 10 s | ~4,240 |
| 5 | 27–33.6 s | Her view: Casco Viejo, Panamá; photos, Publicar, Publicado | kling-2.5-turbo, 10 s | ~4,240 |
| 6 | 33.6–40 s | Roxi walks toward camera at golden hour; end card | kling-3-pro, start frame = a frame from shot 2 | ~4,070 |
| — | — | Voiceover, 2 takes | eleven_v4 | ~450 |
| | | **Total** | | **~25,400** |

4K was priced too (~20,400 credits per 8 s shot of Roxi alone) and is out of budget. seedance-v2.5
at 1080p was ~37,600 credits for 6 s, also out.

Prompts for the shots with Roxi always end with: "Keep her face, hair, gold hoop earrings, black
leather jacket with the gold YAVAYA lettering, leather trousers and buckled boots exactly as in the
image. Natural, relaxed human gait. No added text or logos."

## Build

```bash
cd design/films/roxi-teaser
node render.cjs /tmp/frames full 1        # preview: photo background, shot labels
node render.cjs /tmp/overlay overlay 0    # final: transparent graphics to lay over the AI shots
```

Fonts come from `platform/public/fonts` (Fraunces, Jakarta). `timing.json` holds every cue; when the
voiceover exists, transcribe it for word times and move the cues to match. The map is Natural
Earth 1:50m (public domain), projected by hand into `map.json`.
