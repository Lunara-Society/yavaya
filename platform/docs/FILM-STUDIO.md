# Yavaya Studio

This is the founder's own page. What members will pay for is `STUDIO-PLANS.md`.

`/admin/estudio`: films made with Meta's **Muse Video 2** through
**Higgsfield's official API**, for the founder's account only. Asked for by
the owner on 23 December 2026.

The engine there was before is untouched: our own 3D scenes, filmed from the
code (`app-next/tools/studio`, its own README). The page names both; a film
always says which one made it, and nothing ever swaps one for the other.

## What Muse Video 2 does there, and what it does not

Read on 23 December 2026 on
`https://open.higgsfield.ai/models/meta/muse-video-2.0/<mode>/api-reference`;
kept in `src/config/film-studio.ts`.

| On the page | Higgsfield's address | Takes |
| --- | --- | --- |
| From a text | `text-to-video` | only words |
| From an image | `reference-to-video` | 1 to 20 images, 5 sounds |
| With references | `reference-to-video` | 20 images, 5 videos, 5 sounds |
| Edit a video | `edit` | one video, 20 images |
| Extend a video | `extend` | one video, and 20 images, 5 videos, 5 sounds |

- 4 to 30 seconds, 720p (its only size), `16:9 9:16 4:3 3:4 1:1 21:9`. Sound
  is always made with the picture; there is no switch for it.
- There is no image-to-video address: an image is its first reference. It is
  not promised to be the exact first frame.
- Extending returns only the new part, in the shape of the video it continues.
- Each input video lasts 4 seconds or more, all of them 30 at most. Their
  storage takes JPG, PNG, WebP, MP4 and WAV.
- There is no batch in their API: a batch here is up to 10 requests.
- They tell a film's state and no percentage, so the page shows no percentage.
- **The balance is not in their API.** The page shows what was spent
  (`GET /models/usage`: their own count, which can be late) and links to their
  console.
- They publish no list of countries. Whether this account may use the model is
  asked of them (`POST /estimate/…`), which refuses with 404, 423 or 503.

Price on 23 December 2026: US$0.04 a second until 1 January 2027 00:00 UTC,
then US$0.08. It is never taken from here: the page shows what `/estimate`
answers for exactly what is about to be ordered.

## How money is spent

1. **See the price.** The references are lent to Higgsfield, the exact request
   is priced, and it is kept as `quoted`. Nothing is made.
2. **Yes, for that total.** Within ten minutes, and only if the price asked
   for again a moment before is still the same.
3. Each film goes with its own id as `Idempotency-Key`. When nobody answers,
   the same request goes again with the same key: they never make two.

Every order is in the audit log. What fails or is refused by their filter is
not charged (their rule).

## What is kept

Films and references are in the private media bucket (`film-studio/…`), byte
for byte: nothing is encoded again. Higgsfield deletes its copy after seven
days, so a finished film is brought here at once: by the page while it is
open, by the tick's `film-studio` job when it is not. Films are never deleted;
a reference that is taken out of the library keeps its file.

Roxi's references are marked and come first. Only her approved pictures go
there (identity lock: her exact face, hair and clothes).

## Turning it on

1. At https://open.higgsfield.ai: an API account (not the higgsfield.ai plan),
   at least US$5 of balance, and an API key.
2. `ROXI_KEY`, `PRIMARY_ADMIN_EMAIL` and the media storage are on `yavaya-web`
   and `yavaya-scheduler` since before; nothing has to be set in Railway.
3. On `/admin/estudio`, the box **Clave de Higgsfield**: paste the key
   (`KEY_ID:KEY_SECRET`). It is tried with a free question first and kept only
   when Higgsfield takes it. The page then says what a second costs.

The key is sealed in `film_keys` with `ROXI_KEY` (AES-256-GCM, `film-studio/key.ts`): a copy
of the database alone does not give it away. It is never shown again, only
since when it is there; it can be changed and deleted. `HIGGSFIELD_API_KEY`
in the environment works as well and is used when none was given on the page.
It goes into one header, to `api.higgsfield.ai`, and never into an address, an
error, a log, the audit or an answer.
The page and every route of `/api/estudio` answer 404 to anybody who is not
an administrator **and** the account at `PRIMARY_ADMIN_EMAIL` **and** active.

## State

`REQUIRES_CONFIGURATION`. Proved against a stand-in that answers as their
documentation says (`tests/integration/film-studio.test.ts`,
`tests/e2e/film-studio.cjs`). It becomes `REAL` when the first film ordered
with the owner's key has come back.
