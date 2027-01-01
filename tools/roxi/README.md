# Roxi's photograph on the website

`roxi-arco.png` is the photograph that the owner sent on 1 January 2027, as it came. `fotos.mjs` makes from it what
yavaya.lat serves (`platform/public/roxi`), one cut for each place where she is seen:

```bash
cd platform && node ../tools/roxi/fotos.mjs
```

| File | Where |
| --- | --- |
| `cara-184.webp` | Her face in a circle: her button, and the box of the first page |
| `busto-560.webp` | From her hair to her collar, in the narrow column of a telephone: her page, the guides, what she remembers |
| `retrato-900.webp` | To her belt, on anything wider, and on the page where she asks whether she may remember |
| `arco-m-720`, `arco-m-1140` | Under her arch, on the first page of a telephone |
| `arco-960`, `arco-1440` | The same, to her hands, on a tablet or a computer |

Two rules. She is only cut and made smaller: her face, her hair and her clothes are never painted, drawn or generated
again (`docs/aether/IDENTITY_SPEC.md`), and the script refuses any other picture. And a cut never goes through the
letters of YAVAYA on her jacket: it shows them whole or ends above them.

`roxi-portrait-720.webp`, her earlier portrait, is still at her window in the daylight look, which only the team can turn on.
