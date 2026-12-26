# A member's own AI

Asked for by the owner on 23 December 2026: members connect their own
assistants to Yavaya, with a key or from Claude and ChatGPT.

| For | Address |
| --- | --- |
| Members: how to connect, what is connected, keys | `/conecta` |
| Claude, ChatGPT and any assistant that speaks MCP | `/mcp` |
| A program that somebody writes | `POST /api/v1/<tool>`, listed at `GET /api/v1` |

## What it does

Since 24 December 2026 it also has Roxi's guides, sums and papers, `open_guide`, `work_out` and `prepare_paper`
(`guides.ts`, [roxi/GUIDES.md](roxi/GUIDES.md), [roxi/LETTERS.md](roxi/LETTERS.md)): nothing that is said to them is kept.

Two doors, one list of tools (`src/server/domains/connect/tools.ts`): search
listings, read one, compare prices, search work, notices and animals to adopt,
find a place, see one's own listings, and prepare a listing. Each calls the
same function as the page that shows the same thing.

**For members, it never publishes, pays or writes to anybody.** `prepare_listing` answers
with a `/mercadito/listo#…` link: nothing is saved, and the person adds the
photos and publishes. This is Roxi's rule ("she prepares, the member
confirms") for everybody's assistant. A tool that changes something would need
the owner's decision first.

Not offered, on purpose: Community, Espacio Violeta, requests for services
(members wrote them for members), telephones, and Yavaya Studio's films
(Higgsfield's terms forbid handing its models on through an API).

## The founder's studio

One exception, and the owner's decision of 23 December 2026: "free for me and
my Chatgpt and Claude accounts. MCP, API or both". `studio.ts` has five tools
for him alone: `studio_library`, `studio_price`, `studio_price_ad`,
`studio_make` and `studio_films`.

- The permission `studio` is never announced to an assistant. He gives it with
  a box on `/oauth/permiso` or when he makes a key on `/conecta`; nobody else
  sees the box. A connection made without it is ended and made again.
- `callerOf` takes it away from anybody who is not the founder at that moment,
  and every service asks again. For the rest the tools do not exist.
- No plan and no credits. Higgsfield charges him for each film, so
  `studio_make` needs the exact price that `studio_price` gave, and is marked
  as something to ask about, so that Claude and ChatGPT ask him first.
- `CONNECT_RULES.filmsPerDay` (20) is a lock and not a price: a stolen key
  cannot empty his balance. His own page has no such limit.

## The teacher of Roxi

Since 26 December 2026 the founder can open a class (`teach.ts`, [roxi/SCHOOL.md](roxi/SCHOOL.md)). Its key has the permission
`teach`, ends by itself and opens six `teach_` tools and none of the ones above. For anybody else they do not exist.

## How an assistant comes in

OAuth 2.1 as the Model Context Protocol asks (`oauth.ts`):

1. `/mcp` answers 401 and says where to look; `/.well-known/…` says the rest.
2. The assistant introduces itself at `/oauth/register`. That gives it a name
   here and nothing more.
3. It sends its member to `/oauth/authorize`. What it asks for is checked,
   sealed in a cookie, and shown on `/oauth/permiso` after the usual sign-in.
4. Yes: a code goes to the assistant's address, and it trades it at
   `/oauth/token` with PKCE.

The cookie covers the whole site and not only `/oauth`: after a sign-in the
next page is drawn in the answer to the form of `/login`.

The address works with any capitals: telephones write `/mCp`, and ChatGPT
does not let anybody correct an address that it saved (seen on 23 December 2026).

Other assistants use a key from `/conecta`, sent as
`Authorization: Bearer yvk_…`.

## The protocol

`mcp.ts` answers one question at a time and keeps nothing between them. It
speaks `2026-07-28` (each question carries its version) and the three before
(which begin with `initialize`), because assistants are changing over now.

## Tested

`tests/integration/connect.test.ts` and `connect-studio.test.ts`, and `tests/e2e/connect.mjs` with the
official client. **Not tested yet:** the real Claude and ChatGPT, which can
only reach the live site. ChatGPT lets people add a server like this one on
some plans only, and in a browser, not in its phone app.
