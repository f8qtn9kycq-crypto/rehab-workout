# Breathing-style exercise art rollout

**Draft; no changes to the live detail page, catalog, shared art renderer, body map, supplements, or frozen inputs.** The deliverable is a preview-only comparison and an exact inventory. The standalone preview tests direct step switching in a single hero slot. The original PNG is shown only as a load fallback or by explicitly choosing 原圖 in this reviewer preview. No second accordion, carousel, or picture gallery is added to the app.

## Inventory and scope

The [generated inventory](exercise-art-rollout-inventory.json) joins the actual exercise data to the actual TypeScript art registry. For each canonical asset it records all resolving catalog IDs, exact aliases, effective source override or source sheet coordinates, runtime PNG, hash, and frozen-reference path. For each exercise it records its current art match, source reference, required equipment, and whether the video field is an embed or an unverified search link. Evidence is about what is configured, not whether an embed or an external reference is clinically authoritative.

| Scope | Count | Disposition |
| --- | ---: | --- |
| React exercise catalog | 47 | 46 with exact registered art; one with no canonical image |
| Canonical motion PNGs | 46 | 38 exact library IDs; 8 quick assets resolve to 8 catalog aliases |
| Catalog without canonical art | 1 | `catalog-prone-ytw`: do not borrow an unrelated image or create a new one until the exact reference is confirmed |
| Canonical assets with first-batch preview | 2 | Sitting to standing and low seated band row; current PNG remains the fallback |
| Canonical asset handled outside this draft | 1 | Chin tuck, PR #273 |
| Other canonical assets | 43 | Keep existing PNG; await per-exercise candidate and evidence |
| Frozen controls | 8 | Bytes, original mappings, and source sheet unchanged |

The existing seven breathing movements are the style reference, not targets. The standalone calf guide, navigation body map, soreness map, supplemental muscle distribution SVG, videos, cards, routine/record images, iconography, and exercise/safety logic are not migration targets of this draft. Do not replace an image globally through the shared registry to implement a single detail-image change.

## Wave 1

Preview: `/exercise-art-rollout/index.html`. One figure at a time per exercise. Use the two step buttons for the proposed frames and the explicit 原圖 control for comparison; the original is not shown automatically unless loading fails. No exercise cues, data changes, or new start controls. Three of the 384 × 384 WebP frames are byte-for-byte from #272 on `cef0a497baf02781ebbcfff87e4d2f5c0f4d76db`. The sit-to-stand start frame is a new preview-only candidate, revised from that pilot; the standing frame and both row frames are unchanged. If either WebP fails, replace the full candidate with the unchanged PNG and remove the candidate step controls, not a mix of old and new frames. No new arrows are inferred from image similarity.

| Exercise | Source comparison | Evidence gap before live replacement |
| --- | --- | --- |
| `hip-sit-to-stand` | Compared the override-derived PNG and both pilot frames with the tracked steps. Candidate shows seated forward lean followed by standing in front of the same chair, both feet planted, no load. The first pilot made the near hand look like it gripped the seat. The revised preview places it on the thigh, visibly separated from the chair rim. Independent verification of support and motion is still required. | Visual/style, movement and safety representation **NOT VERIFIED** independently. Confirm hand/support, chair position and perceived foot contact; compare final runtime at native and 390/375/320px. The tracked text provenance is not an independently verified video. Preserve the supplemental muscle distribution diagram. |
| `shoulder-neck-band-row-low` | Compared the override-derived PNG and both pilot frames with the tracked steps. Candidate preserves the seated variant, the forward anchor, planted feet, bent elbows on return, and an attached band in both frames. | Visual/style, movement and safety representation **NOT VERIFIED** independently. Confirm chest-height relationship and that the anchor is read as fixed and stable at mobile size, not an unsupported surface or offscreen foot anchor. The linked study explains source context but has not been verified as a reference for this exact seated pose. |

## Promotion criteria

For every image and affected alias, verify exact exercise ID, source, frame order and geometry, equipment/contact/support, conservative variant, visual hierarchy, clipped/indistinct props at phone size, and fallback. Separately record visual consistency, movement accuracy, safety representation and mobile rendering using [Exercise Visual QA](../exercise-visual-qa.md). Require attributable review on the actual asset hash. The older line-art baseline remains unchanged; the breathing palette is a proposed style for these replacements, not blanket style acceptance or clinical approval. A named comparison is not an anonymous trial. Keep any unverified or mismatched candidate out of live exercise details.

Validate inventory drift with `node scripts/audit-exercise-art-rollout.mjs`. Following an intentional catalog change, inspect the mapping and refresh using `--write`. Use the existing `audit:movement-art` and `audit:movement-art-sources` checks; do not normalize or overwrite frozen assets to satisfy review.

## Draft validation

- Built and ran the complete npm regression suite and exercise coverage audit against this isolated preview. The coverage report had no scoped change and is not part of the PR.
- Integrity audit verifies eight frozen references and their source sheet, all 46 original PNG files and source paths, 47 catalog IDs, eight aliases, and the exact four candidate hashes in the inventory.
- Local built preview in Chromium and WebKit at 320×640, 375×640 and 390×844: decoded all four native 384×384 WebPs and both 320×184 original PNGs; candidate display widths 258/304/304 CSS px respectively; no horizontal overflow; 44px controls, direct anchoring, phase and original switching, and independent forced network-error fallbacks for both exercises. No physical iPhone or independent style/movement/safety review claimed. The production detail surface is unchanged and was not treated as a new-art QA pass.

## Follow-up: preview only (2026-12-07)

- Sit-to-stand: revised the starting illustration to separate the near hand from the seat. Exact candidate SHA-256: `0965e844df82ce4cd6cf7b04538935c7bfbab89ba94eb33afaf727d58e17bf3a`. The illustration may not be used as new movement guidance. The existing standing frame and canonical PNG are unchanged.
- Ran Chromium mobile simulation at 320/375/390 CSS px. The revised start rendered; clicking switched to standing and Original; aborting the revised WebP loaded the canonical PNG and removed the controls (all three widths). At the 320px viewport, visual inspection showed separation from the chair rim.
- Row: both unchanged WebP hashes match the tracked inventory. Both phases rendered at 258/304/304 CSS px. At 320px, the screenshots show the band joining the visible loop and the loop touching the post in both phases; a 19px source region occupies about 12.8 CSS px at the smallest width. This is legibility evidence only, not evidence of safe installation, correct movement or real-device acceptance.
