import type { Exercise } from '../types/rehab';

type ExerciseDisplayFields = Pick<
  Exercise,
  | 'title'
  | 'description'
  | 'detail'
  | 'steps'
  | 'durationText'
  | 'benefits'
  | 'cautions'
  | 'stopRules'
  | 'regressions'
  | 'progressions'
>;

const sharedCautions = {
  shoulder: ['Keep the movement slow and controlled.', 'Stay below sharp pain or numbness.'],
  hip: ['Keep the pelvis steady.', 'Use support if balance feels uncertain.'],
  shoulder_neck: ['Move gently and avoid forcing the neck.', 'Stop if symptoms travel into the arm.'],
  knee: ['Keep the knee comfortable and controlled.', 'Avoid deep bending or impact.'],
  ankle: ['Use a chair or wall for support.', 'Stop if balance feels unsafe.'],
};

const sharedStopRules = [
  'Stop for sharp pain, numbness, dizziness, or symptoms that clearly worsen.',
  'Stop if pain rises above a comfortable level or movement quality drops.',
];

const sharedRegressions = ['Use a smaller range of motion.', 'Reduce repetitions or use extra support.'];
const sharedProgressions = ['Add repetitions only if pain stays below 3/10.', 'Move more slowly before adding load.'];

const exerciseEnglishContent: Record<string, Partial<ExerciseDisplayFields>> = {
  'shoulder-flexion': {
    title: 'Shoulder flexion raise',
    description: 'Slowly raise the arm forward while seated or standing.',
    detail: 'Use a comfortable, pain-free range to restore shoulder motion gently.',
    steps: ['Sit or stand tall.', 'Raise the arm forward slowly.', 'Pause for 2 to 3 seconds.', 'Lower with control and avoid shrugging.'],
    benefits: 'Supports shoulder mobility and gentle front-shoulder activation.',
    durationText: 'About 5 min',
  },
  'shoulder-scapular-squeeze': {
    title: 'Scapular squeeze',
    description: 'Gently draw the shoulder blades back and down while seated.',
    detail: 'Builds shoulder blade control for steadier shoulder movement.',
    steps: ['Sit tall with hands relaxed.', 'Draw shoulder blades back and down.', 'Hold for 5 seconds.', 'Relax without shrugging.'],
    benefits: 'Builds upper-back strength and posture control.',
    durationText: 'About 5 min',
  },
  'shoulder-external-rotation-band': {
    title: 'Band shoulder external rotation',
    description: 'Use a resistance band for controlled shoulder external rotation.',
    detail: 'Strengthens the rotator cuff when basic shoulder control is comfortable.',
    steps: ['Keep the elbow bent at 90 degrees near the body.', 'Hold a light band.', 'Rotate the forearm outward slowly.', 'Return with control.'],
    benefits: 'Improves rotator cuff strength and shoulder stability.',
    durationText: 'About 6 min',
  },
  'shoulder-standing-arm-swings': {
    title: 'Standing arm swings',
    description: 'Gently swing both arms as a warm-up.',
    detail: 'Uses easy motion to increase shoulder and upper-back readiness.',
    steps: ['Stand tall with arms relaxed.', 'Swing arms forward to a comfortable height.', 'Let them return and swing slightly back.', 'Continue for 30 to 60 seconds.'],
    benefits: 'Warms the shoulder before more focused movement.',
    durationText: '30 to 60 sec',
  },
  'shoulder-internal-rotation-band': {
    title: 'Band shoulder internal rotation',
    description: 'Use a light band to train shoulder internal rotation.',
    detail: 'Builds shoulder control with slow, low-resistance movement.',
    steps: ['Stand sideways with elbow bent at 90 degrees.', 'Keep the elbow near the body.', 'Pull the hand inward slowly.', 'Return with control.'],
    benefits: 'Supports shoulder stability and rotator cuff control.',
    durationText: '2 sets of 10 to 15 reps',
  },
  'hip-flexion-seated': {
    title: 'Seated hip flexion',
    description: 'Lift one knee gently while seated.',
    detail: 'Trains hip flexion for walking, stairs, and daily movement.',
    steps: ['Sit near the front of a chair.', 'Lift one knee toward the chest slowly.', 'Pause for 2 to 3 seconds.', 'Lower and alternate sides.'],
    benefits: 'Improves hip flexor control and leg lifting ability.',
    durationText: 'About 5 min',
  },
  'hip-abduction': {
    title: 'Hip abduction',
    description: 'Raise the leg to the side while lying down or holding a chair.',
    detail: 'Strengthens the side hip muscles for gait and standing stability.',
    steps: ['Lie on your side or hold a chair.', 'Raise the leg to the side slowly.', 'Pause for 2 seconds.', 'Lower while keeping the pelvis steady.'],
    benefits: 'Builds glute strength for steadier walking.',
    durationText: 'About 6 min',
  },
  'glute-bridge': {
    title: 'Glute bridge',
    description: 'Lift the hips from a lying position to strengthen the glutes.',
    detail: 'Trains hip and trunk control for standing and walking.',
    steps: ['Lie on your back with knees bent.', 'Lift the hips into a bridge.', 'Hold for 3 to 5 seconds.', 'Lower slowly.'],
    benefits: 'Strengthens glutes and trunk support.',
    durationText: 'About 6 min',
  },
  'hip-clamshell': {
    title: 'Clamshell',
    description: 'Open the top knee while lying on your side.',
    detail: 'Targets side-hip control with a small, supported movement.',
    steps: ['Lie on your side with knees bent.', 'Keep feet together.', 'Open the top knee slowly.', 'Lower with control.'],
    benefits: 'Improves hip stability for walking and standing.',
    durationText: '3 sets per side',
  },
  'hip-sit-to-stand': {
    title: 'Sit to stand',
    description: 'Practice standing up from a chair with control.',
    detail: 'Builds practical leg and hip strength for daily activity.',
    steps: ['Sit near the front of a sturdy chair.', 'Place feet under the knees.', 'Lean forward slightly and stand.', 'Sit back down slowly.'],
    benefits: 'Strengthens the legs and improves transfer confidence.',
    durationText: '2 to 3 sets of 8 to 10 reps',
  },
  'shoulder-wall-slide': {
    title: 'Wall slide',
    description: 'Slide the arms along a wall within a comfortable range.',
    detail: 'Trains shoulder motion and posture with wall feedback.',
    steps: ['Stand with back near a wall.', 'Place forearms or hands on the wall.', 'Slide upward slowly.', 'Return without forcing range.'],
    benefits: 'Improves shoulder mobility and posture control.',
    durationText: '2 to 3 sets of 10 reps',
  },
  'shoulder-neck-thoracic-extension-chair': {
    title: 'Chair-supported thoracic extension',
    description: 'Use a sturdy chair to gently move the upper back without forcing the neck backward.',
    detail: 'Keep the movement in the upper back and return before the neck feels strained.',
    steps: ['Sit on a sturdy chair.', 'Cross your arms over your chest and look forward.', 'Gently extend the upper back over the chair back.', 'Return upright and breathe normally.'],
    benefits: 'Supports comfortable upper-back mobility for shoulder-neck movement.',
    durationText: '5 reps',
  },
  'shoulder-neck-band-row-low': {
    title: 'Low band row',
    description: 'Use light resistance to build controlled shoulder-blade and upper-back endurance.',
    detail: 'Keep the band anchored securely and the elbows close to the body.',
    steps: ['Anchor a light band at chest height.', 'Sit or stand tall with the neck relaxed.', 'Pull the elbows back slowly without shrugging.', 'Return with control.'],
    benefits: 'Builds low-load scapular and upper-back endurance.',
    durationText: '2 sets of 8 reps',
  },
  'shoulder-neck-serratus-wall-push': {
    title: 'Wall serratus push',
    description: 'Use a wall to practise gentle shoulder-blade forward control.',
    detail: 'Keep the ribs and pelvis steady and avoid shrugging or arching the back.',
    steps: ['Stand facing a wall with hands at chest height.', 'Keep the body tall and elbows softly bent.', 'Press gently so the shoulder blades glide forward.', 'Return and breathe normally.'],
    benefits: 'Builds low-load serratus and scapular control.',
    durationText: '2 sets of 8 reps',
  },
  'shoulder-neck-chin-tuck': {
    title: 'Chin tuck',
    description: 'Gently draw the chin backward to align the neck.',
    detail: 'Supports neck posture and deep neck muscle control.',
    steps: ['Sit or stand tall.', 'Look forward.', 'Gently glide the chin backward.', 'Hold briefly and relax.'],
    benefits: 'Helps reduce forward-head posture strain.',
    durationText: '3 to 5 min',
  },
  'neck-isometric': {
    title: 'Neck isometric hold',
    description: 'Use gentle hand pressure while the neck stays still.',
    detail: 'Builds neck stability without large movement.',
    steps: ['Sit tall.', 'Place a hand on the head.', 'Press gently without moving the neck.', 'Hold briefly and relax.'],
    benefits: 'Improves gentle neck strength and control.',
    durationText: '1 to 3 rounds daily',
  },
  'upper-trap-stretch': {
    title: 'Upper trapezius stretch',
    description: 'Gently stretch the side of the neck.',
    detail: 'Uses a mild stretch to ease shoulder-neck tension.',
    steps: ['Sit tall.', 'Tilt the head gently to one side.', 'Keep the shoulder relaxed.', 'Hold without pulling hard.'],
    benefits: 'May ease neck and upper-shoulder tightness.',
    durationText: '3 reps per side',
  },
  'pec-doorway-stretch': {
    title: 'Doorway chest stretch',
    description: 'Use a doorway or wall to gently stretch the chest.',
    detail: 'Helps open the front of the chest without aggressive shoulder loading.',
    steps: ['Place the forearm on a doorway or wall.', 'Step forward gently.', 'Keep the shoulder relaxed.', 'Hold a mild stretch.'],
    benefits: 'Supports posture and shoulder comfort.',
    durationText: '30 sec per side',
  },
  'neck-heat-relax': {
    title: 'Heat and relaxation position',
    description: 'Use comfortable positioning and gentle heat for relaxation.',
    detail: 'A low-intensity recovery option for shoulder-neck tension.',
    steps: ['Find a comfortable supported position.', 'Apply gentle heat if appropriate.', 'Keep breathing slow.', 'Stop if heat feels uncomfortable.'],
    benefits: 'Supports relaxation before or after gentle movement.',
    durationText: '15 min',
  },
  'neck-rotation-stretch': {
    title: 'Neck rotation stretch',
    description: 'Turn the head gently side to side.',
    detail: 'Maintains comfortable neck rotation without forcing range.',
    steps: ['Sit tall.', 'Turn the head slowly to one side.', 'Pause briefly.', 'Return and repeat on the other side.'],
    benefits: 'Supports neck mobility and comfort.',
    durationText: '5 reps per side',
  },
  'neck-wall-posture': {
    title: 'Wall posture reset',
    description: 'Stand near a wall to practice relaxed alignment.',
    detail: 'Uses wall feedback for posture awareness without strain.',
    steps: ['Stand with back near a wall.', 'Relax shoulders down.', 'Gently lengthen the neck.', 'Breathe slowly for several breaths.'],
    benefits: 'Builds posture awareness and relaxation.',
    durationText: '3 min',
  },
  'knee-rice-care': {
    title: 'Knee RICE care',
    description: 'Use rest, ice, light compression, and elevation for short-term knee comfort.',
    detail: 'A recovery option for acute knee irritation; it is not a diagnosis or cure.',
    steps: ['Rest from painful activity.', 'Use ice if appropriate.', 'Use light compression if comfortable.', 'Elevate the leg and monitor symptoms.'],
    benefits: 'Supports short-term comfort while avoiding painful loading.',
    durationText: '15 to 20 min',
  },
  'knee-straight-leg-raise': {
    title: 'Straight leg raise',
    description: 'Lift a straight leg while lying down.',
    detail: 'Strengthens the thigh while keeping the knee relatively still.',
    steps: ['Lie down with one knee bent and the other leg straight.', 'Tighten the thigh gently.', 'Lift the straight leg slowly.', 'Lower with control.'],
    benefits: 'Builds quadriceps strength with low knee motion.',
    durationText: 'About 6 min',
  },
  'knee-wall-squat': {
    title: 'Wall mini squat',
    description: 'Do a shallow wall-supported squat.',
    detail: 'Trains leg strength with support and limited knee bend.',
    steps: ['Stand with back against a wall.', 'Keep feet slightly forward.', 'Bend the knees only a little.', 'Return to standing with control.'],
    benefits: 'Builds controlled leg strength without deep knee flexion.',
    durationText: 'About 6 min',
  },
  'knee-hamstring-curl': {
    title: 'Standing hamstring curl',
    description: 'Bend the knee while holding a chair for support.',
    detail: 'Strengthens the back of the thigh with a controlled standing movement.',
    steps: ['Hold a sturdy chair.', 'Stand tall.', 'Bend one knee to bring the heel back.', 'Lower slowly and switch sides.'],
    benefits: 'Supports knee control and hamstring strength.',
    durationText: 'About 5 min',
  },
  'knee-calf-raise': {
    title: 'Knee-friendly calf raise',
    description: 'Rise onto the toes while holding support.',
    detail: 'Builds calf and lower-leg strength with a stable setup.',
    steps: ['Hold a chair or wall.', 'Stand tall.', 'Rise slowly onto the toes.', 'Lower with control.'],
    benefits: 'Supports lower-leg strength and walking tolerance.',
    durationText: '2 sets of 12 reps',
  },
  'ankle-circles': {
    title: 'Seated ankle circles',
    description: 'Move the ankle in slow circles while seated.',
    detail: 'A gentle mobility drill for ankle range of motion.',
    steps: ['Sit with support.', 'Lift one foot slightly.', 'Circle the ankle slowly.', 'Repeat both directions.'],
    benefits: 'Improves ankle mobility with low load.',
    durationText: '3 sets per side',
  },
  'ankle-alphabet': {
    title: 'Seated ankle alphabet',
    description: 'Draw letters with the foot while seated.',
    detail: 'Uses varied gentle motion to improve ankle control.',
    steps: ['Sit with the foot lifted slightly.', 'Draw letters with the toes.', 'Move slowly and comfortably.', 'Rest if the ankle feels tired.'],
    benefits: 'Improves ankle mobility and control.',
    durationText: '1 to 2 sets per side',
  },
  'ankle-band-inversion-eversion': {
    title: 'Band ankle inversion and eversion',
    description: 'Use a band to gently strengthen side-to-side ankle motion.',
    detail: 'Trains ankle control with light resistance.',
    steps: ['Sit with the leg supported.', 'Place a light band around the foot.', 'Move the foot inward and outward slowly.', 'Return with control.'],
    benefits: 'Builds ankle strength and control.',
    durationText: '3 sets per side',
  },
  'ankle-single-leg-stand': {
    title: 'Supported single-leg stand',
    description: 'Practice standing on one leg while holding support.',
    detail: 'Builds balance while keeping a chair or wall available.',
    steps: ['Stand near a chair or wall.', 'Hold support lightly.', 'Lift one foot.', 'Hold briefly, then switch sides.'],
    benefits: 'Improves supported balance and ankle stability.',
    durationText: '3 rounds per side',
  },
  'ankle-calf-raise': {
    title: 'Standing calf raise',
    description: 'Raise the heels while standing with support.',
    detail: 'Strengthens the calf and ankle with a stable setup.',
    steps: ['Hold a chair or wall.', 'Rise onto the toes.', 'Pause briefly.', 'Lower slowly.'],
    benefits: 'Builds calf strength for walking and balance.',
    durationText: '3 sets of 20 reps',
  },
  'ankle-gastrocnemius-stretch': {
    title: 'Wall gastrocnemius stretch',
    description: 'Stretch the back of the calf with the back knee straight and heel down.',
    detail: 'This straight-knee version describes a gastrocnemius-focused calf stretch with stable wall support.',
    steps: ['Face a wall and place both hands on it.', 'Step one foot back with the heel down and knee straight.', 'Lean toward the wall until you feel a gentle calf stretch.', 'Hold for 20 to 30 seconds, then switch sides.'],
    benefits: 'Supports gentle calf flexibility and ankle range of motion.',
    durationText: '2 rounds per side, 20 to 30 seconds each',
  },
  'ankle-soleus-stretch': {
    title: 'Wall soleus stretch',
    description: 'Stretch the deeper calf with the back heel down and knee slightly bent.',
    detail: 'This bent-knee version describes a soleus-focused calf stretch with stable wall support.',
    steps: ['Face a wall and place both hands on it.', 'Step one foot back and keep the heel down.', 'Bend the back knee slightly and lean forward slowly.', 'Hold the gentle stretch for 20 to 30 seconds, then switch sides.'],
    benefits: 'Supports gentle deeper-calf flexibility and ankle range of motion.',
    durationText: '2 rounds per side, 20 to 30 seconds each',
  },
  'ankle-seated-soleus-raise': {
    title: 'Seated bent-knee calf raise',
    description: 'Lift both heels slowly while seated with the knees bent.',
    detail: 'A low-load starting option for calf and ankle strength before supported standing raises.',
    steps: ['Sit on a sturdy chair with both feet flat.', 'Keep the knees about 90 degrees bent.', 'Lift both heels slowly and pause briefly.', 'Lower with control and keep breathing.'],
    benefits: 'Builds lower-leg support with a stable seated setup.',
    durationText: '2 sets of 10 reps',
  },
  'ankle-single-leg-reach': {
    title: 'Supported single-leg reach',
    description: 'Reach with one leg while staying supported.',
    detail: 'A more advanced ankle control drill that should stay supported.',
    steps: ['Stand near a chair or wall.', 'Shift weight onto one leg.', 'Reach the other foot lightly in different directions.', 'Return to center with control.'],
    benefits: 'Challenges ankle proprioception and balance control.',
    durationText: '3 sets per side',
  },
  'catalog-prone-ytw': {
    title: 'Prone Y T W',
    description: 'Lie face down and gently lift and lower the arms in Y, T and W shapes without weights.',
    detail: 'Based on The Active Life demonstration, for browsing and recording only; guided training is unavailable. The original demonstration specifies no sets, reps, holds or rest periods. Record what you actually completed; video length is not a training dose.',
    steps: ['Lie face down on a stable surface. Rest the forehead on folded clothing if needed, keeping the neck neutral and breathing freely.', 'Y: Reach the arms diagonally overhead with thumbs up. Lift slightly off the floor, then lower with control.', 'T: Extend the arms out to the sides, thumbs up. Lift slightly, then lower slowly.', 'W: Bend the elbows near the sides. Lift the arms slightly, then lower with control; avoid lifting the head or arching the back.'],
    durationText: 'No prescribed dose; record the amount actually completed',
    benefits: 'Provides a bodyweight reference for shoulder-blade and upper-back movement control.',
    cautions: ['Y includes overhead reaching and is not a default for shoulder discomfort. Do not force height or a painful range.', 'Use no weights. Avoid shrugging, holding your breath, lifting the head or arching the back. Do not force lying prone or getting on and off the floor.', 'Regress or rest when pain exceeds 3/10. Follow professional guidance for postoperative or existing movement restrictions.'],
    stopRules: ['Stop for pain of 6/10 or higher, sharp pain or clearly worsening symptoms.', 'Stop for numbness, weakness, dizziness or breathing discomfort and consult a physician or physical therapist. Do not train with red-flag symptoms.'],
    regressions: ['Reduce the lifting range. Skip any shape you cannot perform comfortably rather than forcing the full sequence.', 'If lying prone is uncomfortable, stop this exercise and consult the seated scapular squeeze reference.'],
    progressions: ['Improve unloaded movement stability and controlled lowering first. Check with a qualified professional before adding weight or training volume.'],
  },
  'catalog-bench-press': { title: 'Dumbbell bench press', description: 'Press light dumbbells from the chest with control.', detail: 'A catalog-only resistance example; guided training is not available yet.', steps: ['Lie on a stable surface with feet supported.', 'Press the dumbbells slowly from the chest.', 'Keep the elbows from flaring excessively.', 'Lower the dumbbells with control.'], benefits: 'Provides a chest and upper-body pushing reference.', durationText: '2 sets of 8 reps' },
  'catalog-shoulder-press': { title: 'Barbell shoulder press', description: 'Use a controllable light barbell for a standing front shoulder press.', detail: 'Catalog-only resistance content; do not use as a default recommendation when shoulder symptoms are present.', steps: ['Stand with stable feet and a steady torso.', 'Start with the barbell in front of the body at chin-to-shoulder height, never behind the neck.', 'Press only through a comfortable, controlled range.', 'Lower slowly to the starting position in front of the body.'], benefits: 'Provides an upper-body pushing reference.', durationText: '2 sets of 8 reps' },
  'catalog-worlds-greatest-stretch': {
    "title": "World’s greatest stretch",
    "description": "Combine a rear-knee-off-floor lunge, supported on the rear forefoot, with an elbow lowering and thoracic rotation.",
    "detail": "The rear-knee-off-floor version of World’s Greatest Stretch, for browsing and recording completed exercise. Excluded from guided training and conservative recommendations. Extend the rear leg back with the ball of the foot supported and heel lifted. Requires safe floor transfers and steady hand and foot support. Do not chase depth or arm height.",
    "steps": [
      "On a non-slip surface with both hands supporting you, step the right foot forward outside the right hand and plant the whole foot. Extend the left leg back, support the ball of the left foot with the heel lifted, and keep the left knee off the floor without locking it. Check that the hands and feet can bear weight steadily.",
      "Keep the left hand supported and slowly lower the right elbow toward the inside of the right foot while keeping the left knee off the floor. Use only a comfortable range and pause for up to 5 seconds; do not force elbow contact or press the hips down.",
      "Let the right knee open slightly outward within a controlled range while keeping the whole right foot planted. Do not push the knee with the elbow; keep the rear forefoot and left hand supported.",
      "Keep the support points steady and slowly rotate the chest to the right, letting the right arm rise only to a comfortable height. The left leg stays extended back with the knee off the floor. Avoid swinging, forcing the neck, or arching the lower back.",
      "Return the right hand to the floor for support: this completes one right-side movement. Establish steady support through both hands before changing sides safely. Count each side separately and record the amount actually completed."
    ],
    "durationText": "App reference: 1 round, up to 5 reps per side; elbow phase up to 5 sec; 60-sec rest is a reference only",
    "benefits": "Provides a reference for hip and thoracic mobility practice.",
    "cautions": [
      "Classified as intermediate by the App. Requires safe floor transfers and support through the arms, front foot, and rear forefoot. If the rear knee cannot stay lifted steadily, exit this version and regress or rest instead of forcing it.",
      "Do not chase a deep lunge, elbow-to-floor contact, or a vertical arm. Exit the position for hip pinching, knee pressure, or wrist or shoulder discomfort.",
      "Stop this version and regress or rest when pain exceeds 3/10. Do not push through pain to finish reps, hold the breath, bounce, or overarch the lower back to hold the rear leg.",
      "The video demonstrates 5 complete movements per side. The App’s 1 round and 60-second rest are interface references, not the video prescription or personalized advice."
    ],
    "stopRules": [
      "Stop for pain of 6/10 or higher, sharp pain, or clearly worsening symptoms; seek advice from a physician or physical therapist.",
      "Stop for numbness, weakness, dizziness, or loss of support. Do not train with red-flag symptoms."
    ],
    "regressions": [
      "Reduce the lunge and rotation range, keeping both hands supported on the floor first. Omit elbow lowering or arm raising if needed. If the rear knee still cannot stay lifted steadily, exit this exercise and rest.",
      "Reduce reps or skip uncomfortable stages. Stop if supporting or getting up cannot be done comfortably and safely; seek advice from a physician or physical therapist."
    ],
    "progressions": [
      "Once symptom-free and stable with the rear forefoot supported and rear knee off the floor, improve smoothness and control between stages first. Pressing the hips down, deepening the lunge, and loading are not default progressions."
    ]
  },
  'catalog-side-squat': {
    title: 'Side squat',
    description: 'Keep a wide stance and move the hips back as you shift weight slowly to one side.',
    detail: 'Catalog reference for browsing and recording completed training; guided training is unavailable. The app version uses bodyweight and a small range.',
    steps: ['Stand slightly wider than shoulder width with both feet planted; hold a sturdy chair if needed.', 'Move the hips back and shift right as the right knee bends; keep the left leg long without locking it.', 'Track the right knee with the toes and keep the trunk steady. Use only a comfortable, controlled depth.', 'Return to center with control and repeat to the left. Count each side separately.'],
    benefits: 'Provides a reference for lower-body strength and lateral weight control.',
    durationText: 'Reference only: 1 set of 5 reps per side; record the amount actually completed',
    cautions: ['Avoid deep squatting, an excessively wide stance, added load, inward knee collapse, or lifting the heels.', 'Reduce the range for hip, knee, or back discomfort. Regress or rest when pain exceeds 3/10.', 'Use a stable chair that cannot slide. The reference dose is neither a video prescription nor personalized advice.'],
    stopRules: ['Stop for pain of 6/10 or higher, sharp pain, or clearly worsening symptoms.', 'Stop for numbness, weakness, dizziness, or loss of balance. Do not train with red-flag symptoms.'],
    regressions: ['Hold a sturdy chair and reduce the stance width and squat depth.', 'Reduce reps per side; stop and seek professional advice if discomfort persists.'],
    progressions: ['Once symptom-free and controlled, add a few reps per side before considering more depth or load.'],
  },
  'catalog-rear-foot-elevated-split-squat': {
    title: 'Rear-foot-elevated split squat (bodyweight / loaded)',
    description: 'Start with the supported bodyweight version; intermediate to advanced variations use external loading according to movement control.',
    detail: 'Catalog reference for browsing and recording completed training; guided training is unavailable. This rear-foot-elevated split squat is different from an RDL deadlift. The steps and illustration show the supported bodyweight base version. External loading is an intermediate to advanced variation described under progressions. Start with a small range and a fixed hand support.',
    steps: ['Check that the rear-foot support is low, non-slip, and weight-bearing, such as a sturdy chair without wheels secured against a wall. Hold a separate fixed handrail; do not use the rear-foot chair as your hand support.', 'Plant the whole front foot and rest the rear foot lightly on the support. Hold firmly while adjusting the split stance, keep the pelvis forward, and avoid forcing a stretch at the back hip.', 'Keep the whole front foot down and the front knee tracking with the toes. Bend the knees slowly through a small range with a steady trunk, without chasing depth.', 'Stand back up through the front foot with control, without bouncing. Keep holding the rail while returning the rear foot to the floor, then switch sides and count each side separately.'],
    benefits: 'Provides a supported unilateral lower-body strength and split-stance control reference.',
    durationText: 'Reference only: 1 set of 3 reps per side; record the amount actually completed',
    cautions: ['For the base version, use bodyweight and keep holding a fixed support. Avoid sliding, wheeled, high, or tipping rear-foot supports; the handrail and rear-foot support serve different purposes.', 'Avoid deep squatting, excessive loads, or raising the rear support. Keep the front heel down and avoid inward knee collapse.', 'End the set and regress to a supported split stance with both feet on the floor, or rest, when pain exceeds 3/10 or balance feels unsteady.', 'The reference dose is neither a video prescription nor personalized advice. Do not attempt this if getting on and off the support cannot be controlled.'],
    stopRules: ['Stop for pain of 6/10 or higher, sharp pain, or clearly worsening symptoms, and seek advice from a physician or physical therapist.', 'Stop for numbness, weakness, dizziness, inability to bear weight, or loss of balance. Do not train with red-flag symptoms; seek professional help.'],
    regressions: ['Return the rear foot to the floor, hold the fixed handrail, and use a smaller knee bend in a split stance. If still unsteady, stand on both feet or rest.', 'Reduce reps per side. Stop and seek advice from a physician or physical therapist if pain or unsteadiness persists.'],
    progressions: ['Supported bodyweight version: once symptom-free and controlled when getting on and off the support, add a few reps per side first.', 'Loaded version (intermediate to advanced): have a coach check technique and loading first. Hold a fixed handrail with the free hand and a controllable light dumbbell, kettlebell, or other stable handheld load with the other. Keep a low rear-foot support and a small range; do not increase depth and load together.', 'If loading causes unsteadiness or worsening symptoms, put the load down safely and return to bodyweight. The same pain and red-flag stop rules apply.'],
  },
  'catalog-squat': {"title": "Loaded squat", "description": "Use a controllable light barbell for a standing loaded squat.", "detail": "Catalog-only advanced loading; excluded from conservative recommendations.", "steps": ["Check that the load and bar setup can be controlled safely.", "Stand steadily with a stable trunk and the bar on the upper back, away from the neck.", "Move the hips back and track the knees with the toes through a comfortable controlled depth.", "Stand up with control without bouncing or holding the breath."], "benefits": "Provides a loaded lower-body strength reference.", "durationText": "2 sets of 8 reps"},
  'catalog-pull-up': {
    title: 'Pull-up',
    description: 'Use a secure fixed bar for a controlled bodyweight pull.',
    detail: 'Advanced catalog reference for browsing and recording completed training; guided training is unavailable, and this is not an active-aging default recommendation. The video is a movement reference; its advanced variations are not defaults.',
    steps: ['Confirm the bar is secure, the grip surface is dry, and you can get on and off safely; use a stable, non-slip step if needed, without jumping to grab the bar.', 'Hold the bar firmly and keep the shoulders and trunk controlled; do not attempt a hanging pull if you cannot support your bodyweight steadily.', 'Bend the elbows slowly and pull only to a comfortable, controlled height, without swinging, arching the back, or forcing the chin over the bar.', 'Lower slowly with control, preserving enough grip to return safely to the step or floor before releasing the bar; do not jump down.'],
    benefits: 'Provides a back and upper-body pulling reference.',
    durationText: 'App reference only: 2 sets of 3 reps; record the amount actually completed',
    cautions: ['A secure bar, sufficient grip strength, and a safe way to get on and off are required; do not start with unstable equipment or support.', 'Do not swing, hold your breath, or force a higher pull. Reduce the range for shoulder, elbow, or back discomfort; regress or rest when pain exceeds 3/10.', 'The app reference dose is neither a video prescription nor personalized advice; do not force the listed sets or reps.'],
    stopRules: ['Stop for pain of 6/10 or higher, sharp pain, or clearly worsening symptoms.', 'Stop and get off safely for loss of grip, numbness, weakness, or dizziness. Do not train with red-flag symptoms.'],
    regressions: ['Use stable assisted pulling equipment with less load and a smaller range; do not attempt the movement without a safe way to get on and off.', 'Reduce reps; stop and seek professional advice if discomfort persists.'],
    progressions: ['Once symptom-free, controlled throughout, and able to get on and off steadily, add a few reps before considering more load or height.'],
  },
  'catalog-dip': { title: 'Parallel-bar dip', description: 'Use stable parallel bars for a controlled upper-body push.', detail: 'Catalog-only advanced content; shoulder control and stable equipment are required.', steps: ['Confirm the bars are stable.', 'Support the body with steady shoulders.', 'Lower only through a controlled range.', 'Press back to the start.'], benefits: 'Provides an upper-body pushing reference.', durationText: '2 sets of 3 reps' },
  'catalog-lat-pulldown': {"title": "Lat pulldown", "description": "Use light controllable resistance on a lat pulldown machine.", "detail": "The video shows a shared bar and two separate handles, one in each hand. Choose a setup you can control steadily without shoulder pain, and avoid leaning back to swing the weight. The reference dose is not a personalized prescription.", "steps": ["Adjust the seat and thigh restraint and plant the feet.", "Hold the handle with a steady trunk and relaxed shoulders.", "Draw the elbows down and pull the handle or handles in front of the body through a comfortable, controlled range. Do not force contact with the chest or pull behind the neck.", "Return slowly with control."], "benefits": "Provides a back and shoulder-blade control reference.", "durationText": "App reference dose: 2 sets of 8 reps; not a video prescription"},
  'catalog-seated-row': {"title": "Machine seated row", "description": "Use light controllable resistance on a seated row machine.", "detail": "Catalog-only machine content; keep the shoulders relaxed and trunk steady.", "steps": ["Adjust the seat and keep the feet stable on the footplates.", "Hold the handle and pull the elbows back near the body.", "Move the shoulder blades gently back and down without shrugging or arching.", "Return the handle slowly with control."], "benefits": "Provides an upper-back and shoulder-blade control reference.", "durationText": "2 sets of 8 reps"},
  'catalog-leg-extension': {"title": "Machine leg extension", "description": "Use light controllable machine resistance to straighten both knees slowly.", "detail": "Catalog-only machine content; align the seat and machine pivot appropriately.", "steps": ["Adjust the seat and backrest, align the knees with the pivot, and place the shin pad above the ankles.", "Keep the thighs stable and straighten both knees through a comfortable controlled range.", "Pause briefly without locking the knees or swinging.", "Lower both legs slowly with control."], "benefits": "Provides a quadriceps-strength and knee-control reference.", "durationText": "2 sets of 8 reps"},
  'catalog-calf-foam-roller': {
    title: 'Seated calf foam roller release',
    description: 'Sit with hand support, rest your calves on a soft roller, and move your ankles gently.',
    detail: 'Keep your hips on the mat and your legs resting lightly on the roller while moving your ankles slowly.',
    steps: [
      'Sit steadily on a non-slip mat, with both legs forward and knees softly bent as needed. Place both hands behind you for support and keep your hips on the mat.',
      'Place a soft, stable, smooth foam roller crosswise under the calf muscles on both sides. Rest both legs lightly without pressing the backs of the knees, heels, Achilles tendons, or bone.',
      'Keep your support points still. Slowly draw your toes gently toward your shins, then return to a natural angle. Use only a comfortable, controlled range; do not add pressure or force the movement.',
      'Relax your ankles, remove the roller, and get up safely.'
    ],
    durationText: 'No prescribed dose; record the amount actually completed',
    benefits: 'Provides a reference for gentle calf release and active ankle movement.',
    cautions: ['Choose a soft, smooth, stable roller. Do not attempt the movement if you cannot safely get on and off the floor or use hand support.', 'Rest the calf muscles lightly; do not lift your hips, stack your legs for more pressure, use a hard tool for deep pressure, or roll over joints, the Achilles tendon, bones, or acute injuries.', 'If you develop unexplained swelling, redness, warmth, or pain in one calf, do not massage it; seek prompt medical evaluation. Regress or rest if pain exceeds 3/10. Do not push through pain.'],
    stopRules: ['Stop for pain of 6/10 or higher, sharp pain, or increasing pain or swelling, and seek advice from a physician or physical therapist.', 'Stop for numbness, tingling, weakness, dizziness, loss of support, or other red-flag symptoms.'],
    regressions: ['Reduce pressure and the ankle movement range. If still uncomfortable, remove the roller and rest.'],
    progressions: [],
  },
  'catalog-quadriceps-foam-roller': {
    title: 'Prone quadriceps foam roller release',
    description: 'Use forearm support while lying face down and roll gently over a short range of the front thigh muscles.',
    detail: 'Share your weight through both forearms and feet, rolling gently over a short range of the front thigh muscles.',
    steps: [
      'Lie face down on a non-slip mat, support yourself steadily on both forearms, keep your head and neck neutral, and breathe normally.',
      'Place a soft, stable, smooth foam roller crosswise under the muscles at the front of both thighs, away from the hip bones and knees. Share your weight through your forearms and feet.',
      'Glide your body slowly a short distance forward and back so the roller moves gently along the front thigh muscles. Use only a small, comfortable range without rolling over the hips or knees.',
      'Gradually take pressure off the roller, remove it, and get up safely.'
    ],
    durationText: 'No prescribed dose; record the amount actually completed',
    benefits: 'Provides a reference for gentle front-thigh muscle release.',
    cautions: ['You need to be able to safely get on and off the floor and support yourself on your forearms and feet. Do not force the movement if your shoulders, neck, back, hips, or knees are uncomfortable.', 'Apply light pressure to muscles only; avoid bones, hip joints, groin, knees, or acute injuries. Avoid high-pressure tools, added load, or breath-holding.', 'Regress or rest when pain exceeds 3/10. Do not push through pain or seek a greater rolling range.'],
    stopRules: ['Stop for pain of 6/10 or higher, sharp pain, or increasing pain or swelling, and seek advice from a physician or physical therapist.', 'Stop for numbness, tingling, weakness, dizziness, loss of support, or other red-flag symptoms.'],
    regressions: ['Reduce the gliding distance and share more weight through your support points. If you cannot maintain comfortable support, remove the roller and rest.'],
    progressions: [],
  },
};

function getFallbackContent(exercise: Exercise): ExerciseDisplayFields {
  return {
    title: exercise.id.replace(/-/g, ' '),
    description: `A ${exercise.type} exercise for ${exercise.bodyArea.replace('_', ' ')} training.`,
    detail: 'Move slowly, keep the range comfortable, and use support when needed.',
    steps: ['Set up in a stable position.', 'Move slowly through a comfortable range.', 'Keep breathing and stay in control.', 'Stop if symptoms worsen.'],
    durationText: `${exercise.sets} sets of ${exercise.reps} reps`,
    benefits: 'Supports gradual movement confidence and control.',
    cautions: sharedCautions[exercise.bodyArea],
    stopRules: sharedStopRules,
    regressions: sharedRegressions,
    progressions: sharedProgressions,
  };
}

export function getEnglishExerciseContent(exercise: Exercise): ExerciseDisplayFields {
  const fallback = getFallbackContent(exercise);
  const content = exerciseEnglishContent[exercise.id] ?? {};

  return {
    ...fallback,
    ...content,
    cautions: content.cautions ?? sharedCautions[exercise.bodyArea],
    stopRules: content.stopRules ?? sharedStopRules,
    regressions: content.regressions ?? sharedRegressions,
    progressions: content.progressions ?? sharedProgressions,
  };
}
