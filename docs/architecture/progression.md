# Progression

The pre-implementation audit found 10 XP per performed exercise instance and a 50 XP bonus if every instance was performed. Levels advance every 100 XP, starting at level 1. The weekly goal was three completed workouts for an explicit 100 XP claim. The goal reset on local Sunday, while the legacy claim key used elapsed milliseconds since January 1 and could roll over early. The saved streak counter could remain stale between workouts. The existing five achievements derive from eligibility and have no reliable historical unlock timestamps.

## XP and levels

XP is lifetime progression. Every 100 XP increases the level by one. Within-level progress is the remainder, with 100 XP remaining at exact thresholds. Dashboard, the sidebar and Quests use the same selector. The completion view shows session XP from the verified snapshot and labels the separately derived level as current. Routine planning, exercise discovery, viewing history or analytics, and discarding a workout grant no XP.

## Weekly goal

Three completed workouts qualify for an explicit 100 XP claim. Multiple completed workouts on one date count separately toward the goal. The current period runs from local Sunday at midnight to the next local Sunday at midnight, with future-dated and invalid completions excluded. ISO week numbering is unused. Calendar dates advance with local date arithmetic through DST. An open weekly view refreshes every 30 seconds and on visibility changes. The mutation uses the current clock independently and rejects an out-of-date period.

New claims use a period key of `week:YYYY-MM-DD` based on the local Sunday date and a claim ID prefixed with `weekly:`. Existing claim strings and amounts remain intact. A dated claim protects the local week containing its saved timestamp. An exact canonical period key also protects its matching week if the browser time zone has changed. Undated legacy claims have no exact instant. The selector conservatively tests all compatible historical keys for the seven civil dates, including the split across December and January and the old fractional-day rollover. An ambiguous undated marker can suppress a claim in an adjacent week. Previous awards remain intact.

A claim atomically writes the marker and XP through the unchanged v1 repository. An exclusive Web Lock, where available, serialises cooperating tabs. The mutation rereads the state and checks the supplied revision. If the initial acknowledgement fails, an additional exact read-back can verify that same candidate without writing again. If both reads fail, the UI cannot confirm success. A retry rereads the persisted claim before attempting any new write. The single-tab fallback remains subject to the coordination limitations documented in [Persistence](persistence.md).

## Streak and achievement eligibility

A training day is a distinct local date with at least one valid completed workout through the current instant. A run ends today if there is a workout today, or yesterday if today is still open. After a missed full day, the current streak is zero. A valid dated saved streak can extend a contiguous run where history is incomplete. Undated, invalid or future saved anchors do not inflate current streak display.

Seven-day achievement eligibility uses the saved legacy counter, a qualifying run found in dated history, or preserved eligibility from a later completion. An optional v1 boolean `progression.streakMilestoneReached` preserves the previously eligible seven-day achievement when the completion operation updates the saved streak after a gap. Old v1 states may omit it. It stores eligibility evidence rather than an unlock date. No read-only view writes the field and no existing sessions or rewards are rewritten.

The other achievements use one completed workout, level 5, 100 performed exercise entries, and ten completed workouts. Existing eligibility thresholds remain in place. The collection has no historical dates and the app displays no reconstructed longest streak. Local dates remain dependent on the device clock and time zone.

## Verification

Run `npm run test:run` for deterministic thresholds, same-day and stale streaks, legacy claim identities, year rollover, 23- and 25-hour days, and competing or uncertain claims. Run `node tests/browser/persistence-smoke.mjs` with the isolated loopback preview, development server and Chrome described in [Persistence](persistence.md).
