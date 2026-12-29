# CalBreaker — Gym Exercise Tracking Calendar (MERN)

Single-page gym exercise tracking calendar built with React, Vite, Tailwind CSS, Framer Motion, Express.js, and MongoDB.

## Project Structure

```text
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── config/db.js
│       ├── controllers/workoutController.js
│       ├── middleware/errorHandler.js
│       ├── models/Workout.js
│       ├── routes/workoutRoutes.js
│       ├── utils/dateUtils.js
│       └── server.js
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── api/workoutsApi.js
        ├── components/
        │   ├── AnimatedCounter.jsx
        │   ├── CalendarDayCard.jsx
        │   ├── StatsSection.jsx
        │   └── WorkoutModal.jsx
        ├── utils/calendarUtils.js
        ├── App.jsx
        ├── index.css
        └── main.jsx
```

## Setup & Running Locally

### 1. Backend

1. Ensure MongoDB is running locally (default `mongodb://127.0.0.1:27017/gym-calendar`), or update `backend/.env` with your `MONGO_URI`.
2. Install and start the backend:

```bash
cd backend
npm install
npm run dev
```

The API server listens on `http://localhost:5000` by default.

### 2. Frontend

1. Check `frontend/.env` (`VITE_API_URL=http://localhost:5000/api`).
2. Install and start Vite:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
