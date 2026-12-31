# How Roxi learned what words mean

Makes `src/server/assets/roxi-meaning/words.bin`: 42,048 Spanish words, each with 192 small numbers that say where it points, and one that
says how much it tells of somebody's body. `src/server/domains/roxi/writing/meaning.ts` reads it. What it is for and how well it
goes: `docs/roxi/WRITING.md`.

It is made **once, on our own machine**, in about an hour and for nothing. On the site there is only the table: no model runs there,
nothing that anybody writes is sent anywhere, and nothing here uses what people wrote to Roxi.

A strong open model reads 450,000 everyday sentences and says where each one points (`teach.py`). Then a small table learns to
point the same way by only adding up words (`student.py`). A word is written as it sounds (`ear.py`, the same as
`guides/listen.ts`), so "kiero aser" is "quiero hacer". The words of our countries that the model does not know well (pisto, chamba,
ropero) are explained to it in `ours.txt`.

```
WORK=/some/empty/folder                      # 3 GB; nothing of it goes into the repository
npx tsx --conditions=react-server scripts/roxi-meaning/dump.ts $WORK      # her phrases, the lessons' names, and the exams, to keep them out
cd scripts/roxi-meaning && python3 corpus.py $WORK && python3 teach.py $WORK && python3 student.py $WORK && python3 care.py $WORK
python3 export.py $WORK ../../src/server/assets/roxi-meaning/words.bin
```

The table in use was made on 31 December 2026 with the first version of these steps. Tidied, they were run again from the beginning the same
evening: 41,456 words, and the same results in every exam (one or two questions up or down).

`corpus.py` says which files it expects in `$WORK`, and where they come from. Needs `numpy torch onnxruntime tokenizers wordfreq`.

**Never put a question of the exams in here** (`tests/fixtures/roxi-lessons-asked.ts`, `roxi-everyday.ts`, `roxi-care-asked.ts`): `corpus.py` leaves them out by itself.

## Where it comes from

| What | Licence |
|---|---|
| Model that teaches: `intfloat/multilingual-e5-base` (Microsoft), as ONNX by Xenova | MIT |
| Sentences: Tatoeba | CC BY 2.0 FR |
| Questions to assistants: OpenAssistant OASST2 | Apache 2.0 |
| Orders to a voice assistant: Amazon MASSIVE, `es-ES` | CC BY 4.0 |
| Which words are common: `wordfreq` | code Apache 2.0, data CC BY-SA 4.0; only used to choose words, and none of it is in the table |
| `ours.txt`, `care-phrases.txt` and the phrases of Roxi | written by the team |

No sentence of these is in the table, only the numbers that were learned from all of them together.

## Tried, and left out

- A smaller ready-made table (`potion-multilingual-128M`): "ropero" was near "rover".
- A dictionary of 80,000 meanings (WordNet): it made her worse at what people really ask.
- 256 numbers for each word: no better than 192. With 128, worse.
