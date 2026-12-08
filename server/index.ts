import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { db } from './database.js';
import { clearSessionCookie, createSession, requireAuth, setSessionCookie } from './auth.js';
import { AIServiceError, askModel } from './ai.js';
import { discoveries, getTopic, subjects } from './curriculum.js';

const app = express();
const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || '0.0.0.0';
const production = process.env.NODE_ENV === 'production';
const developmentOrigins = production ? [] : [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://192.168.31.176:5173',
  'http://localhost:3101',
  'http://127.0.0.1:3101',
  'capacitor://localhost',
  'https://localhost'
];
const configuredOrigins = (process.env.CORS_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean);
const allowedOrigins = new Set([...developmentOrigins, ...configuredOrigins]);
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: production ? {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'style-src-attr': ["'unsafe-inline'"],
      'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:']
    }
  } : false
}));
app.use(cors({
  credentials: true,
  origin(origin, callback) {
    callback(null, !origin || allowedOrigins.has(origin) ? origin || false : false);
  }
}));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use((req, res, next) => {
  const writes = ['POST', 'PUT', 'PATCH', 'DELETE'];
  const origin = req.get('origin');
  let matchesRequestHost = false;
  if (origin) {
    try { matchesRequestHost = new URL(origin).host === req.get('host'); } catch { matchesRequestHost = false; }
  }
  if (req.path.startsWith('/api/') && writes.includes(req.method) && origin && !allowedOrigins.has(origin) && !matchesRequestHost) {
    res.status(403).json({ error: 'This app origin is not allowed to make changes.' });
    return;
  }
  next();
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please wait a little and try again.' }
});
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'SOUL needs a moment to catch its breath. Please try again in a minute.' }
});

const authBody = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(70).optional(),
  grade: z.string().trim().max(40).optional()
});
const chatBody = z.object({
  message: z.string().trim().min(1).max(4000),
  subject: z.string().max(80).optional(),
  topic: z.string().max(100).optional(),
  grade: z.string().max(40).optional(),
  mode: z.enum(['explore', 'focus', 'revision', 'challenge']).default('explore'),
  style: z.enum(['clear', 'simple', 'examples', 'steps', 'analogy', 'short']).default('clear')
});
const noteBody = z.object({
  title: z.string().trim().min(1).max(120),
  subject: z.string().max(80).default(''),
  content: z.string().max(20_000).default(''),
  kind: z.enum(['note', 'flashcard', 'summary', 'revision', 'mindmap']).default('note')
});
const quizGenerateBody = z.object({
  subject: z.string().trim().min(1).max(80),
  topic: z.string().trim().min(1).max(100),
  difficulty: z.enum(['gentle', 'steady', 'stretch']).default('steady'),
  count: z.number().int().min(3).max(10).default(5)
});
const activityBody = z.object({
  subject: z.string().trim().min(1).max(80),
  topic: z.string().trim().min(1).max(100),
  kind: z.enum(['topic_complete', 'study']),
  minutes: z.number().int().min(0).max(240).default(0)
});

function validationError<T>(schema: z.ZodType<T>, body: unknown, res: express.Response): T | null {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please check the information and try again.' });
    return null;
  }
  return parsed.data;
}

function userById(id: string) {
  return db.prepare('SELECT id, email, display_name AS name, grade, created_at AS createdAt FROM users WHERE id = ?').get(id) as
    { id: string; email: string; name: string; grade: string; createdAt: string } | undefined;
}

app.get('/api/health', (_req, res) => {
  try {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    console.error('Health check could not reach the database:', error);
    res.status(503).json({ status: 'error', database: 'unavailable' });
  }
});

app.post('/api/auth/register', authLimiter, async (req, res) => {
  const body = validationError(authBody, req.body, res);
  if (!body) return;
  if (!body.name) {
    res.status(400).json({ error: 'Please add your name to create an account.' });
    return;
  }
  try {
    const id = randomUUID();
    const passwordHash = await bcrypt.hash(body.password, 12);
    db.prepare('INSERT INTO users (id, email, password_hash, display_name, grade, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, body.email.trim().toLowerCase(), passwordHash, body.name, body.grade || '', new Date().toISOString());
    setSessionCookie(res, createSession(id));
    res.status(201).json({ user: userById(id) });
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
      res.status(409).json({ error: 'An account with that email already exists.' });
      return;
    }
    console.error('Registration failed:', error);
    res.status(500).json({ error: 'We could not create your account. Please try again.' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  const body = validationError(authBody.omit({ name: true, grade: true }), req.body, res);
  if (!body) return;
  const user = db.prepare('SELECT id, password_hash FROM users WHERE email = ? COLLATE NOCASE').get(body.email.trim()) as
    { id: string; password_hash: string } | undefined;
  if (!user || !(await bcrypt.compare(body.password, user.password_hash))) {
    res.status(401).json({ error: 'That email and password do not match.' });
    return;
  }
  setSessionCookie(res, createSession(user.id));
  res.json({ user: userById(user.id) });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res, next) => {
  if (!req.cookies?.primer_session) {
    res.json({ user: null });
    return;
  }
  requireAuth(req, res, next);
}, (req, res) => {
  const user = userById(req.userId!);
  if (!user) {
    clearSessionCookie(res);
    res.status(401).json({ error: 'Your account could not be found. Please sign in again.' });
    return;
  }
  res.json({ user });
});

app.get('/api/subjects', (_req, res) => res.json({ subjects }));

app.get('/api/discovery', (_req, res) => {
  const day = Math.floor(Date.now() / 86_400_000);
  res.json({ discovery: discoveries[day % discoveries.length] });
});

app.get('/api/notes', requireAuth, (req, res) => {
  const notes = db.prepare('SELECT id, title, subject, content, kind, updated_at AS updatedAt FROM notes WHERE user_id = ? ORDER BY updated_at DESC')
    .all(req.userId);
  res.json({ notes });
});

app.post('/api/notes', requireAuth, (req, res) => {
  const body = validationError(noteBody, req.body, res);
  if (!body) return;
  const id = randomUUID();
  const updatedAt = new Date().toISOString();
  db.prepare('INSERT INTO notes (id, user_id, title, subject, content, kind, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, req.userId, body.title, body.subject, body.content, body.kind, updatedAt);
  res.status(201).json({ note: { id, ...body, updatedAt } });
});

app.put('/api/notes/:id', requireAuth, (req, res) => {
  const body = validationError(noteBody, req.body, res);
  if (!body) return;
  const updatedAt = new Date().toISOString();
  const result = db.prepare('UPDATE notes SET title = ?, subject = ?, content = ?, kind = ?, updated_at = ? WHERE id = ? AND user_id = ?')
    .run(body.title, body.subject, body.content, body.kind, updatedAt, req.params.id, req.userId);
  if (!result.changes) {
    res.status(404).json({ error: 'That memory could not be found.' });
    return;
  }
  res.json({ note: { id: req.params.id, ...body, updatedAt } });
});

app.delete('/api/notes/:id', requireAuth, (req, res) => {
  const result = db.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').run(req.params.id, req.userId);
  if (!result.changes) {
    res.status(404).json({ error: 'That memory could not be found.' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/history', requireAuth, (req, res) => {
  const messages = db.prepare('SELECT role, content, created_at AS createdAt FROM messages WHERE user_id = ? ORDER BY created_at ASC LIMIT 100')
    .all(req.userId);
  res.json({ messages });
});

app.post('/api/ai/chat', requireAuth, aiLimiter, async (req, res) => {
  const body = validationError(chatBody, req.body, res);
  if (!body) return;
  const user = userById(req.userId!);
  const recent = db.prepare('SELECT role, content FROM messages WHERE user_id = ? ORDER BY created_at DESC LIMIT 12')
    .all(req.userId) as { role: 'user' | 'assistant'; content: string }[];
  const selectedTopic = body.subject && body.topic
    ? getTopic(body.subject.toLowerCase(), body.topic.toLowerCase())
    : undefined;
  const styleInstructions: Record<typeof body.style, string> = {
    clear: 'Explain clearly and naturally.',
    simple: 'Use simple, age-appropriate English and define unfamiliar words.',
    examples: 'Teach with concrete, relatable examples.',
    steps: 'Break the explanation into numbered, manageable steps.',
    analogy: 'Use a memorable analogy, then connect it back to the real concept.',
    short: 'Keep the answer concise, focused, and under 100 words.'
  };
  const modeInstructions: Record<typeof body.mode, string> = {
    explore: 'Encourage curiosity and invite the learner to explore why.',
    focus: 'Stay tightly focused on the learner’s current topic.',
    revision: 'Help the learner retrieve and strengthen what they already know.',
    challenge: 'Stretch the learner with a thoughtful question after explaining.'
  };
  const system = [
    'You are SOUL, a warm, patient one-to-one learning companion inside THE PRIMER.',
    'Teach rather than simply giving answers: meet the learner at their level, explain concepts accurately, use examples, and ask one gentle check-for-understanding question when appropriate.',
    `Learner name: ${user?.name || 'learner'}. Grade/level: ${body.grade || user?.grade || 'not specified'}.`,
    `Current subject: ${body.subject || 'not specified'}. Topic: ${selectedTopic?.name || body.topic || 'not specified'}.`,
    styleInstructions[body.style],
    modeInstructions[body.mode],
    'Never claim to remember anything that is not present in this conversation. Do not invent learner progress.'
  ].join(' ');
  try {
    const answer = await askModel([
      { role: 'system', content: system },
      ...recent.reverse(),
      { role: 'user', content: body.message }
    ]);
    const timestamp = new Date().toISOString();
    const insert = db.prepare('INSERT INTO messages (id, user_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)');
    const save = db.transaction(() => {
      insert.run(randomUUID(), req.userId, 'user', body.message, timestamp);
      insert.run(randomUUID(), req.userId, 'assistant', answer, timestamp);
    });
    save();
    res.json({ answer, createdAt: timestamp });
  } catch (error) {
    if (error instanceof AIServiceError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('SOUL request failed:', error);
    res.status(500).json({ error: 'SOUL could not answer right now. Please try again.' });
  }
});

app.post('/api/ai/quiz', requireAuth, aiLimiter, async (req, res) => {
  const body = validationError(quizGenerateBody, req.body, res);
  if (!body) return;
  const user = userById(req.userId!);
  const prompt = [
    `Create ${body.count} original multiple-choice questions about "${body.topic}" in "${body.subject}".`,
    `Difficulty: ${body.difficulty}. Learner grade: ${user?.grade || 'not specified'}.`,
    'Return only valid JSON with this shape: {"questions":[{"question":"...","options":["...","...","...","..."],"answer":0,"explanation":"..."}]}.',
    'Each question must have exactly four distinct options, answer must be an integer index from 0 to 3, and explanation should teach the idea. Avoid trick questions.'
  ].join(' ');
  try {
    const result = await askModel([{ role: 'system', content: 'You create accurate, age-appropriate educational assessments. Return valid JSON only.' }, { role: 'user', content: prompt }], true);
    let parsed: unknown;
    try { parsed = JSON.parse(result); } catch { throw new AIServiceError('The AI generated a quiz in an unreadable format. Please generate it again.'); }
    const questionSchema = z.object({
      question: z.string().min(1).max(700),
      options: z.array(z.string().min(1).max(300)).length(4),
      answer: z.number().int().min(0).max(3),
      explanation: z.string().min(1).max(1200)
    });
    const quizSchema = z.object({ questions: z.array(questionSchema).min(3).max(10) });
    const validated = quizSchema.safeParse(parsed);
    if (!validated.success) throw new AIServiceError('The AI generated quiz did not pass validation. Please try again.');
    if (validated.data.questions.length !== body.count
      || validated.data.questions.some((question) => new Set(question.options).size !== question.options.length)) {
      throw new AIServiceError('The AI generated quiz did not match the requested question format. Please try again.');
    }
    const id = randomUUID();
    db.prepare('INSERT INTO quizzes (id, user_id, subject, topic, difficulty, questions_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, req.userId, body.subject, body.topic, body.difficulty, JSON.stringify(validated.data.questions), new Date().toISOString());
    const questions = validated.data.questions.map(({ answer: _answer, ...question }) => question);
    res.status(201).json({ quiz: { id, subject: body.subject, topic: body.topic, difficulty: body.difficulty, questions } });
  } catch (error) {
    if (error instanceof AIServiceError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('Quiz generation failed:', error);
    res.status(500).json({ error: 'We could not create this challenge. Please try again.' });
  }
});

app.post('/api/quizzes/:id/submit', requireAuth, (req, res) => {
  const answerBody = z.object({ answers: z.array(z.number().int().min(0).max(3)).max(10) });
  const body = validationError(answerBody, req.body, res);
  if (!body) return;
  const quiz = db.prepare('SELECT id, user_id, subject, topic, questions_json FROM quizzes WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.userId) as { id: string; user_id: string; subject: string; topic: string; questions_json: string } | undefined;
  if (!quiz) {
    res.status(404).json({ error: 'This challenge is no longer available. Create a new one to continue.' });
    return;
  }
  const questions = JSON.parse(quiz.questions_json) as { answer: number; explanation: string }[];
  if (body.answers.length !== questions.length) {
    res.status(400).json({ error: 'Please answer every question before finishing the challenge.' });
    return;
  }
  const score = questions.reduce((total, question, index) => total + Number(question.answer === body.answers[index]), 0);
  const createdAt = new Date().toISOString();
  const attemptId = randomUUID();
  db.prepare('INSERT INTO quiz_attempts (id, user_id, quiz_id, score, total, answers_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(attemptId, req.userId, quiz.id, score, questions.length, JSON.stringify(body.answers), createdAt);
  db.prepare('INSERT INTO activities (id, user_id, subject, topic, kind, minutes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(randomUUID(), req.userId, quiz.subject, quiz.topic, 'challenge', 0, createdAt);
  res.json({
    result: {
      id: attemptId, score, total: questions.length, percent: Math.round(score / questions.length * 100),
      answers: body.answers.map((answer, index) => ({
        correct: answer === questions[index].answer,
        correctAnswer: questions[index].answer,
        explanation: questions[index].explanation
      })),
      createdAt
    }
  });
});

app.get('/api/quizzes/history', requireAuth, (req, res) => {
  const attempts = db.prepare(`
    SELECT a.id, q.subject, q.topic, q.difficulty, a.score, a.total, a.created_at AS createdAt
    FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id
    WHERE a.user_id = ? ORDER BY a.created_at DESC LIMIT 50
  `).all(req.userId);
  res.json({ attempts });
});

app.post('/api/progress', requireAuth, (req, res) => {
  const body = validationError(activityBody, req.body, res);
  if (!body) return;
  const createdAt = new Date().toISOString();
  if (!getTopic(body.subject, body.topic)) {
    res.status(400).json({ error: 'Choose a topic from your knowledge galaxy.' });
    return;
  }
  if (body.kind === 'study' && body.minutes !== 1) {
    res.status(400).json({ error: 'Study time is recorded one minute at a time by the focus timer.' });
    return;
  }
  if (body.kind === 'study') {
    const latest = db.prepare("SELECT created_at AS createdAt FROM activities WHERE user_id = ? AND kind = 'study' ORDER BY created_at DESC LIMIT 1")
      .get(req.userId) as { createdAt: string } | undefined;
    if (latest && Date.now() - new Date(latest.createdAt).getTime() < 50_000) {
      res.status(429).json({ error: 'Study time can only be recorded once each minute. Keep going; the focus timer will track the next minute.' });
      return;
    }
  }
  db.prepare('INSERT INTO activities (id, user_id, subject, topic, kind, minutes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(randomUUID(), req.userId, body.subject, body.topic, body.kind, body.kind === 'study' ? 1 : 0, createdAt);
  res.status(201).json({ ok: true, createdAt });
});

app.get('/api/progress', requireAuth, (req, res) => {
  const subjectStats = db.prepare(`
    SELECT subject, SUM(minutes) AS minutes, COUNT(DISTINCT CASE WHEN kind = 'topic_complete' THEN topic END) AS completedTopics,
      COUNT(*) AS activities
    FROM activities WHERE user_id = ? GROUP BY subject ORDER BY minutes DESC, activities DESC
  `).all(req.userId);
  const completed = db.prepare(`SELECT DISTINCT subject, topic FROM activities WHERE user_id = ? AND kind = 'topic_complete'`)
    .all(req.userId) as { subject: string; topic: string }[];
  const attempts = db.prepare(`
    SELECT q.subject, q.topic, AVG(a.score * 1.0 / a.total) AS average, COUNT(*) AS tries
    FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id
    WHERE a.user_id = ? GROUP BY q.subject, q.topic ORDER BY average ASC
  `).all(req.userId);
  const activityDays = db.prepare('SELECT DISTINCT substr(created_at, 1, 10) AS day FROM activities WHERE user_id = ? ORDER BY day DESC LIMIT 90')
    .all(req.userId) as { day: string }[];
  let streak = 0;
  const daySet = new Set(activityDays.map((row) => row.day));
  const today = new Date();
  for (let offset = 0; offset < 90; offset++) {
    const day = new Date(today);
    day.setDate(today.getDate() - offset);
    const key = day.toISOString().slice(0, 10);
    if (daySet.has(key)) streak++;
    else if (offset > 0) break;
  }
  const totalMinutes = db.prepare('SELECT COALESCE(SUM(minutes), 0) AS total FROM activities WHERE user_id = ?').get(req.userId) as { total: number };
  const recentAttempts = db.prepare(`
    SELECT score, total, created_at AS createdAt FROM quiz_attempts
    WHERE user_id = ? AND created_at >= ?
  `).all(req.userId, new Date(Date.now() - 14 * 86_400_000).toISOString()) as { score: number; total: number; createdAt: string }[];
  const thisWeekScores = recentAttempts.filter((attempt) => Date.now() - new Date(attempt.createdAt).getTime() < 7 * 86_400_000);
  const lastWeekScores = recentAttempts.filter((attempt) => {
    const age = Date.now() - new Date(attempt.createdAt).getTime();
    return age >= 7 * 86_400_000 && age < 14 * 86_400_000;
  });
  const average = (values: typeof recentAttempts) => values.length
    ? values.reduce((sum, item) => sum + item.score / item.total, 0) / values.length
    : null;
  const thisWeekAverage = average(thisWeekScores);
  const lastWeekAverage = average(lastWeekScores);
  const weeklyImprovement = thisWeekAverage === null || lastWeekAverage === null
    ? null
    : Math.round((thisWeekAverage - lastWeekAverage) * 100);
  const activeDayMinutes = db.prepare(`
    SELECT day, SUM(minutes) AS minutes FROM (
      SELECT substr(created_at, 1, 10) AS day, minutes FROM activities
      WHERE user_id = ? AND created_at >= ?
    ) GROUP BY day HAVING SUM(minutes) > 0
  `).all(req.userId, new Date(Date.now() - 7 * 86_400_000).toISOString()) as { day: string; minutes: number }[];
  const averageActiveDay = activeDayMinutes.length
    ? activeDayMinutes.reduce((sum, day) => sum + day.minutes, 0) / activeDayMinutes.length
    : 15;
  const dailyGoalMinutes = Math.min(60, Math.max(15, Math.round(averageActiveDay / 5) * 5));
  const todayMinutes = db.prepare(`
    SELECT COALESCE(SUM(minutes), 0) AS total FROM activities
    WHERE user_id = ? AND substr(created_at, 1, 10) = ?
  `).get(req.userId, new Date().toISOString().slice(0, 10)) as { total: number };
  const nextTopic = subjects.flatMap((subject) => subject.topics.map((topic) => ({ subject: subject.id, subjectName: subject.name, topic: topic.id, topicName: topic.name })))
    .find((topic) => !completed.some((item) => item.subject === topic.subject && item.topic === topic.topic));
  const weakTopic = attempts[0] as { subject: string; topic: string; average: number } | undefined;
  const recommendation = weakTopic
    ? { type: 'revision', subject: weakTopic.subject, topic: weakTopic.topic, reason: 'A little review here could make the idea stick.' }
    : nextTopic
      ? { type: 'next', ...nextTopic, reason: 'A fresh concept is waiting in your knowledge galaxy.' }
      : null;
  res.json({
    subjectStats,
    completed,
    attempts,
    totalMinutes: totalMinutes.total,
    streak,
    weeklyImprovement,
    dailyGoalMinutes,
    todayMinutes: todayMinutes.total,
    recommendation,
    recentDays: activityDays.map((item) => item.day)
  });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'This learning path could not be found.' }));

if (production) {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const staticDir = path.resolve(currentDir, '../dist');
  app.use(express.static(staticDir));
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(staticDir, 'index.html')));
}

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const code = error && typeof error === 'object' && 'code' in error
    ? error.code
    : undefined;
  if (error instanceof Error && (error.name === 'SqliteError' || (typeof code === 'string' && code.startsWith('SQLITE_')))) {
    console.error('Database request failed:', error);
    res.status(503).json({ error: 'The learning database is temporarily unavailable. Please try again shortly.' });
    return;
  }
  console.error('Unhandled API error:', error);
  res.status(500).json({ error: 'Something unexpected happened. Please try again.' });
});

const server = app.listen(port, host, () => {
  console.log(`THE PRIMER server listening on http://${host}:${port}`);
  if (!process.env.AI_API_KEY) console.warn('AI_API_KEY is not configured; SOUL and generated quizzes will explain how to enable AI.');
  if (!process.env.SESSION_SECRET) console.warn('Using a temporary development session secret; sessions will expire when the server restarts.');
});
server.on('error', (error) => {
  console.error(`THE PRIMER could not start on port ${port}: ${error.message}`);
  process.exitCode = 1;
});
