import { additionalEntries } from './exerciseExpansion.js'

// Slugs are persisted identities. Keep existing slugs when editing names or instructions.
const entries = [
  ['barbell-bench-press', 'Barbell bench press', 'chest', 'barbell', 'horizontal push', 'Place your feet on the floor and grip the bar slightly wider than your shoulders.|Lower the bar toward your chest with control, then press it back up.', ['flat bench', 'bench press']],
  ['incline-dumbbell-press', 'Incline dumbbell press', 'chest', 'dumbbells', 'incline push', 'Set the bench to a modest incline and hold the weights beside your upper chest.|Press upward, then lower until your upper arms reach a comfortable depth.', ['incline press']],
  ['dumbbell-bench-press', 'Dumbbell bench press', 'chest', 'dumbbells', 'horizontal push', 'Lie flat with a dumbbell on each side of your chest.|Press both weights up and lower them evenly without bouncing.', ['flat dumbbell press']],
  ['cable-chest-fly', 'Cable chest fly', 'chest', 'cable machine', 'horizontal adduction', 'Stand between the pulleys with a split stance and slightly bent elbows.|Sweep the handles together in front of your chest, then return slowly.', ['cable crossover']],
  ['push-up', 'Push-up', 'chest', 'bodyweight', 'horizontal push', 'Set your hands under or just outside your shoulders and keep your body in one line.|Lower your chest toward the floor, then push away.', ['pushup', 'press-up']],
  ['lat-pulldown', 'Lat pulldown', 'back', 'cable machine', 'vertical pull', 'Secure your thighs under the pad and grip the bar overhead.|Pull your elbows down until the bar reaches your upper chest, then let it rise under control.', ['lat pull down']],
  ['seated-cable-row', 'Seated cable row', 'back', 'cable machine', 'horizontal pull', 'Sit tall with your feet braced and reach forward without rounding your lower back.|Pull the handle toward your ribs, then extend your arms slowly.', ['low row']],
  ['barbell-row', 'Barbell row', 'back', 'barbell', 'horizontal pull', 'Hinge at the hips with soft knees and let the bar hang below your shoulders.|Pull the bar toward your lower ribs while keeping your torso steady.', ['bent-over row']],
  ['dumbbell-row', 'Dumbbell row', 'back', 'dumbbell', 'horizontal pull', 'Support one hand on a bench and hold a dumbbell in the other.|Draw your elbow toward your hip without turning your torso, then lower the weight.', ['one-arm row']],
  ['pull-up', 'Pull-up', 'back', 'pull-up bar', 'vertical pull', 'Start with an overhand grip and your feet off the floor.|Pull your chest toward the bar, then lower without swinging.', ['pullup']],
  ['chin-up', 'Chin-up', 'back', 'pull-up bar', 'vertical pull', 'Grip the bar with your palms facing you.|Pull your chin toward the bar and lower until your elbows extend comfortably.', ['chinup']],
  ['dumbbell-shoulder-press', 'Dumbbell shoulder press', 'shoulders', 'dumbbells', 'vertical push', 'Start with the weights at shoulder height and your ribs stacked over your hips.|Press overhead, then return to shoulder height at a controlled pace.', ['dumbbell overhead press']],
  ['barbell-overhead-press', 'Barbell overhead press', 'shoulders', 'barbell', 'vertical push', 'Hold the bar near your collarbones with your wrists over your elbows.|Brace your trunk and press overhead, then lower to the starting position.', ['military press', 'ohp']],
  ['lateral-raise', 'Lateral raise', 'shoulders', 'dumbbells', 'shoulder abduction', 'Stand tall with the weights at your sides and soften your elbows.|Raise your arms to a comfortable height near shoulder level and lower without swinging.', ['side raise']],
  ['rear-delt-fly', 'Rear delt fly', 'shoulders', 'dumbbells', 'horizontal abduction', 'Hinge forward and let the dumbbells hang beneath your shoulders.|Open your arms out to the sides with soft elbows, then lower slowly.', ['reverse fly']],
  ['face-pull', 'Face pull', 'shoulders', 'cable machine', 'horizontal pull', 'Set a rope attachment near face height and step back until the cable is taut.|Pull the rope toward your face, separating the ends as your elbows move back.', []],
  ['barbell-squat', 'Barbell squat', 'legs', 'barbell', 'squat', 'Set the bar securely across your upper back and brace your trunk.|Bend your hips and knees to a comfortable depth, then stand through your whole foot.', ['back squat']],
  ['leg-press', 'Leg press', 'legs', 'leg press machine', 'squat', 'Place your feet on the platform and keep your pelvis against the pad.|Lower the platform by bending your knees, then press it away without locking forcefully.', []],
  ['romanian-deadlift', 'Romanian deadlift', 'legs', 'barbell', 'hip hinge', 'Start standing with the bar close to your thighs and your knees slightly bent.|Move your hips back until your hamstrings tighten, then stand tall again.', ['rdl']],
  ['leg-extension', 'Leg extension', 'legs', 'leg extension machine', 'knee extension', 'Adjust the seat so your knees align with the machine pivot and the pad rests above your ankles.|Straighten your knees smoothly and lower the pad under control.', ['quad extension']],
  ['leg-curl', 'Leg curl', 'legs', 'leg curl machine', 'knee flexion', 'Position the roller against the lower part of your legs and secure the other pads.|Bend your knees to move the roller, then straighten slowly.', ['hamstring curl']],
  ['standing-calf-raise', 'Standing calf raise', 'legs', 'bodyweight', 'ankle extension', 'Stand with your forefeet supported and hold a stable surface if needed.|Lift your heels, pause briefly at the top and lower with control.', ['calf raise']],
  ['bulgarian-split-squat', 'Bulgarian split squat', 'legs', 'bench', 'single-leg squat', 'Rest the top of one foot on a bench behind you and place the other foot firmly forward.|Lower by bending the front leg, then push through that foot to stand.', ['rear foot elevated split squat']],
  ['reverse-lunge', 'Reverse lunge', 'legs', 'bodyweight', 'single-leg squat', 'Step one foot backward and bend both knees without shifting off the front foot.|Push through the front foot to return to standing.', ['backward lunge']],
  ['dumbbell-biceps-curl', 'Dumbbell biceps curl', 'arms', 'dumbbells', 'elbow flexion', 'Hold the weights by your sides with your upper arms still.|Curl the weights toward your shoulders with your palms facing up, then lower.', ['dumbbell curl']],
  ['hammer-curl', 'Hammer curl', 'arms', 'dumbbells', 'elbow flexion', 'Start with your palms facing each other and your elbows near your ribs.|Bend your elbows without swinging the weights and return slowly.', ['neutral curl']],
  ['barbell-curl', 'Barbell curl', 'arms', 'barbell', 'elbow flexion', 'Stand tall with an underhand grip on the bar.|Bend your elbows to lift the bar, then lower while keeping your upper arms steady.', ['straight bar curl']],
  ['triceps-pushdown', 'Triceps pushdown', 'arms', 'cable machine', 'elbow extension', 'Hold a rope or bar with your elbows bent and close to your sides.|Straighten your elbows to move the handle down, then return slowly.', ['cable pressdown']],
  ['overhead-triceps-extension', 'Overhead triceps extension', 'arms', 'dumbbell', 'elbow extension', 'Hold one dumbbell overhead with both hands.|Bend your elbows to lower it behind your head, then extend your arms without arching your back.', ['overhead extension']],
  ['plank', 'Plank', 'core', 'bodyweight', 'trunk stability', 'Support yourself on your forearms and toes with your elbows beneath your shoulders.|Keep your hips level and continue breathing while you hold the position.', ['front plank']],
  ['crunch', 'Crunch', 'core', 'bodyweight', 'trunk flexion', 'Lie on your back with bent knees and your feet on the floor.|Bring your ribs toward your pelvis until your shoulder blades lift, then lower.', ['ab crunch']],
  ['hanging-knee-raise', 'Hanging knee raise', 'core', 'pull-up bar', 'trunk flexion', 'Hang from the bar with your body still.|Bring your knees toward your chest and lower them without using a swing.', ['hanging knee tuck']],
  ['dead-bug', 'Dead bug', 'core', 'bodyweight', 'trunk stability', 'Lie on your back with your arms raised and your knees over your hips.|Reach one arm and the opposite leg away while keeping your trunk steady, then switch sides.', []],
  ['conventional-deadlift', 'Conventional deadlift', 'back', 'barbell', 'hip hinge', 'Set the bar over your midfoot and grip it just outside your legs.|Push through the floor to stand with the bar close, then hinge and bend your knees to lower it.', ['deadlift']],
  ['hip-thrust', 'Hip thrust', 'legs', 'barbell and bench', 'hip extension', 'Rest your upper back on a stable bench and place a padded bar across your hips.|Drive through your feet to lift your hips, then lower under control.', ['barbell hip thrust']],
]

// Classifications describe the catalog grouping. Previously saved metadata is left as stored.
const starterGroups = {
  'barbell-squat': 'quadriceps', 'leg-press': 'quadriceps', 'leg-extension': 'quadriceps',
  'bulgarian-split-squat': 'quadriceps', 'reverse-lunge': 'quadriceps', 'romanian-deadlift': 'hamstrings',
  'leg-curl': 'hamstrings', 'standing-calf-raise': 'calves', 'hip-thrust': 'glutes',
  'dumbbell-biceps-curl': 'biceps', 'hammer-curl': 'biceps', 'barbell-curl': 'biceps',
  'triceps-pushdown': 'triceps', 'overhead-triceps-extension': 'triceps',
  'conventional-deadlift': 'full body',
}
const equipmentGroups = {
  dumbbell: 'dumbbells', 'barbell and bench': 'barbell',
  'leg press machine': 'machine', 'leg extension machine': 'machine', 'leg curl machine': 'machine',
}
const secondaryGroups = {
  'barbell-bench-press': ['shoulders', 'triceps'], 'incline-dumbbell-press': ['shoulders', 'triceps'],
  'dumbbell-bench-press': ['shoulders', 'triceps'], 'push-up': ['triceps', 'core'],
  'lat-pulldown': ['biceps'], 'seated-cable-row': ['biceps'], 'barbell-row': ['biceps', 'core'],
  'dumbbell-row': ['biceps'], 'pull-up': ['biceps', 'forearms'], 'chin-up': ['biceps', 'forearms'],
  'dumbbell-shoulder-press': ['triceps'], 'barbell-overhead-press': ['triceps', 'core'],
  'face-pull': ['back'], 'barbell-squat': ['glutes', 'core'], 'leg-press': ['glutes'],
  'romanian-deadlift': ['glutes', 'back'], 'bulgarian-split-squat': ['glutes'],
  'reverse-lunge': ['glutes'], 'dumbbell-biceps-curl': ['forearms'], 'hammer-curl': ['forearms'],
  'barbell-curl': ['forearms'], 'hanging-knee-raise': ['forearms'],
  'conventional-deadlift': ['back', 'glutes', 'hamstrings'], 'hip-thrust': ['hamstrings'],
}

export const exercises = [...entries, ...additionalEntries].map(([slug, name, target, equipment, movement, cues, aliases, secondary]) => ({
  id: `local:${slug}`, name, target: starterGroups[slug] ?? target, equipment: equipmentGroups[equipment] ?? equipment,
  movement, instructions: cues.split('|'), aliases, secondaryMuscles: secondary ?? secondaryGroups[slug] ?? [],
}))

export const muscleGroups = [...new Set(exercises.map(exercise => exercise.target))].sort()
export const equipmentTypes = [...new Set(exercises.map(exercise => exercise.equipment))].sort()

const normalise = text => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const indexed = exercises.map(exercise => ({
  exercise, name: normalise(exercise.name), aliases: exercise.aliases.map(normalise),
})).sort((a, b) => a.name.localeCompare(b.name, 'en') || a.exercise.id.localeCompare(b.exercise.id, 'en'))

export function discoverExercises({ query = '', muscle = '', equipment = '' } = {}) {
  const term = normalise(query)
  const words = term.split(' ')
  const buckets = Array.from({ length: 7 }, () => [])
  for (const { exercise, name, aliases } of indexed) {
    if ((muscle && exercise.target !== muscle) || (equipment && exercise.equipment !== equipment)) continue
    if (!term || name === term) buckets[0].push(exercise)
    else if (aliases.includes(term)) buckets[1].push(exercise)
    else if (name.startsWith(term)) buckets[2].push(exercise)
    else if (name.includes(term)) buckets[3].push(exercise)
    else if (words.every(word => name.includes(word))) buckets[4].push(exercise)
    else if (aliases.some(alias => alias.includes(term))) buckets[5].push(exercise)
    else if (aliases.some(alias => words.every(word => alias.includes(word)))) buckets[6].push(exercise)
  }
  return buckets.flat()
}

export function searchExercises(query) {
  return normalise(query) ? discoverExercises({ query }) : []
}
