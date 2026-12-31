# Breathing-style exercise art: shared body and paired poses

Use for new artwork explicitly assigned the Breathing look. This is an art profile, not an exercise prescription or permission to publish. Do not replace the legacy frozen style, its hashes, or its runtime mappings.

## 1. Separate visual and motion references

- **Style anchor:** pin an approved Breathing runtime asset and its SHA (for example `public/breathing/assets/exercises/seated-breath-pose.webp` and `supine-9090-supported-pose.webp`). Compare low-saturation flat colors, simple outlines, economical folds and facial details, character scale, and calm negative space. A colored WebP transcode of the old line drawing does not qualify.
- **Motion anchor:** read the canonical exercise steps and safety notes. For each phase record source URL, timestamps or stills, body/support contact, equipment, joint direction, and what is intentionally outside the drawing. Prefer a primary demonstration. Identify if the reviewer actually viewed the source; metadata or a transcript alone cannot confirm hand angles or off-floor clearance.
- **Scope:** note exercise ID, approved surfaces, fallback and any old asset/mapping that must be kept. Keep private owner reference images in the authorized workspace; do not add them to public tickets or artifacts.

## 2. Build one editable body before making variants

For movements in the same stance and camera view, make one body master. Match the approved character and view, not fixed universal body ratios. Use consistent head and visible neck, hair, torso, clothing, legs, footwear, camera, canvas, and props. Freeze what should stay put and make a separate movement layer with enough overlap to join naturally at the shoulder or hip. For a completely different posture, build a new pose master using the same character design rather than pasting incompatible geometry.

For prone Y/T/W, lock head and forehead support, waist, legs, rear shoe views, and camera across the six panels. Edit shoulder/sleeve, arms, hands, ground shadows and any motion cue only where needed. Use same-view anatomical mirroring, not a literal horizontal pixel flip of an oblique view. Before coloring, review an unobstructed skeleton or silhouette: shoulder anchor, elbow, wrist and fingertip. Where the source calls for a neutral wrist, align forearm, wrist and hand without a bend; verify palm orientation separately.

For a local correction, use a named mask/layer and keep pixels outside it unchanged. At native size inspect both shoulder-to-sleeve joins, wrists and hairline, with special attention to pale halos, hard patch seams and double outlines. A good order is silhouette, hand/joint orientation, then color and seams. Save the allowed editable source (or layers/masks and an exact reproducible recipe), approved output, and provenance outside temp-only paths before release.

## 3. Show motion, not two unrelated pictures

- **Default to one view** when there is no visible phase to distinguish; do not invent movement. For a visible action, **start with two poses: left start / right finish**, at equal framing and camera. Two is not a maximum. Add a view only if it reveals a meaningful intermediate stage, alternate angle, support contact, or direction not clear from the main view(s). Keep same-angle stages in movement order and identify an alternate angle as a view of the same stage, not another step.
- Count poses/views separately from files: one WebP may contain several panels, and extra files do not make an extra phase. Keep the main library/search images readable on a phone; prefer optional detail views when adding panels to the default image would shrink the useful cues. Use approved proportions for each surface, not obligatory extra framing. Y/T/W's 2:1 pairs are an example, not a universal canvas.
- For a small off-floor lift, keep torso/support fixed and use a clear gap between the moved limb and its ground shadow in the right frame. Pick a camera angle that shows the gap and preserves limb geometry. Do not draw floor-plane hand arrows to imply moving up. If using a shoulder-blade cue, place it on the upper back and aim toward the spine, not the hands.
- At measured phone card size, the user should be able to tell what moves, what stays still, and in what direction without reading a paragraph. If a hand angle or floor gap disappears, correct the view or crop before adding text.
- Reuse the exact accepted WebP across approved library, search and detail surfaces where appropriate. A multi-variant detail may show one representative image at a time while library/search reuse the approved representative asset. Keep safety notes, instructions, identity, history, and fallback behavior unless the ticket explicitly changes them.

## 4. Make verification reusable

Record one line per variant with exercise/pose, chosen style reference/hash, movement source/time, master+mask version, fixed anchors, changed parts, runtime path/hash, and exact PR SHA. Verify lossless decoded-pixel parity when encoding from an approved raster. Check masks for unchanged exterior pixels and every phase and supplemental view for correct order, clipping, overflow, localized names, and image-error behavior at 320/375/390 CSS px; record actual image widths. For each shipped supplemental view, identify the cue it clarifies and record the exact file/hash (and panel index when several views share a file).

Record **style, movement, safety depiction, and rendering separately**. Human demo approval binds only to the exact displayed artwork and does not replace the repository's required independent source and code review. Likewise rendering or a green CI does not establish pose accuracy. Prepare reviewers with the pinned public style anchor and permitted, timecoded primary-source evidence before requesting review; report an evidence gap instead of declaring Pass. Do not edit pixels simply because a reviewer could not access a source. Use the existing PR, product and release gates.
