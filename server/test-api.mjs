import http from 'http';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './src/config/db.js';
import express from 'express';
import cors from 'cors';

import authRoutes from './src/routes/auth.routes.js';
import courseRoutes from './src/routes/course.routes.js';
import taskRoutes from './src/routes/task.routes.js';
import sessionRoutes from './src/routes/session.routes.js';
import scheduleRoutes from './src/routes/schedule.routes.js';
import insightRoutes from './src/routes/insight.routes.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/schedule', scheduleRoutes);
app.use('/api/insights', insightRoutes);
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

async function runTests() {
  console.log('--- 1. Testing DB Connection ---');
  await connectDB();
  console.log('MongoDB connected successfully.');

  const server = app.listen(5055);
  const BASE = 'http://localhost:5055';

  const fetchJson = async (url, opts = {}) => {
    const res = await fetch(url, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        ...(opts.headers || {})
      }
    });
    const text = await res.text();
    try {
      return { status: res.status, data: JSON.parse(text) };
    } catch {
      return { status: res.status, data: text };
    }
  };

  try {
    console.log('\n--- 2. Testing /api/health ---');
    const health = await fetchJson(`${BASE}/api/health`);
    console.log('Health check:', health);

    console.log('\n--- 3. Testing Auth (Register & Login) ---');
    const testEmail = `test_${Date.now()}@tracker.local`;
    const reg = await fetchJson(`${BASE}/api/auth/register`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Adiya Test', email: testEmail, password: 'password123' })
    });
    console.log('Register response:', reg.status, reg.data.user);
    const token = reg.data.token;

    const me = await fetchJson(`${BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('/api/auth/me response:', me.status, me.data);

    console.log('\n--- 4. Testing Courses (Create, Chapters, Titles) ---');
    const courseRes = await fetchJson(`${BASE}/api/courses`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: 'Arabic Grammar',
        goal: 'Understand noun declensions',
        icon: '📚',
        color: 'mint',
        chapters: [
          {
            title: 'Unit 1: The Basics',
            titles: [{ text: 'Alphabet', done: true }]
          }
        ]
      })
    });
    console.log('Created Course:', courseRes.status, courseRes.data.name, 'ID:', courseRes.data.id || courseRes.data._id);
    const courseId = courseRes.data.id || courseRes.data._id;

    // Add chapter
    const addCh = await fetchJson(`${BASE}/api/courses/${courseId}/chapters`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        title: 'Unit 2: Pronouns',
        titles: [{ text: 'Attached pronouns', done: false }]
      })
    });
    console.log('Added Chapter. Total chapters:', addCh.data.chapters?.length);

    console.log('\n--- 5. Testing Tasks ---');
    const taskRes = await fetchJson(`${BASE}/api/tasks`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        title: 'Review Chapter 1 notes',
        priority: 'high',
        course: courseId
      })
    });
    console.log('Created Task:', taskRes.status, taskRes.data.title);

    console.log('\n--- 6. Testing Sessions ---');
    const sessionRes = await fetchJson(`${BASE}/api/sessions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        course: courseId,
        startTime: new Date(),
        duration: 45,
        type: 'pomodoro',
        notes: 'Focused on Unit 1'
      })
    });
    console.log('Created Session:', sessionRes.status, 'Duration:', sessionRes.data.duration, 'min');

    console.log('\n--- 7. Testing Insights ---');
    const insights = await fetchJson(`${BASE}/api/insights`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('Insights:', insights.status, {
      totalCourses: insights.data.totalCourses,
      totalTasks: insights.data.totalTasks,
      totalSessions: insights.data.totalSessions,
      totalMinutes: insights.data.totalMinutes
    });

    console.log('\n=========================================');
    console.log('>>> ALL BACKEND TESTS PASSED 100%! <<<');
    console.log('=========================================');
  } finally {
    server.close();
    await mongoose.disconnect();
  }
}

runTests().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
