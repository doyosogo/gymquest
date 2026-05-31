# GymQuest

GymQuest is a fitness tracking web application that turns workouts into RPG-style quests.

The idea behind the project was to make training feel more engaging than simply logging exercises. Instead of only tracking workouts, users can earn XP, level up, complete weekly quests, unlock achievements, maintain streaks, and track personal records.

I built this project to improve my React skills while creating something that I would actually use myself. It combines workout tracking with game-like progression systems to make training more motivating and enjoyable.

## Features

- Create custom workout plans
- Search exercises using the ExerciseDB API
- View exercise details and demonstration GIFs
- Log workouts with sets, reps, and weight
- Earn XP for completed workouts
- Level system with progression tracking
- Weekly quest system with rewards
- Streak tracking
- Personal records tracking
- Workout history page
- Progress insights and analytics
- Charts for XP and training volume
- Achievement system
- Responsive modern UI

## Tech Stack

### Frontend

- React
- React Router
- Tailwind CSS
- Framer Motion
- Recharts

### API

- ExerciseDB API (RapidAPI)

### Storage

- LocalStorage

## How It Works

1. Create a workout plan using exercises from the ExerciseDB API.
2. Complete your workout and log sets, reps, and weight.
3. Earn XP based on completed exercises.
4. Level up your profile and improve your streak.
5. Complete weekly quests for bonus rewards.
6. Track personal records, workout history, and training insights.

## Screenshots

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
npm install
```

Create a `.env` file:

```env
VITE_RAPIDAPI_KEY=your_api_key_here
```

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
