# "Buenos días" — a sun each morning for whoever lives alone

The owner's wish of 21 December 2026: people who are alone, often older, and
would like somebody to be there. This is the smallest thing that does it every
day. Whoever lives alone raises the sun in their window; the people they chose
see it. If one morning it does not come up, those people are told, and they
call.

Yavaya's own idea and its own numbers (`SUNRISE_RULES`); the owner has not set
any of them.

## What it is, and what it is not

It is **not an emergency service**, and every page and email says so. An alert
goes out in the quarter hour after the time they set, and a phone asks for its
alerts every half hour or so: up to an hour, or never if a phone is off. What
it replaces is the day or two in which nobody notices.

## The path

1. **Sharing.** An invitation is a code of eight letters and digits (and its
   link, `/salud/buenos-dias/<code>`), good for one person and seven days. It
   goes either way: `mine` shows my sun to whoever takes it, `yours` asks
   whoever takes it to show me theirs. In both, the one whose sun it is says
   yes. The table holds only the code's hash, and the row goes when it is used.
2. **The morning.** `raiseSun` keeps the hour of the finger, not of the
   network. A sun raised without signal arrives later (up to `lateHours`) and
   still says its own hour.
3. **A morning without.** `sunrise-watch`, in the quarter-hour tick, takes the
   rows whose `due_at` has passed and tells their people, once a morning, for
   `maxMissed` mornings. The last alert says that it is the last.
4. **Relief.** When the sun does come up they are told that too. Or one of
   them says "we spoke": the day is over for everyone, and nobody else has to
   call.
5. **Both ways.** They can ask to be called today. Whoever sees a sun can send
   a hug back to that window.

`day.ts` decides which morning a moment belongs to (until three it is still the
night before), how a window looks, and when somebody would be told. It is pure,
and in the zone of whoever raises the sun, wherever the family lives.

## What it must never become

| Risk | What is done |
| --- | --- |
| A watch on somebody | The one whose sun it is always says yes, sees who can see it and takes anybody away with one tap. One fact a day; no place, no reading of the phone |
| A diary of somebody's mornings | One row, overwritten. **Raising the sun is not audited**: the audit trail cannot be erased and would be that diary. Sharing, stopping and settings are audited. The alerts are deleted after `newsDays` |
| False calm | Whoever can no longer see a sun is told so, whichever way it ended (stopped, blocked, account deleted), and so is everyone when somebody rests: from then on silence means nothing. Yesterday's sun arriving late explains yesterday and never calls off this morning |
| Somebody guessing their way in | 28^8 codes, ten tries an hour per member or network, counted before they are looked at; a blocked member's code answers as if it did not exist |
| One bad row silencing the rest | Each morning is told in its own transaction; a failure is logged, counted, and fails the job so the operations page shows it |

Two of these are worth keeping in mind when changing anything:

- The daily email summary leaves this category out. "The sun has not come up
  today", read the next morning, would frighten somebody about a day that is
  over.
- An email carries its own mark (`params.mail`), written when the news is. When
  a sun stops being shared there is no row left to ask whether they wanted
  email.

## State

**REAL.** Covered by `tests/unit/sunrise-days.test.ts` and
`tests/integration/sunrise.test.ts`. It needs the tick to run every fifteen
minutes (docs/DEPLOYMENT.md); without it nobody is told anything. Emails need
`EMAIL_PROVIDER`; without it the switch is not shown. No real person has used
it yet.

Not built, on purpose: calling an emergency number, reading the phone's
movement, a list of past mornings, or alerts to anybody the person did not
choose.
