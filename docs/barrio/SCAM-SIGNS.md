# "¿Será verdad?": what gives a trick away

The tool (`app-next/src/trick/`) marks, on a message somebody received, the signs that it is a trick, and says what to do. It
is a list of words anybody can read and correct (`src/words/trick.ts`), not a judge: it never says that a message is true.
Nothing of the message leaves the phone.

Read on **22 December 2026**. Look again every six months: tricks change.

| Sign | Where it comes from |
| --- | --- |
| Asks for the six-digit code, also "por error"; password, PIN, card | El Mundo (Honduras), 25 Nov 2025, on the police cyber units' alert; Revista Summa (Costa Rica), 21 Apr 2026; Zigi / Banco Industrial (Guatemala), 20 Aug 2026 |
| "Cambié de número", a relative who needs money | Revista Summa; El Mundo |
| Prize nobody took part in, with a short or odd link | Zigi; Revista Summa |
| "Tu cuenta será bloqueada", rush | Zigi; Revista Summa |
| Pay first: prize, loan, job, parcel | Zigi (false loans); Revista Summa (jobs and prizes) |
| Parcel held back | Revista Summa |
| Photo of the ID card | Zigi |
| Do not tell anybody, do not hang up; install an app | Observatorio Antifraude (observatorioantifraude.org), 13 Aug 2026 |
| "Ya te deposité", with a picture of the receipt | Our own rule for sellers: a picture is not a payment |

What to do: call the bank at the number on the back of the card; call the person at their usual number; keep the messages;
report it; for WhatsApp, sign in again with one's own number and turn on two-step verification (Zigi; El Mundo; Revista
Summa). For threats: do not pay, keep everything, tell the police (Radio HRN, 20 Feb 2026, quoting DIPAMPCO; OIJ through
PZ Actual, 13 Sep 2025). The lines for extortion are in `docs/salud/EMERGENCY-NUMBERS.md`.

To teach it something: add the words to `CUES` (words that must be near each other in one sentence) and a message to
`trickFacts.test.ts`, in "tricks" or, just as important, in "ordinary messages".
