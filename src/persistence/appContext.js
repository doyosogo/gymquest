import { createContext, useContext } from 'react'

export const PersistenceContext = createContext(null)

export function usePersistence() {
  return useContext(PersistenceContext)
}

export function persistenceMessage(code) {
  return {
    'invalid-json': 'Saved workout data could not be read. Export a recovery copy before making changes.',
    'invalid-state': 'Saved workout data has an unexpected structure. Export a recovery copy before making changes.',
    'unsupported-version': 'This version of GymQuest cannot safely read the saved data. Use a compatible version or export a recovery copy.',
    'storage-unavailable': 'Browser storage is unavailable. Enable site storage and try again.',
    'read-failed': 'GymQuest could not read browser storage.',
    'legacy-read-failed': 'GymQuest could not read the original workout data.',
    'state-missing': 'Saved state is missing. Check site storage and export any available recovery data.',
    'backup-failed': 'GymQuest could not verify a local backup. Migration did not proceed. Export a recovery copy and check available storage.',
    'backup-conflict': 'The existing backup differs from the current legacy data. Export a recovery copy for review.',
    'write-failed': 'GymQuest could not save the change. Check available browser storage and try again.',
    'write-unverified': 'GymQuest could not confirm the save. Try again to check the result.',
    'coordination-failed': 'GymQuest could not coordinate this operation. Close other GymQuest tabs and try again.',
    'state-changed': 'Saved data changed. Review the latest state and try again.',
    'legacy-changed': 'Original data changed. Review the refreshed migration preview before confirming.',
    'recovery-review-required': 'Review the migration issues before confirming.',
    'already-completed': 'This workout was already saved.',
    'already-saved': 'This routine was already saved.',
    'routine-changed': 'This routine changed in another tab or was removed. Your draft has not been overwritten. Copy any changes you want to keep before reopening the routine.',
    'invalid-routine': 'Enter a routine name and select at least one valid exercise.',
    'workout-already-active': 'A workout is already in progress. Resume or discard it before starting another.',
    'workout-routine-required': 'Choose a saved routine with at least one exercise.',
    'workout-unavailable': 'This workout was completed or discarded. Review the current workout or History.',
    'workout-entry-missing': 'This exercise is no longer available in the current workout.',
    'workout-edit-conflict': 'This set or target changed elsewhere. Your input is still here. Review the saved values before opening a new edit.',
    'workout-rest-conflict': 'The rest timer changed in another tab. Review the current timer before trying again.',
    'invalid-workout-rest': 'This timer action is unavailable. Check the current state or enter a duration from 1 to 3,600 seconds.',
    'invalid-workout-targets': 'Use positive whole sets and reps and a non-negative load. Blank targets are allowed.',
    'invalid-workout-set': 'Enter positive whole reps and a finite load of zero or more. Very large values must have a finite total.',
    'empty-workout': 'Log at least one set before completing this workout.',
    'invalid-log': 'Enter positive whole sets and reps, and a weight of zero or more for every exercise you log.',
    'empty-log': 'Log at least one exercise first.',
    'invalid-completion': 'This workout could not be completed. Check the routine and entered values.',
    'already-claimed': 'Weekly reward already claimed.',
    'quest-incomplete': 'Complete three workouts this week before claiming the reward.',
    'quest-period-changed': 'The quest period changed. Review the current quest before claiming.',
    'no-export-data': 'There is no available workout data to export.',
  }[code] ?? 'GymQuest could not finish this operation. Check your saved data and try again.'
}
