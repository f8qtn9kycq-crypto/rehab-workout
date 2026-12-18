# Exercise illustration design pilot

Draft-only route: `/exercise-art-pilot/index.html`. Compare a single WebP thumbnail and stepped WebP frames with the current PNG. The main app neither imports nor links to this prototype.

## Provenance and checks

Artwork is an AI-assisted style study matching the breathing pilot's tan skin, sage top, slate pants, brown hair, and cream shoes. The style reference was `public/breathing/assets/exercises/seated-breath-pose.webp`, and pose/equipment references were the corresponding app PNGs in `public/exercise-visuals/movements/`. The full-resolution generated contact sheet remains separate from deployed assets. WebP frames are 384 × 384. Inline SVG direction cues exist only in specific steps.

| Existing app ID | Rendered frames | App data and original source reference |
| --- | --- | --- |
| `shoulder-neck-chin-tuck` | Two matched side-profile seated frames, backward arrow only on step 2 | `src/data/exercises.ts:311`; `shoulder_neck_rehab_latest.html`. Existing embedded playlist not independently reviewed for this pilot. |
| `hip-sit-to-stand` | Stable chair present in both sitting and standing frames | `src/data/exercises.ts:252`; `樂齡肩髖復健計畫互動指南.txt`. Existing video-search link is not a verified video. |
| `shoulder-neck-band-row-low` | Seated variant with fixed band anchor; reach and pull frames | `src/data/exercises.ts:521`; `knowledgeSources:pubmed-neck-resistance-motor-control-37339388`. Existing video-search link is not a verified video or proof of the specific pose. |

Compare visual length, anchor placement, joint alignment, and chair perspective with the original on human review. Minor pose differences in draft art do not change the source cues. No independent clinical approval. No changes to exercise data, routines, dosage, warnings, entry routes, original artwork, or the frozen art references. No catalog rollout.

Original PNG: 176,902 bytes per exercise. Pilot WebP: 8,268–9,510 bytes per frame; six distinct frames total 53,344 bytes. These are file sizes under different representation (one pose per WebP versus two per original), not timing or clinical evidence. Each exercise thumbnail reuses its first detailed WebP. Original mode loads the unchanged PNG; a failed WebP triggers PNG fallback and suppresses overlays. `?png=1` simulates fallback.

Local QA: production build and the full regression suite; Chromium 320×640 and 375×640; all three exercises and steps; active step controls on first screen; original PNG toggle; language switch; direct and network-error fallback. Preview does not read or persist user records.

## Larger mobile view

Compact thumbnail cards reclaim vertical space on phones; the image stage adapts to the small viewport height so the unchanged full illustration, arrows and 44 px controls remain accessible. At the same CSS viewport width the figure scales proportionally with the rendered square canvas; there is no crop, resampling of source WebP files, or posture change.

### Chin-tuck illustration correction

The revised illustration uses the unmodified two-panel app PNG as its pose and composition reference and the existing breathing artwork only as its color reference. Both frames retain the right-facing profile, level gaze, original lower-leg crop, chair and hand placement. Compared against the chair and torso, the ear shifts back toward the shoulder without an upward or downward head tilt. The arrow denotes direction, not measured movement. This is a source-art match reviewed for the draft, not medical or therapeutic approval. The earlier one-pose proposal remains in Git history only.
