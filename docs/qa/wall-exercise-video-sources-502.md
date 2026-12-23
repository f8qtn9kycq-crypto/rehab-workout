# #502 — supplementary sources for existing wall exercises

User-provided sources, existing canonical `knee-wall-squat` (靠牆半蹲 / Wall mini squat) and `neck-wall-posture` (貼牆站立姿勢矯正 / Wall posture reset). Source and detail presentation only; no change to canonical guided exercise program, illustrations, doses, safety fields, recommendation or history/recording eligibility. Risk Tier 3 because this is exercise-source content.

## Initial source verification (2026-12-23; placement decision superseded below)

The parent PM personally opened and played the original YouTube clips, sampling visual frames and burned-in captions. The implementation used those observations, recorded in [#502](https://github.com/f8qtn9kycq-crypto/rehab-workout/issues/502); the implementer did not independently play the clips.

| Source | Observed scope | App decision |
| --- | --- | --- |
| [正確的靠牆深蹲你學會了嗎!](https://www.youtube.com/watch?v=2UeAYq2tOv0), @ReChilll_001 | Parent-observed paused frames from the original 0:31 player: [0:11](https://www.youtube.com/watch?v=2UeAYq2tOv0&t=11s), frontal standing caution against outward foot positioning; [0:20](https://www.youtube.com/watch?v=2UeAYq2tOv0&t=20s), side view, feet forward, deeper squat near a right angle with back against the wall and check mark. Publication date not verified. | External source link identifies the deeper variation; keep the original shallow, comfortable and pain-free App range. Do not adopt the source's depth, duration or dose. |
| [1個動作 讓你擁有好體態✨](https://www.youtube.com/watch?v=FPc4UQVOwC8), @ReChilll_001 | Parent-observed paused frames from the original 0:40 player: [0:24](https://www.youtube.com/watch?v=FPc4UQVOwC8&t=24s), side view, knees slightly bent, hips/back move toward wall; [0:32](https://www.youtube.com/watch?v=FPc4UQVOwC8&t=32s), wall-supported stance with both arms lifting. This is a variation, not equivalent to the App's static hold. Publication date not verified. | External link identifies a wall posture variation, not a replacement for the App's existing four steps. No adoption of the video's posture outcome claims, prescription or dose. |

Original player titles and channel display name 放筋鬆ReChill / @ReChilll_001 were parent-verified. No full transcript, complete playback review, medical verification, or source outcome claim adopted. The two URLs are normalized HTTPS watch URLs with no tracking parameters; The supplied squat video is the overview player by owner request. The later owner feedback (below) replaces the former `j9BIE5Pfpzw` lower-intensity reference with the verified Rehab My Patient shallow wall squat, and moves the supplied neck-wall-posture video into its single overview player. Search fallback remains available to the player if its URL is invalid. No autoplay.

The optional `supplementalVideoSources` field is separate from `alternateVideos`: it defaults to neutral source links. Later explicit owner-approved wall placements are the scoped exception. Bilingual source label and note are held with their URL and credit, so translated labels do not duplicate or change the target URL.

## Initial link-only verification scope (historical, not current-head evidence)

- Base: `0ff1734d0576883a3713b29cdab842e007b7ed41`. Exact baseline exercise objects compared: all 47; only the two exercises' source fields changed. Existing localized instructions/safety/recording fields untouched.
- Existing build, full npm test (including source scope checks in library-recording regression), exercise coverage 47/47, safety-i18n and diff check: local pass. Generated audit changed only timestamp/base metadata and was not committed.
- Local built SPA, Chromium/WebKit, 320/375/390 CSS px, both zh-TW/en: 12/12 matrix cases, each enters both details through real library search and checks an unrelated exercise. The exact new watch links open a separate window by keyboard, have noopener, no horizontal overflow, and at least 44px target height. Existing primary iframe identity/search href, steps, safety, adjustments, start, and record sections remain.
- Outbound YouTube requests intercepted with a synthetic response for local automation; browser tests verify exact links and app navigation only, not source availability or actual in-App playback. Native WebKit automation is not evidence of physical iPhone Safari.
- No user or personal records accessed. No art files, global player, safety/session/recording behavior, or data migration changed.
- Same-head CI, required Codex/Claude/PM reviews, Preview and production checks: pending until formal review/publishing. Clinical/human validation and physical-device playback not claimed.

No merge/deploy initiated in this implementation step.

## Owner-approved source placement follow-up (2026-12-23, 19:30 Taipei; superseded by later feedback)

The owner's later feedback accepted the previously reviewed artwork, requested the supplied deeper wall-squat demonstration as the main video and the existing `j9BIE5Pfpzw` demonstration as the lower-intensity alternative. The source-only update places one supplied main player in overview, preserves its credited direct source and warning, and moves the original player to adjustments with the original search fallback plus direct watch link. Video order is independent of art mappings. The separate approved art change places the shallow image above the original player after integration. The canonical source IDs, 2×8 / 5-second hold / 45-second rest, comfortable pain-free shallow instructions and safety rules are unchanged. The supplied wall-posture variation remains a supplemental external source, not a replacement for the static hold or its existing search fallback. The source-only PR must remain draft until the separate art changes reach production, followed by exact-head realignment and all required reviews. The integrated preview does not constitute clinical acceptance or permission to merge.

## Owner feedback after integrated preview (2026-12-23, 19:48 Taipei)

- The parent reviewer checked the former Lucy `j9BIE5Pfpzw` chapter list/transcript: no wall squat was shown. No timestamp can be claimed. It is archival metadata only and not displayed by the detail page.
- [Rehab My Patient – Half wall squat](https://www.youtube.com/watch?v=vSrxia0hZiY): parent-observed original-site player shows a 0:42 runtime, standing against the wall at 0:00 and shallow squat at 0:03, 0:06, 0:10 and 0:39. Description permits rising/lowering or holding. The complete source is relevant (0:00–0:42); this is video length, not a hold or training recommendation. The player uses the normalized video ID. The originally visible start-at-zero link was removed at the owner’s subsequent request (below); no unverified end parameter is applied.
- The supplied main ReChill deeper demonstration is retained and its instructional detail steps are aligned to the observed movement: feet forward, knees tracking toes, weight toward heels, controlled comfortable pain-free range without mandatory 90-degree depth. The original four localized instructions appear with the shallower alternative. The canonical guided routine, contraindications, dose and progression data are not changed. The owner selected removal of the duplicate source-link/note/detail text; the benefit and safety sections remain. Creator credit remains in player titles and source metadata.
- The supplied FPc4UQVOwC8 wall-posture variation is now the single overview player. Its title identifies the variation; the original static hold instructions remain the canonical exercise. No redundant external link or search-placeholder block is displayed with a valid embed.

Scope: source and detail-presentation only. No image files, image mappings, canonical exercise steps, session, dose or safety logic changed. Source-only PR remains draft pending approved artwork in production; the integrated review-only preview is separate.

## Corrective review follow-up

All three wall players retain one iframe each and no always-visible duplicate source link or warning. A native initially-collapsed playback-help disclosure offers the exact approved original watch URL on request. The owner’s 20:07 Taipei feedback removes the visible Rehab My Patient start-at-zero timestamp link below the alternative, retaining the embedded 0:42 source and its same on-demand recovery disclosure. An iframe load event does not establish playback and browsers do not reliably expose cross-origin player HTTP/decode errors. No YouTube IFrame API script is injected into the Rehab origin; the embedded player remains cross-origin. A missing/invalid URL uses the existing search fallback. Normal playback and blocked/unavailable playback can use the same on-demand recovery control without asserting failure from a URL check.

Step 1 now explicitly retains the feet slightly ahead of the wall setup cue observed at the original 0:20 paused frame, in both languages; no forced angle, dose or safety change. Earlier link-only and intermediate placement evidence above is historical; latest source-only head must receive current build, test, browser and formal review evidence.
