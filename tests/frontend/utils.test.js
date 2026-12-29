import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addDays,
  dateKey,
  daysSpanned,
  formatDuration,
  minutesToTime,
  parseDuration,
  startOfWeek,
  timeFromPosition,
} from '../../src/utils/dateUtils.js';
import { normalizeSyllabus, syllabusStats, parseSyllabusImport } from '../../src/utils/syllabusUtils.js';
import { chapterStats, removeChaptersAndTitles } from '../../src/utils/chapterUtils.js';
import { customBlockColor, isHexColor } from '../../src/utils/blockColor.js';
import { calculateStreak } from '../../src/utils/streakUtils.js';
import { buildInsights } from '../../src/utils/insightsUtils.js';
import { parseCoachReply } from '../../src/utils/aiCoach.js';
import {
  isObjectId,
  toBackendBlock,
  toBackendCourse,
  toBackendTask,
  toFrontendBlock,
  toFrontendCourse,
  toFrontendTask,
} from '../../src/lib/api.js';
import {
  fieldErrorsFromZod,
  firstZodError,
  loginSchema,
  registerSchema,
  verifyCodeSchema,
} from '../../src/lib/authSchemas.js';

test('duration formatting and parsing handle minute, zero, and hour forms', () => {
  assert.equal(formatDuration(90), '1.5h');
  assert.equal(formatDuration(65), '1h 5m');
  assert.equal(formatDuration(0), '0m');
  assert.equal(parseDuration('0'), 0);
  assert.equal(parseDuration('0m'), 0);
  assert.equal(parseDuration('1h 30m'), 90);
  assert.equal(parseDuration('4.5'), 270);
  assert.equal(parseDuration('1:15'), 75);
  assert.equal(parseDuration('not a duration'), null);
});

test('calendar helpers start weeks on Monday and clamp positions safely', () => {
  const monday = startOfWeek(new Date(2024, 0, 3, 15));
  assert.equal(monday.getDay(), 1);
  assert.equal(monday.getHours(), 0);
  assert.equal(timeFromPosition(45), '01:30');
  assert.equal(timeFromPosition(-100), '00:00');
  assert.equal(timeFromPosition(5000), '23:45');
  assert.equal(daysSpanned('23:00', 120), 1);
  assert.equal(minutesToTime(23 * 60 + 120), '01:00');
});

test('syllabus statistics exclude headings and preserve completion state', () => {
  const syllabus = normalizeSyllabus([
    { text: 'Unit 1', heading: true },
    { text: 'Topic A', done: true },
    'Topic B',
  ]);
  assert.deepEqual(syllabusStats(syllabus), { total: 2, done: 1, pct: 50 });
});

test('syllabus import handles CSV and reports invalid JSON', () => {
  const parsed = parseSyllabusImport('section,topic,done\nUnit 1,Topic A,yes', 'topics.csv');
  assert.equal(parsed.error, '');
  assert.deepEqual(parsed.items.map(({ text, done, heading }) => ({ text, done, heading })), [
    { text: 'Unit 1', done: false, heading: true },
    { text: 'Topic A', done: true, heading: false },
  ]);
  assert.match(parseSyllabusImport('{broken', 'topics.json').error, /valid JSON/);
});

test('chapter progress counts completed titles across chapters', () => {
  assert.deepEqual(chapterStats([
    { titles: [{ text: 'A', done: true }, { text: 'B', done: false }] },
    { titles: [{ text: 'C', done: true }] },
  ]), { total: 3, done: 2, pct: 67 });
});

test('removeChaptersAndTitles removes multiple chapters and titles atomically', () => {
  const chapters = [
    { title: 'Ch 1', titles: [{ text: '1a', done: false }, { text: '1b', done: true }] },
    { title: 'Ch 2', titles: [{ text: '2a', done: false }, { text: '2b', done: false }, { text: '2c', done: true }] },
    { title: 'Ch 3', titles: [{ text: '3a', done: false }] },
  ];
  // Remove Ch 1 (index 0) and titles 2a (1:0) and 2c (1:2) plus redundant title 1a (0:0)
  const next = removeChaptersAndTitles(
    chapters,
    [0],
    [
      { chapterIndex: 0, titleIndex: 0 },
      { chapterIndex: 1, titleIndex: 0 },
      { chapterIndex: 1, titleIndex: 2 },
    ],
  );
  assert.deepEqual(next, [
    { title: 'Ch 2', titles: [{ text: '2b', done: false }] },
    { title: 'Ch 3', titles: [{ text: '3a', done: false }] },
  ]);
  // Removing multiple chapters leaves remaining untouched
  assert.deepEqual(
    removeChaptersAndTitles(chapters, [0, 2], []).map((c) => c.title),
    ['Ch 2'],
  );
});

test('customBlockColor validates hex values and derives palette', () => {
  assert.equal(isHexColor('#4fa77c'), true);
  assert.equal(isHexColor('red'), false);
  assert.equal(customBlockColor('invalid'), null);
  const swatch = customBlockColor('#4FA77C');
  assert.equal(swatch.dot, '#4fa77c');
  assert.match(swatch.bg, /^#[0-9a-f]{6}$/);
  assert.match(swatch.fg, /^#[0-9a-f]{6}$/);
});

test('calculateStreak ignores breaks and counts consecutive study days', () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const sessions = [
    { id: 1, date: dateKey(today), kind: 'study' },
    { id: 2, date: dateKey(addDays(today, -1)), kind: 'study' },
    { id: 3, date: dateKey(addDays(today, -2)), kind: 'break' },
    { id: 4, date: dateKey(addDays(today, -3)), kind: 'study' },
  ];
  const streak = calculateStreak(sessions, [1, 2, 3, 4]);
  assert.equal(streak.currentStreak, 2);
  assert.equal(streak.bestStreak, 2);
  assert.equal(streak.hasCompletedToday, true);
});

test('buildInsights computes focus totals, completion rate, and ignores breaks', () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tKey = dateKey(today);
  const sessions = [
    { id: 0, date: tKey, time: '09:00', length: 60, kind: 'study', courseId: 1 },
    { id: 1, date: tKey, time: '10:00', length: 30, kind: 'study', courseId: 1 },
    { id: 2, date: tKey, time: '11:00', length: 15, kind: 'break', courseId: '' },
  ];
  const data = buildInsights({
    sessions,
    completed: [0, 2],
    courses: [{ id: 1, name: 'Arabic', color: 'lav' }],
    tasks: [{ id: 1, done: true }, { id: 2, done: false, priority: 'high' }],
    days: 7,
    goal: 60,
  });
  assert.equal(data.focus, 60);
  assert.equal(data.planned, 2);
  assert.equal(data.completedCount, 1);
  assert.equal(data.completionRate, 50);
  assert.equal(data.goalDays, 1);
  assert.equal(data.taskStats.done, 1);
  assert.equal(data.taskStats.open, 1);
  assert.equal(data.taskStats.priority.high, 1);
});

test('parseCoachReply strips code fences, clamps minutes, and validates course IDs', () => {
  const raw = '```json\n' + JSON.stringify({
    summary: 'Steady week.',
    highlights: [{ tone: 'good', text: 'Met goal twice.' }],
    plan: [
      { title: 'Review', date: '2099-01-02', time: '09:00', minutes: 999, courseId: '1', why: 'Recall' },
      { title: 'Past', date: '2000-01-01', time: '09:00', minutes: 30, courseId: 1 },
    ],
    recalls: [{ topic: 'Verbs', date: '2099-01-03', minutes: 5, courseId: 999, why: 'Spaced' }],
    improvements: [{ text: 'Shorten late blocks.' }],
  }) + '\n```';
  const parsed = parseCoachReply(raw, [{ id: 1, name: 'Arabic' }], '2026-12-26');
  assert.equal(parsed.summary, 'Steady week.');
  assert.equal(parsed.plan.length, 1);
  assert.equal(parsed.plan[0].minutes, 240);
  assert.equal(parsed.plan[0].courseId, 1);
  assert.equal(parsed.recalls[0].minutes, 10);
  assert.equal(parsed.recalls[0].courseId, null);
});

test('api mappers round-trip courses, tasks, and schedule blocks cleanly', () => {
  const oid = '507f1f77bcf86cd799439011';
  assert.equal(isObjectId(oid), true);
  assert.equal(isObjectId('12345'), false);

  const coursePayload = toBackendCourse({
    id: 1,
    name: ' Arabic ',
    goal: 'Grammar',
    color: 'lav',
    chapters: [{ title: 'Unit 1', titles: [{ text: 'Nouns', done: true }, { text: '   ', done: false }] }],
  });
  assert.equal(coursePayload.name, 'Arabic');
  assert.equal(coursePayload.chapters[0].titles.length, 1);
  assert.equal(toFrontendCourse({ _id: oid, ...coursePayload }).id, oid);

  const taskPayload = toBackendTask({ title: 'Essay', courseId: oid, dueDate: '2026-12-31', priority: 'high', done: false });
  assert.equal(taskPayload.course, oid);
  assert.equal(taskPayload.dueDate, '2026-12-31T00:00:00.000Z');
  assert.equal(toFrontendTask({ id: oid, ...taskPayload, course: { id: oid, name: 'Arabic' } }).courseId, oid);
  assert.equal(toFrontendTask({ id: oid, ...taskPayload }).dueDate, '2026-12-31');

  const blockPayload = toBackendBlock({
    title: 'Walk',
    kind: 'break',
    courseId: oid,
    date: '2026-12-28',
    time: '15:00',
    length: 15,
    color: '#4fa77c',
  }, true);
  assert.equal(blockPayload.course, null);
  assert.equal(blockPayload.kind, 'break');
  assert.equal(blockPayload.done, true);
  const feBlock = toFrontendBlock({ id: oid, ...blockPayload });
  assert.equal(feBlock.id, oid);
  assert.equal(feBlock.done, true);
  assert.equal(feBlock.color, '#4fa77c');
});

test('zod auth schemas validate login, register, and verification codes', () => {
  const goodLogin = loginSchema.safeParse({ email: ' user@example.com ', password: 'x' });
  assert.equal(goodLogin.success, true);
  assert.equal(goodLogin.data.email, 'user@example.com');

  const badLogin = loginSchema.safeParse({ email: 'not-an-email', password: '' });
  assert.equal(badLogin.success, false);
  assert.equal(typeof firstZodError(badLogin.error), 'string');
  const errs = fieldErrorsFromZod(badLogin.error);
  assert.ok(errs.email);
  assert.ok(errs.password);

  assert.equal(registerSchema.safeParse({ name: 'Ada', email: 'ada@example.com', password: '123' }).success, false);
  assert.equal(registerSchema.safeParse({ name: 'Ada', email: 'ada@example.com', password: 'password123' }).success, true);

  const code = verifyCodeSchema.safeParse({ email: 'ada@example.com', code: '123 456' });
  assert.equal(code.success, true);
  assert.equal(code.data.code, '123456');
  assert.equal(verifyCodeSchema.safeParse({ email: 'ada@example.com', code: '12ab' }).success, false);
});
