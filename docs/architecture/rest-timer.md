# Persistent rest timer

## State and timing

Schema v1 accepts an optional `activeSession.rest` object. Its `durationSeconds` is an integer from 1 to 3,600 and `autoStart` is a boolean. Missing rest state means a 90-second duration, automatic start enabled and an idle timer. Preferences apply to the current workout. A new session starts with these defaults.

A null `countdown` represents idle. A running countdown stores `status: "running"`, a due time in Unix milliseconds as `endsAt`, and an interval length in milliseconds as `spanMs`. A paused countdown stores `status: "paused"` and saved remaining milliseconds in `spanMs`. Validation rejects invalid durations, data types and countdown values. Completed sessions have no rest state.

Running time is the difference between the deadline and the current clock, bounded to zero and the saved interval length. The UI rounds remaining milliseconds up to seconds. Expiry is derived from the clock and causes no storage mutation. While running, the UI samples the clock and also updates on visibility and focus changes. Throttled callbacks cannot add time to a countdown.

## User actions

- A verified write for a **new** set starts a full configured countdown when auto-start is enabled. Set and timer are written together. Edits and removals leave the current timer alone.
- **Start rest** starts the configured duration. **Pause rest** captures remaining time. **Resume rest** creates a new deadline from that stored remainder.
- **−15 s** and **+15 s** change the current remainder without changing its paused or running state, within zero to 3,600 seconds. Reaching zero shows completion. **Reset rest** returns to the configured duration in paused state. **Skip rest** clears the countdown.
- Settings offer 30, 60, 90, 120 and 180 second presets, custom duration and the automatic toggle. Changing settings affects future starts and resets. A current countdown keeps its remaining time.
- Expiry shows a visual completed state and announces the state change. No sound, vibration, notification, automatically logged set or background worker is involved.

## Recovery and coordination

Rest commands belong to the active session UUID. They use the same verified store, origin lock and revision check as set logging. Settings compare the timer snapshot that the user opened, which protects against a refreshed tab submitting over a newer timer. A failed write preserves the previous state. A successful completion or discard clears the timer with the session.

Refreshing or reopening the same origin and retained profile restores the deadline or paused remainder. Browser suspension stops rendering, and time is recomputed once rendering resumes. Changing the system clock can change a running interval. The saved span cap limits backward-clock extension of the displayed remainder, but wall-clock deltas remain dependent on the device clock. No feedback is guaranteed while the device is locked or the tab is suspended. Clearing site data breaks recovery.

Run `npm run test:run -- tests/rest-timer.test.js` for injected-clock and storage tests. The retained `node tests/browser/persistence-smoke.mjs` checks timer and workout interactions with isolated Chrome, including a synthetic clock advance and a visibility event to exercise elapsed-time recovery.
