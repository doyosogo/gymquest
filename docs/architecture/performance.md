# Production performance

## Bundle baseline and result

The Milestone 14 entry loaded every route, including Recharts, the exercise catalog and Framer Motion. The Milestone 15 shell and Dashboard load eagerly. The other routes use React lazy imports and show a status while loading. The Dashboard loads its Recharts widget only when at least two sessions have recorded volume. Recharts remains shared with Progress. The exercise catalog is loaded through Exercise Discovery when users enter the library or routine editor. Vite groups shared code without manual chunk rules.

The two remaining Framer Motion uses were a route fade and the old About page entrance. Both were removed along with the dependency. This removes code from the complete output. The route and chart splits additionally defer downloads.

| Measurement | Baseline raw / gzip kB | Final raw / gzip kB |
| --- | ---: | ---: |
| Empty Dashboard JavaScript | 909.40 / 276.46 | 357.89 / 114.41 |
| Dashboard with session chart | 909.40 / 276.46 | 668.46 / 207.38 |
| Largest individual JavaScript chunk | 909.40 / 276.46 | 339.43 / 107.28 |
| All generated JavaScript | 909.40 / 276.46 | 790.98 / 246.57 |
| All generated CSS | 45.01 / 9.12 | 40.26 / 8.68 |

Values are decimal kB, measured on emitted files with Node's default `gzipSync`, summed per asset. Vite's original log used a different gzip estimate and reported 278.86 kB on the baseline. Chrome Resource Timing identifies the requested JavaScript assets. The populated case includes the chart and its imports. The initial CSS is 38.67 kB raw and Achievements adds 1.58 kB. Native Vite build output no longer reports the 500 kB warning.

Chart-specific code is 0.67 kB raw plus the 309.90 kB shared Recharts chunk. Exercise Discovery and its catalog are 48.16 kB. The Progress route is 30.13 kB before shared dependencies. Workout Log is 16.16 kB, the editor is 6.42 kB, and workout review is 5.51 kB. Other route chunks range from 0.78 to 4.48 kB before shared imports. Small shared chunks were emitted automatically.

Build with `npm run build -- --manifest --outDir node_modules/.cache/gymquest-m15/build`. Compare the listed assets and the static dependency closure in `.vite/manifest.json` against actual requests in the browser harness. The harness checks an empty Dashboard, a populated Dashboard, and the visible loading state during a deliberately slowed initial visit to Progress. It also checks refresh and browser history traversal.

## Runtime review

Dashboard memoises its derived data per saved snapshot and reuses the compact number formatter for chart ticks. Progress already memoises its session, period and exercise indexes. Exercise search remains local to the picker. History renders 12 results at first and expands on demand. Rest countdown ticks are local React state in the timer and issue no per-tick storage writes. Shared persistence subscriptions and synchronous storage remain in use for saved snapshots.

A valid synthetic state with 1,000 completed workouts serialised to 878,400 UTF-8 bytes. In Node 24.13.1 on the macOS 15.6 arm64 verification host, a 50-call warm-up and 200 samples per operation gave approximate baseline → final medians of 0.056 → 0.053 ms for dashboard derivation, 0.235 → 0.210 ms for history filtering, and 3.622 → 3.573 ms for JSON parsing plus validation. These are local microbenchmarks. The variation across runs is larger than some of the measured differences. The improvement targeted asset loading and repeated rendering work. Browser-level regression checks verify search, pagination, analytics and read-only navigation with the same dataset size.

The browser still parses and validates a complete saved snapshot in synchronous storage operations. These measurements do not establish performance on slower phones, with much larger histories, or near browser quota limits. A first visit to a deferred route incurs an extra request when the asset is uncached.
