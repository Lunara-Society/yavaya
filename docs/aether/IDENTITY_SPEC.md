# Roxi's identity consistency specification (AX-04)

What must stay true for Roxi to be Roxi in every medium (3D, 2.5D hologram,
portrait, video, stills), how it is measured and who signs it off. Written
27 November 2026 from the owner's AX-04 text: "Preserve original
violet-and-black clothing. Remove tactical gloves, holsters and combat
accessories." Companion documents: [ROXI_ENGINE.md](ROXI_ENGINE.md),
[ROXI_PIPELINE.md](ROXI_PIPELINE.md), [ROXI_CAPABILITIES.md](ROXI_CAPABILITIES.md).

## 1. The canonical reference

**Replaced on 17 Dec 2026 by the owner's decision (AX-D086):** "We have a new Roxi. She will replace
our old Roxi." / "Roxi stays exactly the same, and videos will be exactly as they are."

| Item | Value |
| --- | --- |
| Image | `app-next/art/roxi/roxi-reference.png`: 941 × 1672, front, full length; SHA-256 `74efdb7f2a443cf32ed1db2ffdac3ba192940a27f6862e09c410bcd61f60e549` |
| Motion | the owner's appear, idle and disappear videos of 17 Dec 2026, used as they are (`app-next/assets/roxi/`) |
| Origin | Yavaya's own image, AI-generated, not a real person |

Nothing replaces this image as the reference except the owner's explicit decision. The previous Roxi
(violet and black, `mobile/art/roxi/roxi-source.png`) stays in the old app until the new app takes over,
and is kept as history only.

**On the website since 1 January 2027.** The owner sent a photograph of her ("I'll just send you a new Roxi
photo you can use"): `tools/roxi/roxi-arco.png`, 1440 × 3088, full length under an arch at dusk; SHA-256
`a3f2ff6087c78341d1e8ce94e25472f011ea4ec7dab15d105316d26ce097c872`. Wherever the website shows a still picture
of her it is this one, only cut and made smaller (`tools/roxi/fotos.mjs`), never painted or drawn again. The
reference above is still the reference for the app, for 3D and for films, and her moving clips are the same.

## 2. Invariants

| Part | Must stay |
| --- | --- |
| Face | her face as in the reference: shape, proportions, age, features, brown eyes, dark defined brows |
| Hair | very long, dark brown, loose, with a side parting |
| Earrings | small gold hoops |
| Jacket | black leather, stand collar with studs, layered scale-like shoulders, chevron panels on the chest, gold "YAVAYA" lettering on the right chest, thin gold piping, quilted side panels and forearms, two zip pockets, belted hem with buckles |
| Trousers | black leather, fitted, cargo pockets with quilted flaps, stitched knee panels |
| Boots | black leather, mid-calf, buckled straps |
| Build | slim, her height-to-width proportions |

## 3. Never part of her

- any other face, hair colour or hair length;
- clothing other than the above, or changes to it (colours, logos, cut);
- any Y or V logo other than the original YAVAYA lettering;
- a violet glow or violet clothing (that was the previous Roxi);
- weapons, holsters or tactical gear not in the reference;
- a change of age, skin tone, eye colour or body shape, or sexualised framing.

## 4. What may vary

Pose, gesture and expression; hair and cloth movement; lighting (the
champagne key light, darkness around her); her material state (light body,
reconstruction, transparency) while she is being built or leaving; level of
detail within the budgets of [ROXI_PIPELINE.md](ROXI_PIPELINE.md) §7. Every
variation must still pass §5.

## 5. How identity is measured

Since AX-D086 every test below measures against the new reference image; the thresholds tied to the
previous Roxi's measured colours and matte must be re-measured on it before they are used.

Every character asset, material, facial animation and rendering variant is
checked. Run on every new or changed Roxi asset, on renders of it (a neutral-light
identity render, not the stylised look): front view at the canonical
framing, three-quarter left and right, and the expressions the asset
supports.

| Test | What | Pass | Tool | Status |
| --- | --- | --- | --- | --- |
| T-ID-01 | face similarity, SFace cosine against the source face | ≥ 0.80 on front and three-quarter renders, faces at least 60 px wide (her own images score 0.95–0.99, and 0.88–0.90 at GIF size) | `design/references/aether/tools/identity_check.py` | REAL (tool exists and is calibrated) |
| T-ID-03 | face proportions from the five YuNet landmarks: eye distance to face width, eye line to nose, eye line to mouth, mouth width, each against eye distance | each within ±6 % of the source, on front renders (yaw within ±10°) | to add to `identity_check.py` | NOT IMPLEMENTED |
| T-ID-04 | colour of each part in §2, ΔE2000 against the source colours | skin ≤ 5, hair ≤ 5, jacket, piping, top, trousers and boots ≤ 8 | to build beside `identity_check.py` | NOT IMPLEMENTED |
| T-ID-05 | silhouette, IoU of the front render's matte against `roxi-matte.png` at the same framing | ≥ 0.95 | to build | NOT IMPLEMENTED |
| T-ID-06 | items in §3 absent | a reviewer ticks the list for every view | checklist in the asset's record | REAL (manual) |
| T-ID-07 | recognition | the owner, shown a sheet of renders without prompting, says it is Roxi | the owner | REAL (manual) |

A score is a measurement that supports a judgement; the owner's recognition
(T-ID-07) is the final gate. An asset that fails any test does not ship;
until a 3D Roxi passes, the 2.5D hologram made from her real picture stays
her body in the app.

## 6. The identity record for each asset

Every Roxi asset gets a row in [ASSET_REGISTRY.md](ASSET_REGISTRY.md) with:
file and SHA-256; medium and level of detail; the source hash it was
measured against; each test's value (T-ID-01, 03, 04, 05) and pass or fail;
the T-ID-06 checklist; the owner's T-ID-07 answer and its date; the
reviewer. Measurement files go in `design/references/aether/` as
`identity-<asset>-<date>.json`, as the reference checks do today.

## 7. Where the checks run

At the end of each pipeline stage that changes her look (ROXI_PIPELINE §6:
S1 Body, S2 Head, S3 Texture, S4 Hair, S5 Clothing, S7 States, S8 Export),
in spike S9 for both 3D candidates, before
any build that changes her renderer or assets, and whenever the owner
supplies new views of her (AX-D021).
