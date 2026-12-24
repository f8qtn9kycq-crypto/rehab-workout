# GYMEFIT ankle-related release references (#513)

Scope: two new library-only educational movements with no prescribed sets,
reps, holds, rests, or session duration. No automatic recommendation or guided
session. Record only actual activity, voluntarily. Existing exercise IDs,
assessment and safety gates remain unchanged.

## Calf

- [GYMEFIT: calf segment (4:19)](https://www.youtube.com/watch?v=HilapPJDS2A&t=259s)
  Observed paused frames: 3:44 apparatus; 4:19 seated hands support and both
  calves on rounded support; 4:34 skeleton ankle movement; 5:04 pressure caution.
  These are sampled anchors, not verified chapter boundaries. A full transcript
  was not available for verification. No source audio/still reproduced.
- Conservative adaptation: smooth soft foam roller instead of peanut-style
  apparatus, seated hips remain on the mat, both legs rest lightly. Gentle active
  dorsiflexion then neutral; no weight loading. HSS offers seated support but its
  raised-hip version is not reproduced.
- [HSS: How to use a foam roller](https://www.hss.edu/health-library/move-better/foam-roller-exercises)
  and [Asia University Hospital](https://www.auh.org.tw/NewsInfo/NewsArticle?no=459)
  are additional movement references. The selected low-pressure modification is
  the App's independent conservative adaptation, not an exact GYMEFIT prescription.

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
reference is the existing accepted breathing artwork; candidate approval remains
pending. Source PNGs are under `scripts/assets/movement-art-sources/overrides/gymefit-release/`.
The WebP encodes the source at full size; the existing normalizer makes the
canonical 320 × 184 PNG fallback. Both use explicit default framing sidecars
(`maxWidth=136`, `maxHeight=148`), enabling the existing deterministic
stored-DEFLATE format across Pillow compression implementations. Hosted CI
first failed byte comparison of the calf fallback; the sidecar repair preserves
the exact decoded RGB pixels of both earlier fallbacks. RGB SHA-256:
calf `30c88a5e7f4a4e966a629a784d036b81978738fba36c648cb09f907d8c10d0fe`,
quadriceps `3c73971e4a12529d24c6d33f93db504af5fad1d6798d210428a9e3ccade3fc69`.
No source, primary WebP or artwork geometry changed. Candidate hashes:

| ID | source PNG SHA-256 | WebP SHA-256 | canonical PNG SHA-256 |
| --- | --- | --- | --- |
| catalog-calf-foam-roller | b82bc4870c2235942ff1c813583a9a4b943ed3eaac085995888ac68ceeb2470d | e9afdafd67f1c00e202a17ed8fd7f7ca6ccf7a41e257e5b377d65e5e38146d74 | 62c92780c4cce7a5ef19a29dbfb85d5a8e7884286d2f099e89c09d19350d5b26 |
| catalog-quadriceps-foam-roller | 6a66b0ec40458758f4332d541570c2141eabcc47511c2796c25ae6e4af6cb1dc | b112da59237c94519e4cb9ed8bef26ffb7cbe15956790099d1cf943abcced115 | 5c89474e2247c475899ff7e28c61f6e2f20d39b82d2fd04c015b654f207eb5ae |

No clinical or human visual acceptance claimed. Before release, capture exact
candidate visual evidence, attributable owner approval, separate clinical/content
and Tier 3 exact-head review, CI, and production smoke checks.
