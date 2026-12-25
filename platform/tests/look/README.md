# Does it still look the way it was approved?

Photographs thirteen pages at three widths (telephone, tablet, computer) and
compares each with its approved picture in `approved/`. A page that looks
different fails, with a picture of what changed marked in red.

It says that something looks different, never whether it is better or worse:
that is for whoever looks at the picture.

```bash
npm run build
bash tests/look/run.sh                      # compare
bash tests/look/run.sh --approve            # today's pages are the approved ones
bash tests/look/run.sh --approve entrar     # only that page
```

`run.sh` makes an empty, seeded database (`yavaya_look`) and a site on port
3100, so nothing depends on who used the site before. It runs on every push,
after the build (`.github/workflows/ci.yml`); there, what changed is kept with
the run as `look`.

- It sees what moved, what is missing and what changed colour. One changed
  digit is too small for it: words and prices have tests of their own.
- What moves by itself and films are left out of the pictures; the place that
  they take is not. 3D is off, so each page shows its still pictures.
- Only pages anybody can open. What a member sees has its own tests in
  `tests/e2e`.
- When a change is wanted: approve, **look at the pictures**, and commit them
  with the change.

The idea of building, comparing with the original and correcting is that of
Craft Anything, which the owner found on 24 December 2026. Nothing of it is
installed or copied here.
