# Serratus wall push motion candidate (local)

Base: `3108390919f01ebc20eea3ae8789172c866d055f`. Scope: only the approved `shoulder-neck-serratus-wall-push` illustration renderer/registry/regression. No exercise wording, dose, data, or source file changed. Original WebP and PNG remain fallback.

- WebP SHA256: `837c4ed4e028af9a0a754636cec673ae3784ac0594b3ac72778360a7990e0fd6` (1654 × 951, two registered 827 × 951 panels).
- PNG SHA256: `af3b49912495538098662a47dc1c4bc949fcb7f5c65c4de0a4777bda3ab753d7`.
- Geometry: the authored upper-back contour moves left about 6–13 source pixels at representative rows, near axilla moves right 2–6 pixels, hips/waist unchanged. The animation uses a continuous monotonic row-local warp, not rotating disconnected body segments. Hand, neck, lower trunk, foot and wall anchors are locked; the teal arrow cue is secondary to actual body pixels. The measured widest terminal shoulder contour change is 8 of 414 canvas pixels versus 9 authored; no exaggeration. 40 frames, 21 unique phases, symmetric cycle. The playback speed is illustrative, not a prescription.
- Native direct frame evidence (Chromium/WebKit): neutral exact decoded source; eight contact/anchor ROIs equal source every phase; maximum authored outer-edge error 2/1 canvas pixels. No new detached exterior silhouette components; no changes outside the designated upper-body patch; all pixels opaque. Decoded renderer timing is not network load latency.

Reproduce: `npm run build`, `npm test`, `node scripts/serratus-wall-push-motion-browser-qa.cjs` (requires installed Playwright Chromium/WebKit; set `QA_RESULT` to save raw geometry and profile results).

Clinical qualification, physical iPhone validation, independent Tier3 review and production acceptance are not established by local automated QA.

## Final native result

- `npm run build`, `npm test`, exercise coverage audit 48/48: passed. No original asset diff.
- Chromium + WebKit native QA 36/36: 2 direct × 40 frames; 24 actual catalogue/detail mobile profiles (320/375/390, TW/EN), each 121 draws repeating three deterministic complete cycles, eight fixed contact/anchor ROIs; 10 lifecycle cases (five per engine), including offscreen pause/resume, reduced motion, existing global stop/resume, source 404 to PNG fallback, renderer 404 to WebP fallback. No horizontal overflow, uncaught page errors or training/manual-workout storage writes.
- Measured shoulder contour minimum–maximum for actual mobile surfaces: catalogue 2.46–3.14 CSS px; detail 4.91–5.93 CSS px. At the narrowest 320px viewport the physical displacement is subtle; original-source teal arrows meaningfully reinforce it. Native frame-0/20 screenshots show the cue is distinct even on the narrow card, not a substitute for the continuous body deformation. Do not claim physical-device visual acceptance or increase ROM to make the animation more obvious.
- Native decoded renderer construction ≈3 ms each engine; maximum measured per-frame prepare + draw (local sample) 4.9 ms Chromium / 9.0 ms WebKit. Not a network P95 measurement.
- Raw QA JSON SHA256 `535647e7e658ca9ddf8d1194e3b8bae4c6ebadb9a350a8335a2378f1d87375ad`; retained local `qa-artifacts/native.json`. Contact sheets and exact narrow mobile rendered screenshots retained locally in `qa-artifacts/`.

## Superseding exterior-contour QA correction

The earlier exterior flood neighbor lookup added the full linear index plus a second row offset. Corrected lookup uses local column + one row offset; record **all** exterior secondary components. The exact runtime/source is unchanged. The original wall's sampled background minima are 196–198, so the source-calibrated foreground threshold is 185 (not a generic white-background threshold); this includes light skin/shirt details while excluding the beige wall, with dark170 retained as a second strict contour diagnostic. Both native engines pass 40/40 phases with zero secondary exterior components at both thresholds, all original contact/source/endpoint assertions still pass. Deterministic negative control: 144-pixel light foreground ring with enclosed isolated spot gives `[144]`; adding two exterior light foreground pixels gives `[144,2]` (would fail exact no-new-component gate). Corrected geometry-only 2/2 raw JSON SHA256 `e99ca214cf5b103b6a97c0004cddf29800f929ecb5a893c30ae0d5927e2a4a5c`, retained `qa-artifacts/corrected-final-geometry.json`. Reproduce `QA_GEOMETRY_ONLY=1 QA_RESULT=... node scripts/serratus-wall-push-motion-browser-qa.cjs` against the existing built runtime; default full QA matrix remains unchanged. This supersedes only the earlier exterior contour assertion, not prior unrelated runtime checks. No old review verdict is transferred to this test revision.
