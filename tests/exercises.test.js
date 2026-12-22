import { describe, expect, it } from 'vitest'
import { discoverExercises, equipmentTypes, exercises, muscleGroups, searchExercises } from '../src/data/exercises.js'
import { createAppStore } from '../src/persistence/appStore.js'
import { BACKUP_KEY, STATE_KEY, validateState } from '../src/persistence/model.js'
import { exerciseDetailText, redactRecoveryValue } from '../src/utils/recoveryPrivacy.js'
import { legacyValues, memoryStorage } from './fixtures/legacyStorage.js'

describe('bundled exercise selection', () => {
  it('has unique persisted namespaces, required metadata and original text instructions', () => {
    expect(exercises.length).toBeGreaterThanOrEqual(150)
    expect(new Set(exercises.map(exercise => exercise.id)).size).toBe(exercises.length)
    for (const exercise of exercises) {
      expect(exercise).toMatchObject({
        id: expect.stringMatching(/^local:[a-z0-9-]+$/), name: expect.stringMatching(/\S/),
        target: expect.stringMatching(/\S/), equipment: expect.stringMatching(/\S/),
        movement: expect.stringMatching(/\S/), instructions: [expect.stringMatching(/\S/), expect.stringMatching(/\S/)],
      })
      expect(JSON.stringify(exercise)).not.toMatch(/https?:/)
      expect(exercise.secondaryMuscles.every(group => muscleGroups.includes(group) && group !== exercise.target)).toBe(true)
      expect(exercise.aliases.every(alias => typeof alias === 'string' && /[a-z0-9]/i.test(alias))).toBe(true)
      expect(equipmentTypes).toContain(exercise.equipment)
    }
  })

  it('preserves every originally shipped local identity', () => {
    const original = `
      barbell-bench-press incline-dumbbell-press dumbbell-bench-press cable-chest-fly push-up
      lat-pulldown seated-cable-row barbell-row dumbbell-row pull-up chin-up
      dumbbell-shoulder-press barbell-overhead-press lateral-raise rear-delt-fly face-pull
      barbell-squat leg-press romanian-deadlift leg-extension leg-curl standing-calf-raise
      bulgarian-split-squat reverse-lunge dumbbell-biceps-curl hammer-curl barbell-curl
      triceps-pushdown overhead-triceps-extension plank crunch hanging-knee-raise dead-bug
      conventional-deadlift hip-thrust
    `.trim().split(/\s+/)
    expect(exercises.map(exercise => exercise.id)).toEqual(expect.arrayContaining(original.map(slug => `local:${slug}`)))
  })

  it('intersects primary muscle, equipment and ranked aliases and resets to browse order', () => {
    const all = discoverExercises()
    expect(all).toHaveLength(exercises.length)
    const filtered = discoverExercises({ muscle: 'hamstrings', equipment: 'dumbbells' })
    expect(filtered.map(item => item.id)).toEqual(['local:dumbbell-romanian-deadlift', 'local:single-leg-romanian-deadlift'])
    expect(discoverExercises({ query: '  DB    RDL  ', muscle: 'hamstrings', equipment: 'dumbbells' })[0].id)
      .toBe('local:dumbbell-romanian-deadlift')
    expect(discoverExercises({ query: 'RDL', muscle: 'chest' })).toEqual([])
    expect(discoverExercises({ query: '', muscle: '', equipment: '' })).toEqual(all)
    expect(discoverExercises({ query: 'lat pull' })[0].id).toBe('local:lat-pulldown')
    expect(discoverExercises({ query: 'bench press' }).map(item => item.id))
      .toEqual(discoverExercises({ query: 'BENCH    PRESS' }).map(item => item.id))
  })

  it('ranks name and alias results and handles blank and unknown queries', () => {
    expect(searchExercises('  BARBELL BENCH PRESS ')[0].id).toBe('local:barbell-bench-press')
    expect(searchExercises('bench')[0].id).toBe('local:barbell-bench-press')
    expect(searchExercises('RDL')[0].id).toBe('local:romanian-deadlift')
    expect(searchExercises('dumb bell intergalactic')).toEqual([])
    expect(searchExercises('  ')).toEqual([])
  })

  it('saves and completes a local selection alongside usable provider data without conflating history', async () => {
    const storage = memoryStorage(legacyValues())
    const store = createAppStore({ storage })
    await store.start()
    await store.confirmMigration(store.getSnapshot().plan.legacySnapshot)
    const before = store.getSnapshot().state
    const selected = searchExercises('bench press')[0]
    expect((await store.saveRoutine(store.getSnapshot().revision, {
      id: 'routine:local', name: 'Local plan', exercises: [selected],
    })).ok).toBe(true)
    const state = store.getSnapshot().state
    const local = state.routines.at(-1).entries[0]
    const provider = state.routines[0].entries[0]
    expect(local.exercise.exerciseId).toBe('local:barbell-bench-press')
    expect(local.catalog.instructions).toEqual(selected.instructions)
    expect(provider.exercise.exerciseId).toMatch(/^exercisedb:/)
    expect(provider.exercise.providerId).toBe('demo-a')

    for (const routine of [state.routines[0], state.routines.at(-1)]) {
      const result = await store.completeWorkout(store.getSnapshot().revision, {
        id: `session:${routine.id}`, routineId: routine.id,
        logs: { [routine.entries[0].id]: { sets: '2', reps: '4', weight: '25' } },
      })
      expect(result.ok).toBe(true)
    }
    const after = store.getSnapshot().state
    expect(validateState(after).ok).toBe(true)
    expect(after.completedSessions.slice(0, before.completedSessions.length)).toEqual(before.completedSessions)
    expect(after.progression.personalRecords[0]).toEqual(before.progression.personalRecords[0])
  })
})

describe('legacy media privacy', () => {
  const media = 'https://provider.invalid/demo?x-rapidapi-key=synthetic-string'
  it('renders external links as plain placeholders and handles missing metadata', () => {
    expect(exerciseDetailText(media)).toBe('[external link omitted]')
    expect(exerciseDetailText(undefined)).toBe('')
    expect(exerciseDetailText('Lower the bar slowly.')).toBe('Lower the bar slowly.')
  })

  it('redacts exported copies of raw routines, saved state and nested backups while preserving source bytes', async () => {
    const legacy = legacyValues()
    const routines = JSON.parse(legacy.workouts)
    routines[0].exercises[0].gifUrl = media
    routines[0].exercises[0].apiKey = 'synthetic-string'
    legacy.workouts = JSON.stringify(routines)
    const storage = memoryStorage(legacy)
    const store = createAppStore({ storage })
    await store.start()
    await store.confirmMigration(store.getSnapshot().plan.legacySnapshot)
    const original = [storage.getItem('workouts'), storage.getItem(STATE_KEY), storage.getItem(BACKUP_KEY)]
    const result = store.exportBackup()
    expect(result.redacted).toBe(true)
    for (const key of ['workouts', STATE_KEY, BACKUP_KEY]) {
      expect(result.data.keys[key]).not.toContain('synthetic-string')
      expect(result.data.keys[key]).toContain('Pause briefly.')
    }
    expect([storage.getItem('workouts'), storage.getItem(STATE_KEY), storage.getItem(BACKUP_KEY)]).toEqual(original)
    expect(redactRecoveryValue('{"apiKey":"synthetic-string"')).not.toContain('synthetic-string')
  })
})
