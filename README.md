# GymQuest

GymQuest is a local-first web app for planning workouts, logging sets and reviewing training progress. Quests adds weekly goals, XP and achievements based on saved workouts.

I built this project to improve my React skills while creating something that I would actually use myself. It combines workout tracking with game-like progression systems to make training more motivating and enjoyable.

## Features

- Create custom workout plans
- Browse 171 bundled exercises and filter by muscle group and equipment
- View exercise details and text instructions
- Start and resume workouts, log individual sets, and use a persistent rest countdown
- Quests with XP progression, an explicit weekly training reward, current streak and achievement eligibility
- Personal records tracking
- Verified workout summaries, searchable training history, and per-session details
- Progress analytics with date filters, training consistency and exercise-specific trends
- Recorded training-volume charts and an all-time personal record explorer
- Responsive modern UI

## Tech Stack

### Frontend

- React
- React Router
- Tailwind CSS
- Recharts

### Exercise catalog

The bundled exercise library covers common gym and conditioning movements. Search runs locally once the app has loaded. Exercise details use original text instructions and require no external media.

### Storage

- LocalStorage

## How It Works

1. Create a workout plan using exercises from the bundled library.
2. Start a routine, log individual sets, then explicitly finish the workout.
3. Earn XP based on completed exercises.
4. Review your current level and achievements in Quests.
5. Complete three workouts in the local Sunday week and explicitly claim the 100 XP reward.
6. Track personal records, workout history, and training insights.

## Screenshots

These original MVP screenshots show the earlier interface. The current exercise catalog and text instructions are shown in the [Milestone 04 screenshots](docs/screenshots/milestone-04/).

### Home Page

![Home Page](./screenshots/01.Home.png)

### Dashboard

![Dashboard](./screenshots/02.Dashboard.png)

### Workout Creation

![Workout Creation](./screenshots/03.Create.png)

### Workout Log

![Workout Log](./screenshots/04.Log.png)

### Personal Records

![Personal Records](./screenshots/05.Records.png)

### Achievements

![Achievements](./screenshots/06.Achievements.png)

### History

![History](./screenshots/07.History.png)

## Installation

```bash
git clone <repository-url>
cd gymquest
npm ci
```

GymQuest starts without an environment file, API key or subscription.

Run:

```bash
npm run dev
```

## Future Improvements

- User authentication
- Cloud database integration
- Social features
- Leaderboards
- AI workout recommendations
- Nutrition tracking
- Mobile application version

## Author

João Victor

Built as a personal portfolio project to improve React development skills and create a fitness application that combines workout tracking with RPG-style progression systems.

## Verification

Use Node.js 24, then run `npm ci`, `npm run lint`, `npm run test:run` and `npm run build`. GitHub Actions runs these checks on pushes and pull requests. See [release readiness](docs/qa/release-readiness.md) for the local Chrome harness, build measurements, security findings and browser limitations.
