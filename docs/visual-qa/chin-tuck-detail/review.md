# Chin tuck: detail overview art review

## Scope and provenance

- `shoulder-neck-chin-tuck` detail overview only. The owner explicitly preferred replacing the displayed detail figure over adding a separate expandable gallery. Two approved-style WebP frames appear together in one static figure, no additional controls. If either image fails, the unchanged canonical PNG replaces the figure. Lists, session identity, records, original asset/registry and mappings remain unchanged. No instructions, dosage, support, progression, stop warnings, data, storage or routes changed.
- Source candidate: corrected draft [#272 at `cef0a497`](https://github.com/f8qtn9kycq-crypto/rehab-workout/tree/cef0a497baf02781ebbcfff87e4d2f5c0f4d76db/public/exercise-art-pilot), not the older single-pose prototype. Its frames were copied byte-for-byte, not regenerated here. The user's feedback and review referred only to the revised chin design, not the remainder of the pilot and not clinical acceptance. No anonymous independent trial.
- AI-assisted artwork follows the existing app pose source and keeps the warm breathing-detail palette. Colorized contact sheet SHA-256 `7b37750c59b7b0b28a02f4fd9b20171986758d611d6da8498e8937b7de011e51`. Source dimensions 1654×951; 760×760 crops start at (20,110) and (845,110); encoded as WebP 384×384, Chromium Canvas quality .88. The corresponding WebPs are committed in #272 and this PR; full source-generation file is not checked into this branch. Re-creation from the prompt is not assumed deterministic.
- Posture provenance: checked-in `src/data/exercises.ts` (`shoulder-neck-chin-tuck`); reference field `shoulder_neck_rehab_latest.html`; existing canonical pose PNG from `scripts/assets/movement-art-sources/overrides/style-v7/shoulder-neck-chin-tuck.png`. Existing app playlist not independently checked for this PR. No actual patient pictures/records used or required.

| Asset | Exact SHA-256 | Role |
| --- | --- | --- |
| `public/exercise-visuals/detail/shoulder-neck-chin-tuck/chin-start.webp` | `138e56954bd8208b4d4d4365a41f4c1cab78541f87e4718d7bf04d1c1b44f11a` | Start only |
| `public/exercise-visuals/detail/shoulder-neck-chin-tuck/chin-retract.webp` | `0c19a7f027326d9803df614a830c9849aa1e59811241389392bf524a5d2a7dbc` | Finish; backward SVG direction overlay only once image loads |
| `public/exercise-visuals/movements/shoulder-neck-chin-tuck.png` | `6f36f6a38cd46cc931a1ffe94806fd91c56d5ee115c534a89eb2a45e4bfa02fb` | Unchanged canonical art and fallback |
| `public/breathing/assets/exercises/seated-breath-pose.webp` | `29cf09fd2f3b8fe06226ca73a04755c12b8a2d8c1037f00532430f4b6e1989ff` | Color reference only |

## Four gates

- **Visual consistency:** Frozen-baseline integrity and effective sources PASS mechanically: 8 frozen references and their source sheet unchanged, all 40 active overrides reproduced byte-for-byte (Python 3.13, pinned Pillow 13.0.0). Named comparison: seated `seatedRow`/`legExtension` match the restrained reference line and white 40:23 two-panel format; standing `shoulderPress`/`squat`/`dip` are hair, head scale and line-weight controls only; the breathing-style color, facial outline detail, chair contour, warm fill and square one-panel canvas intentionally differ (NOT a white-line canonical style pass). Canonical art and mappings are retained; the owner-directed color exception is limited to this exercise’s detail overview with PNG fallback. It is not an approval to replace other images or update frozen reference hashes. Anonymous independent consistency was not performed and claims no broader style acceptance.
- **Movement accuracy:** engineering compared both frames and the unchanged written cues: both face right, gaze remains level, ear translates backward toward shoulder without drawing head upward, chair and supported seated posture retained. SVG is directional, not a distance cue. Lower-leg crop follows canonical source, so the images cannot verify floor/foot contact. Independent content review NOT VERIFIED.
- **Safety representation:** conservative seated example, no progression and no change to safety checks or written guidance. Support and bounded movement interpretation pending independent content/safety review; no clinician approval represented.
- **Mobile rendering:** Production-build Chromium PASS at 320/375/390 CSS px in Traditional Chinese and English. Verified one Overview figure with both loaded WebPs and SVG arrow, bilingual alt text, no extra disclosure, no horizontal overflow, both WebP-error cases show only the original PNG, and adjacent exercise keeps its PNG. No real-device Safari claim.

## Next rollout gate

This PR does not ship the standalone demo, sit-to-stand, seated band row, or any catalog restyle. If advancing, review those as individual exercises, including chair/foot contact, band anchor placement, movement direction, mobile overflow and PNG fallback. Lock exact-head assets and review movement/safety with appropriate independence before broader rollout. Existing canonical controls remain in place.
