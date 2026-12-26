# Roxi · Taller V1 (isolated branch)

Real provider-free tools exposed under `/roxi/taller` and written Roxi chat. No paid provider, no external upload, no automatic publication, no DB schema change.

- Business: `GET /api/roxi/business/report?period=day|week|month` uses the existing session, lookup rate limit, member clock, and the member-specific businessSummary. Response is a private no-store UTF-8 CSV with separate currency rows; date range in filename; estimated gross profit and cash difference labeled separately. No customer names, notes, or foreign member ID accepted. Empty data returns headers only. The source ledger remains unchanged.
- Documents: editable RTF, preview, multilingual labels, Unicode escapes, A4 formatting. Letter/proposal/report templates, member-supplied title, parties, date and content. This is a file creator, not an automatic factual/legal writer. No documents stored; the user downloads explicitly.
- Graphics: real 1080 × 1080 PNG from optional JPEG/PNG/WebP and user text, local canvas. 10 MB/36 MP limit, crop and fit, review before download. No media upload, no generation API. Not a video generator; existing Mirador remains unchanged.
- Chat: exact commands (ES/EN) offer corresponding links, bypassing generative answers for those commands only. The Roxi hub links to the workbench; existing ledger and letters pages link to the specific tools. The approved chat starter layout is unchanged; exact chat commands still open the relevant workbench tool. Ordinary visitors may create local files; ledger report requires login, like the ledger itself. Nothing sends, spends or publishes.

## Verification

Run from platform:

```
npm run typecheck
npx vitest run tests/unit/roxi-workflows.test.ts
npm test
npm run build
```

Before merging, browser-test directly in a dev environment: signed-out report must be 401, standard account A and B each see only their own same-period totals (seed mixed currencies and a voided entry), report bad period 400, correct period downloadable CSV, non-admin exact chat commands link to the correct anchor, RTF opens in Word/LibreOffice with accent marks, braces and multiline text, PNG is 1080×1080 with readable title and details including a long unbroken token; change inputs after preview and confirm old graphic is not downloadable. Verify mobile WebView download handling separately. The initial environment was not available for browser/runtime integration checks. CI run 52022251877 passed Typecheck, Test, Build, and fresh database release; visual regression detected the extra starter chips making the existing chat taller at all three viewport widths. The chat page was restored byte-for-byte to its approved base source without approving new snapshots; the exact command handler and all three workflows remain. Subsequent CI must confirm the visual correction.
