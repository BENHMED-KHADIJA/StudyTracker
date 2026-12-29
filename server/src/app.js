import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import authRoutes from './routes/auth.routes.js';
import courseRoutes from './routes/course.routes.js';
import taskRoutes from './routes/task.routes.js';
import sessionRoutes from './routes/session.routes.js';
import scheduleRoutes from './routes/schedule.routes.js';
import insightRoutes from './routes/insight.routes.js';

dotenv.config();

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/schedule', scheduleRoutes);
app.use('/api/insights', insightRoutes);
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// Return JSON errors (e.g. malformed JSON body) instead of HTML
app.use((err, _req, res, _next) => {
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ message: err.message || 'Server error' });
});

export default app;
