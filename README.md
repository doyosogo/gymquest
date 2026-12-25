# GymQuest

GymQuest is a fitness tracking web application that turns workouts into RPG-style quests.

The idea behind the project was to make training feel more engaging than simply logging exercises. Instead of only tracking workouts, users can earn XP, level up, complete weekly quests, unlock achievements, maintain streaks, and track personal records.

I built this project to improve my React skills while creating something that I would actually use myself. It combines workout tracking with game-like progression systems to make training more motivating and enjoyable.

## Features

- Create custom workout plans
- Browse 171 bundled exercises and filter by muscle group and equipment
- View exercise details and text instructions
- Start and resume workouts, log individual sets, and use a persistent rest countdown
- Earn XP for completed workouts
- Level system with progression tracking
- Weekly quest system with rewards
- Streak tracking
- Personal records tracking
- Verified workout summaries, searchable training history, and per-session details
- Progress analytics with date filters, training consistency and exercise-specific trends
- Recorded training-volume charts and an all-time personal record explorer
- Achievement system
- Responsive modern UI

## Tech Stack

### Frontend

- React
- React Router
- Tailwind CSS
- Framer Motion
- Recharts

### Exercise catalog

The bundled exercise library covers common gym and conditioning movements. Search runs locally once the app has loaded. Exercise details use original text instructions and require no external media.

### Storage

- LocalStorage

## How It Works

1. Create a workout plan using exercises from the bundled library.
2. Start a routine, log individual sets, then explicitly finish the workout.
3. Earn XP based on completed exercises.
4. Level up your profile and improve your streak.
5. Complete weekly quests for bonus rewards.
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
