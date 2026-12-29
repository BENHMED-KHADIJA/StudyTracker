# Study Tracker — Backend

Node.js + Express + MongoDB REST API for the Study Tracker frontend.

## Stack
- **Runtime**: Node.js (ESM)
- **Framework**: Express
- **Database**: MongoDB via Mongoose
- **Auth**: JWT + bcryptjs

## Setup

```bash
cd server
cp .env.example .env     # fill in MONGO_URI and JWT_SECRET
npm install
npm run dev              # starts with nodemon on port 5000
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login → JWT |
| GET  | `/api/auth/me` | Current user |
| GET/POST | `/api/courses` | List / create courses |
| PUT/DELETE | `/api/courses/:id` | Update / delete course |
| GET/POST | `/api/tasks` | List / create tasks |
| PUT/DELETE | `/api/tasks/:id` | Update / delete task |
| GET/POST | `/api/sessions` | List / create study sessions |
| PUT/DELETE | `/api/sessions/:id` | Update / delete session |
| GET/POST | `/api/schedule` | List / create schedule blocks |
| PUT/DELETE | `/api/schedule/:id` | Update / delete block |
| GET | `/api/insights` | Aggregated stats |
| GET | `/api/health` | Health check |

All routes except `/api/auth/*` require `Authorization: Bearer <token>`.
