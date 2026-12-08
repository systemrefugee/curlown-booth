# Curlown (컬로운) prototype v2: the "Pattern" redesign

v2 restyles the whole prototype after the designer's `BI정리/Pattern_261101` artwork (7 iPhone frames: the splash and six result cards). Flows, copy, data, and behavior are v1's. v1 is kept at the git tag `prototype-v1`.

## What the artwork says

| Element | In the artwork | In v2 |
| --- | --- | --- |
| Surfaces | Oat page, cream paper cut square, chocolate splash | Oat pages, cream paper cards (radius 0), chocolate for the splash, loading label, home hero, reading cover |
| Pattern edge | Each card's bottom is a wave 7.34pt deep; its period is the curl type: W 67.74, C 24.19, S 10.93; the splash label 75.28 | `.edge` + `.edge-wave/-curl/-spiral/-label` in `index.css` (a repeating mask tile, centered). The result card, home and 내 컬 mini cards use the result's own pattern; recipes tear on the spring edge; onboarding steps walk wave → curl → spiral |
| Buttons | Hand-cut blobs: a rounded point at each end, a 2pt wobble along the top and bottom | `BlobShape` from the artwork's own paths: fixed ends, a middle that stretches, so long labels never distort. Label 36% of the height, ends padded 44% |
| Accent | A sky paperclip on the splash label | `Paperclip`, the artwork's 12 paths, on the splash, loading label, banners, recipe card, reading cover, diagnosis intro |
| Latin type | Styrene A: `CURLOWN` Medium 34.4 (tracked 0.072em), `your own curl recipe.` 12.8, `WAVY \| FINE \| DENSE` 14, `W13` 49.5, `BAL POR DMG` 11.7 | `Curlown Latin` family for the wordmark and the card; `Curlown Latin Inline` sets every Latin letter and digit inside Korean text in Styrene. No English labels over Korean headings (removed in round 3) |
| Korean type | Pyeojin Gothic SemiBold for the title and buttons; SD 초양 for the description | `Curlown Text`: weight 400 is SD 초양 (Pyeojin Regular where it isn't installed); 500 and up are Pyeojin. Headings are SemiBold (600), never Bold |
| Ratings | ●●○ dots | `Dots`: the card's gauges and recipe difficulty |
| Marks | `L` / `S` squares, chosen in chocolate | The card's length toggle; selected chips, segments, days, and sheet options are chocolate too |
| Character | One head size on every card; pink skin, clay ear, neck shadow, lips; no outline; no blush | The head is regenerated from the artwork's face (`src/assets/character/face.svg`, mapped into head1 units); the card draws it at a fixed 0.906 px per unit, centered on (161, 175.5) |

## Tokens

- **Palette:** the 16 brief colors plus **clay `#CC9085`** (face shading only). UI color is now chocolate, oat, cream, stone, cocoa, with sky as the one accent; the pastels (pink, sage, lilac, mustard) no longer color UI. Tomato stays for errors and the recipe caution.
- **Illustration palette** (`src/content/illustration.ts`): ink = chocolate, skin = pink, shade = clay, paper = cream, accent = sky. Background fields are chocolate, cream, or oat; `npm run art` moves the designer drawings' sage, pink, and lilac fields to oat so they stand on the page.
- **Type scale:** display 30, h1 24, h2 19, h3 17 (all 600); body 15/1.6; caption 13; button 17. `.eyebrow` (Latin 12px tracked 0.08em) is left only for the review panel's version tag.
- **Radii:** card and inner radius are 0. Only the phone frame and iOS chrome (lock screen) stay round.
- **Focus:** a 2px chocolate ring offset 3px; cream inside `.surface-dark`.

## Fonts and licensing

- **Styrene A** is a Commercial Type trial on this Mac. It is matched with `local()` first, then served from `public/fonts/styrene-a/` (Light, Regular, Medium, Bold copied from `2025 유민문서/Fonts/Styrene_A_Family`), so the phone preview gets it too. Commercial Type allows the trial for this student project; the folder is still gitignored so the repo never redistributes the files. Without either, **Sora** (SIL OFL, bundled, `Sora-OFL.txt`) stands in. Buying Styrene A means replacing those files with the licensed web fonts.
- **SD 초양** is matched with `local()` the same way; without it, regular text falls back to Pyeojin Gothic Regular.
- The PNG export uses the same families, so a card saved on this Mac uses Styrene A and SD 초양.

## Screen by screen

- **Splash:** the artwork's page 1 exactly: the label (294 × 145) centered on chocolate, the clip on its corner.
- **Result:** the artwork's pages 2–7: centered title with its period, the card at 322 wide, a button row as wide as the card, `다시 진단하기` with the curl arrow. The card text sits on the artwork's baselines (`cardLayout.ts`), and the PNG export draws the same layout, edge included (transparent between the waves).
- **Onboarding / diagnosis intro:** drawings on the oat page, the text on clipped paper. The first onboarding drawing keeps its chocolate field.
- **Loading:** the splash label on chocolate; its edge cycles wave → curl → spiral while it reads (static with reduced motion); the clip bobs.
- **Quiz:** answer tiles are cream paper; a chosen tile gains a chocolate frame and a filled mark (a chocolate fill would hide the chocolate motif drawings). Motifs use the illustration palette.
- **Home:** a chocolate hero cut into the page with a wave; the mini card in the result's pattern; banners are clipped paper slips.
- **Tabs:** the small CURLOWN, a Latin eyebrow, the Korean title; cream paper content; the tab bar is a cream strip with a wave-cut top and a dot under the current tab.
- **Recipes:** list cards and the detail are recipe paper torn on the spring edge; the vintage index-card borders and tomato rules are gone. Cooking mode is oat with Styrene step numbers.
- **Reading, products, 내 컬, sheets:** cream paper on oat; chocolate for chosen options; care stickers in the illustration palette (the care type reads from the sticker shape and its name).
- **Review panel:** the CURLOWN wordmark and a `V2 | PATTERN` tag.

## Where v2 departs from the artwork, and why

- **Stone buttons and the unchosen `S` mark carry chocolate text,** not cream: cream on stone is 1.7:1, chocolate on stone 6:1. To match the artwork exactly, change the label color in `buttonVariant.secondary` (`primitives.tsx`) and in `LengthMarks` (`CurlCard.tsx`).
- **The result screen keeps a close button and the one-line disclaimer** under `다시 진단하기`; the artwork has neither, but the screen needs a way out and the result is advice, not a diagnosis.
- **The card's code is `W13`, no dots** (v1 wrote `W·1·3`), and its description uses the artwork's wording (`얇은 굵기에 숱이 많은 웨이브`). The scalp note for the 전문가 안내 card sits in an oat block under the gauges.
- **The designer's onboarding and home drawings keep cream skin.** Only the result character is re-skinned pink: the drawings' cream is also their lettering and highlights, so recoloring skin there needs the designer.

## Checks

- `npx tsc --noEmit` (also with `--noUnusedLocals`), `npm test` (150 tests), `vite build`.
- `npm run screens` walks the app and writes every screen plus a contact sheet (`scripts/demo/screens.ts`).
- The PNG export was saved for 기본, 전문가 안내, and 자라는 중.
- The result card was also rendered with only the bundled fonts (Sora, Pyeojin), as on a machine without Styrene A or SD 초양.

## Round 2 (2026-11-09) and where to pick up

- **Characters are the designer's files, verbatim.** `BI정리/SVG/app_<code>_<length>.svg` are copied to `src/assets/character/designer/` (`?` → `q` in names) and `npm run characters` cuts each character out unchanged into `src/character/art/`. Thickness and density no longer reshape the hair; the generated layer system is gone.
- **? cards** (자라는 중, or 잘 모르겠어요 on the curl question) use the hidden-curl drawings with L / S / XS marks; their edge follows the length (long wave, short curl, XS spiral), as in the files.
- **Home hides its illustrations** (`SHOW_ILLUSTRATIONS` in `src/screens/Home.tsx`).
- **Asset list:** `plans/curlown-asset-list.xlsx` (also in `BI정리/`), 111 assets with formats and sizes.

**Preview on a phone:** on the same Wi-Fi, run `npx vite --host 0.0.0.0 --port 5200` and open `http://<Mac IP>:5200/` (find the IP with `ipconfig getifaddr en0`). Below 600px wide the app fills the screen like a native app.

**Open:** open the xlsx once to confirm the summary counts compute; re-run `npm run screens` to refresh screenshots after round 2.

## Round 3 (2026-11-09)

- **Styrene A everywhere.** Served from `public/fonts/styrene-a/` (gitignored) as well as `local()`, in four weights. `Curlown Latin Inline` (A-Z, a-z, 0-9 only) leads `--font-sans`, so numbers and Latin words inside Korean text (40분, C23, 6주) are Styrene; spaces and punctuation stay Korean. To undo, drop it from `--font-sans` and `CARD.textStack`.
- **No English over Korean.** Removed every eyebrow (`READ FIRST`, `RECIPES`, `MY CURL`, `RECHECK`, `SCHEDULE`, `THIS WEEK`, `TODAY`, `READING`, `PRODUCTS`, `MY CURL CARD`, `CURL TEST`, `INGREDIENTS`, `TOOLS`, `STEPS`, `TIP`), the onboarding `STEP 01 | 03`, the quiz `Q01 | 09`, and `VOL.01 | READING`. The recipe number is just `01` in Styrene, the magazine issue is `1호`, the tip label is `셰프의 팁`, product brands are a Korean caption. The card's Latin type stays: it is the designer's artwork.
- **UI reference research:** `research/ui-references/` (README.md, index.html, img/). It proposes four tabs (오늘, 레시피, 읽을거리, 내 컬, with 제품 folded into recipe ingredients), a single-action home, and a different paper object per area. Not built yet.

## Round 4 (2026-11-09): decisions from the UI research

Asked in the session and answered by the designer:

- **Four tabs:** 오늘 · 레시피 · 읽을거리 · 내 컬. 제품 is no longer a tab: it is 내 재료함, a page that opens over 레시피 (tap an ingredient) or 내 컬 (재료함 열기) and goes back to where it came from (`productsOpen` in the store).
- **오늘 (home after diagnosis):** the designer combined "one action" and "fewer blocks". A chocolate hero with the date and the next care (`nextCare` in `schedule.ts`): 오늘은 워시데이 → 요리 모드 시작; 수요일은 워시데이 → 레시피 미리 보기; no routine → 오늘의 레시피. Then 오늘 머리는 어때요? (four tilted paper slips, each a feeling that opens a recipe), 이번 주 케어, and the mini card. The reading and product blocks are gone.
- **읽을거리 = 하루 한 편:** today's piece is the cover headline on chocolate (`todayArticle`, rotates daily, cover first); 지난 글 is a table of contents on one cream sheet.
- **레시피 = index cards:** each card has a category tab sticking up (its position is the category) and its cookbook number in Styrene.
- **케어 = 스티커 수첩:** the month view is a dotted notebook page; done care is a full, slightly crooked sticker, planned care a faint outline; the header counts stickers.
- **Smaller fixes:** no description line under tab titles; tab and onboarding titles use `text-display` (30), the 오늘 hero 34.
- Not chosen: chocolate panels inside pages, the salon "show the card" screen.

**VI research:** `research/vi-references/` with a checklist artifact (https://claude.ai/artifact/WqbcYy6vJtJACgZqfntAoc). The designer's marks are stored in its `marks` collection (one doc per insight id: choice like/hold/no, note); read them with ArtifactData before writing the VI rules.

## Round 5 (2026-11-10): VI checklist applied to the app

The designer's checklist marks (19 like, 5 hold, 2 no; A1 and B3 may be Claude's test clicks) are in the checklist artifact's `marks` collection and in `research/vi-references/next-steps.md`, which also holds the rules, the symbol brief for the designer, and the module ideas.

- **A5:** the wordmark is only on the splash and the 오늘 hero; tab pages (`PlaceholderPage`) no longer show it.
- **D1 (no):** Korean body text is Pyeojin Gothic Regular. SD 초양 is `Curlown Voice` / `font-voice`, used only for the result card's one-line description (screen and PNG export).
- **D4:** type tokens are 34 / 24 / 17 / 15 / 13 (`display` 34, `h1` and `h2` 24, `h3` 17). Cooking mode keeps its larger reading sizes; tiny labels (11–12.5) are unchanged.
- **Symbol:** not drawn by Claude, by the designer's request; see the brief. B4 changed to like in chat: the new symbol gets a separate small-size version, both drawn from the new form (not the current lettering C), sized and adjusted by the designer.

## Round 6 (2026-11-16/17): exhibition decisions that change the app (not built yet)

Decided by the designer while planning the graduation booth (`exhibition/install-plan.md`, `exhibition/paper-brief.md`). The app code still follows the old rule; these land with the app redesign, after the exhibition plan.

- **Hair type = three slots only:** curl W / C / S / ? × thickness 1–3 (fine, medium, coarse) × density 1–3 (sparse, moderate, dense) = 36 types, plus an optional long/short length that changes only the silhouette. Balance, porosity and damage are no longer part of the type, and the balance × porosity card colours (`cardColor`) go away. The newest result screens (symbol_261116_3.ai, artboards 19–24) are all beige.
- **One description template:** "[굵기] 모발에 숱이 [숱] [컬]" (가는/보통/굵은 · 적은/적당한/많은 · 웨이브/곱슬/스파이럴/컬을 찾는 중인 머리). The artboards still use two templates and 20/23/24 share one placeholder sentence.
- **Recipe = method × product weight × amount:** curl picks the method, thickness the product weight, density the amount and sectioning (draft copy in the brief, section 0).
- **Gauges: more filled dots = better.** BAL ●●● = good balance; DMG is renamed **HP** (●●● no damage → ○○○ severe); POR is a property, shown as one position dot (low ●○○ / medium ○●○ / high ○○●). `copy.ts` `gaugeShort` still says DMG.
- **Straight hair:** proposed as "?" with a new straight silhouette (the designer will draw long/short).
- **Exhibition mode (to build, after approval):** 4 taps (curl incl. 생머리, thickness, density, length), reveal with the "new discovery" icon, auto-print a thermal slip, 30 s idle reset, tablet full-screen portrait (iPad 12.9 or an Android tablet, being checked).
- **QR result page (to build):** the slip's QR opens the phone web app at the visitor's code (e.g. `/r/W13-L`) with the card, the full recipe and product picks; needs public HTTPS hosting.
