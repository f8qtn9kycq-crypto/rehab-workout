# First visible motion latency pilot — #523

Exact base 3108390919f01ebc20eea3ae8789172c866d055f. Scope: standing arm swings only; no source/geometry/frame-count/cadence contract changes. Bundle its small renderer, decode the existing native lazy picture near viewport (600px), wait for full image decode before animation, and after an already elapsed nominal phase paint neutral once before first real transition. Subsequent phases use the existing interval; no skipped frames. No offscreen renderer/worker/timer/draw. No extra controls. Other motion modules remain unchanged.

## Measured results

Native Chromium/WebKit, iPhone 13 viewport emulation, local HTTP source delay fixed at 100ms. Each group: 31 fresh browser contexts. Direct = enter viewport without intentional warmup. Near-warm = 300px before viewport, 400ms lead. Clock starts at 25% figure intersection; ends at first actual canvas change of ≥30 pixels with channel difference >8. This is a controlled local test, not public mobile network or real iPhone speed. P95 is the empirical 95th percentile (30th ordered sample of 31).

| Candidate | Direct P95 | Near-warm P95 | ≤200ms |
| --- | ---: | ---: | ---: |
| Chromium | 113ms | 139ms | 62/62 |
| WebKit | 160ms | 130ms | 62/62 |

Prior same-pilot bundled/decode variant with ordinary interval: direct C183/W230ms, near-warm C130/W127ms. This comparison is against the prior local variant, not competitor or production. New direct improvement on both engines; near-warm C variation +9ms, W +3ms. All 124/124 current samples ≤200ms. No hidden draws before entry in all near-warm trials. Pagehide after first neutral draw: C/W 2/2, no second draw and fallback remains visible.

Native full regression 36/36: all 40 direct contour frames; all 40 mounted vs isolated renderer, neutral exact, C exact and W only ≤2 pixels / one channel level difference; 24 profiles 121 draws each (three exact cycles), fixed head/feet unchanged; 8 lifecycle cases normal global pause/resume, reduced motion, source 404 and renderer initialization failure. Original asset unchanged. Build and npm regression passed. Physical iPhone, other animations, production network and all-exercise P95 not verified; no blanket 200ms guarantee.

Raw logs SHA256: timing JSON 71d8ab08368c2d1d38030e44263aceef4ec05b1b1b4a1a6bf3bcd1ba430cd72e; native JSON f89aca67dc1082de474acbb623fcbda3529854c73fe27f2b3d0c01397023b827; timing log c46d24c5cd8ebc0e919ed45de5e4a0c706b185fac5b85e10c708918662c5db07.

Reproduction: build, then `node scripts/standing-arm-swing-motion-browser-qa.cjs` and `node scripts/motion-firstpaint-native-qa.cjs` (Playwright native Chromium/WebKit, optional PW_PACKAGE, QA_DIST, QA_RESULT).

## Current-main revalidation — 2027-01-01 (Taipei)

Base cf5420253164ec66fe2dd9ff9f5b7708d3952b0e; aligned runtime tree c1f8242d2d8d0615fea7019c371acb7e57cc6801. All six scoped paths remain; no original asset changes or additional opted-in motion IDs. Corrected earlier 124-sample scope: current QA covers 31 fresh contexts per engine, locale and entry mode, 248 total. 100ms controlled source delay, iPhone 13-sized emulation, shoulder-filtered catalogue; first changed canvas pixels measured at 25% figure intersection. C TW direct/near-warm P95 109/137ms; C EN 110/141ms; W TW 159/128ms; W EN 160/132ms. 248/248 ≤200ms, overall max160ms, min72ms. Pagehide between neutral and first transition 4/4; native full regression 36/36, Build/full npm/coverage48/48/safety-i18n PASS. Public original, dose, cadence and safety behavior unmodified. No claim about physical iPhone, other motion IDs, cold unfiltered catalogue, production or global network SLA. Prior results above historical only.

Raw SHA256: timing JSON 318601d3723717cf90e68465e46816fe249a171a2e9ba2c7cba17553af5ad057; timing log 24279709e8584c8ea3cf074e40a93e986eabf336ef0440d539078b8848de79d6; native JSON 8831f9db75af3a568d712086f5918da585b4f433a13c7435140e90d6d3055b02; native log 4df315bbafeb514eb5f319ce51b30281c3e8846920c1b528345603acb73bad38.

## Latest-base controlled revalidation — 2027-01-01 14:01 Taipei

Base befc91c53ead09adefe01a35ebc2df5432d52eb3, runtime tree before evidence-only documentation append 730aabfee2aa6905e0981e13b5de2b50b831b3aa. The preceding measurements are historical. Same one-gesture opt-in, original asset, 100 ms controlled source delay, 31 fresh contexts per engine/locale/entry mode, shoulder-filtered catalogue, 25% viewport threshold and first actual changed pixels. C TW direct/near 114/139 ms; C EN 117/134 ms; W TW 160/129 ms; W EN 160/132 ms. **248/248 ≤200 ms**, min74/max163 ms; 4/4 pagehide cancels between neutral and first changed phase. Build/npm/coverage48/safety/art PASS. This is not a production, detail, cold unfiltered catalogue, global-network or physical-device SLA. Newer released bench press and chin tuck registrations preserved; actual mounted regression recorded in the final-head PR receipt.
Raw timing JSON 10ee6fefdde21b422c5fc2258caf5d9a6418e7b26be6353edeaa92d654e55163; raw timing log dc49a2508f73d3a28995e51705e50fd8f5873e843567806d6b46dab6811baf2b.

## Raw-time guard revalidation — 2027-01-01 16:32 Taipei

Independent QA identified rounding and sample-integrity gaps. The measurement now starts at IntersectionObserverEntry.time (not the delayed callback clock), uses unrounded first-draw and changed-frame timestamps, and rejects negative/nonfinite/out-of-order times, invalid frame counts/pixel changes, missing/duplicate trial IDs and error rows. A 200.4 ms single-sample P95 must fail. Guard positive 1/1 and negative 12/12 passed. No product/renderer/asset changes.

Same 100 ms local source delay, shoulder-filtered catalogue, 31 fresh samples per engine/locale/entry mode, 248 unique valid trials: **248/248 ≤200 ms**, min78.5/max164 ms (raw), C TW direct/near P95 116.10/141; C EN 112.40/135; W TW162/127; W EN160/132 ms. 4/4 pagehide cancellation; all actual motion appeared on second canvas draw. Values are canvas-pixel observation, not physical display scanout or an all-exercise/cold unfiltered/network SLA. Prior rounded summaries superseded for timing acceptance. Raw JSON 0b5190fe5e6091e2093f7f742a8b587e13783c76739e8a430c7986485f38cb90; log 091b4c5ef1340708ec1d191e55b1a5812ffab26c70f6d5dea17af91f99f3fafe.
