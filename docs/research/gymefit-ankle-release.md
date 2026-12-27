# GYMEFIT ankle-related release references (#513)

Scope of this independent slice: one new library-only quadriceps movement with no prescribed sets,
reps, holds, rests, or session duration. No automatic recommendation or guided
session. Record only actual activity, voluntarily. Existing exercise IDs,
assessment and safety gates remain unchanged.

The calf reference is deferred in #514 pending corrected-image owner acceptance and fresh independent review. The original source observations are retained on #513 and #514; no calf exercise or asset is introduced here.

## Quadriceps

- [GYMEFIT: quadriceps (6:29)](https://www.youtube.com/watch?v=HilapPJDS2A&t=389s)
  6:29–7:09 skeleton and tools observed; exact human posture not verified.
  No video end parameter inferred.
- [HSS foam roller exercises](https://www.hss.edu/health-library/move-better/foam-roller-exercises),
  [Asia University Hospital](https://www.auh.org.tw/NewsInfo/NewsArticle?no=459),
  and [NHS Bexley knee pain](https://msk-bexley.nhs.uk/conditions/knee-pain/patellofemoral-pain-syndrome-pfps)
  support the separately adapted prone forearm-supported movement; pressure is
  light, on anterior thigh muscle only, small fore-aft range away from joints.
- Use both thighs on the roller, supported by forearms and feet. No manual
  therapy force, weighted or hard tool, stretching into pain, or clinical efficacy claims.

## Illustration provenance and status

Original generated candidate art, not copied video frames. The breathing-style
reference is the existing accepted breathing artwork. The owner approved the original quadriceps art in [#513, recorded 2026-12-24](https://github.com/f8qtn9kycq-crypto/rehab-workout/issues/513#issuecomment-8030935897); exact source/WebP/fallback bytes are unchanged from #514. Source PNG is under `scripts/assets/movement-art-sources/overrides/gymefit-release/`.
The WebP encodes the source at full size; the existing normalizer makes the
canonical 320 × 184 PNG fallback. The source uses the explicit default framing sidecar
(`maxWidth=136`, `maxHeight=148`), enabling the existing deterministic
stored-DEFLATE format across Pillow compression implementations. The quadriceps
canonical fallback decoded RGB SHA-256: `3c73971e4a12529d24c6d33f93db504af5fad1d6798d210428a9e3ccade3fc69`.
No source, primary WebP or artwork geometry changed. Candidate hashes:

| ID | source PNG SHA-256 | WebP SHA-256 | canonical PNG SHA-256 |
| --- | --- | --- | --- |
| catalog-quadriceps-foam-roller | 6a66b0ec40458758f4332d541570c2141eabcc47511c2796c25ae6e4af6cb1dc | b112da59237c94519e4cb9ed8bef26ffb7cbe15956790099d1cf943abcced115 | 5c89474e2247c475899ff7e28c61f6e2f20d39b82d2fd04c015b654f207eb5ae |

Owner visual acceptance applies only to the unchanged quadriceps image, not to clinical content or a later image. Claude #514 [review](https://github.com/f8qtn9kycq-crypto/rehab-workout/pull/514#issuecomment-8045510220) passed the quadriceps image with a P2 phase-cue/arrow observation and noted general safety wording for clinical/source review. These points remain explicit for fresh exact-head independent review and PM disposition; no clinical or real-device certification claimed. The split does not carry forward #514’s overall HOLD or prior AI verdict as a new PASS. Before release, fresh Tier 3 exact-head review, CI, relevant clinical/content evidence, mobile/browser and production verification remain required.
