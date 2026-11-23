import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Goal, Task, WeekReview } from '../models/Plan.js';
import StudySession from '../models/StudySession.js';
import Topic from '../models/Topic.js';
import { asyncHandler, httpError } from '../middleware/error.js';
import { addDays } from '../utils/scheduler.js';

const r = Router();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const text = n => z.string().trim().max(n);
const own = req => ({ _id: req.params.id, user: req.userId });
const MAX_TASKS = 4, MAX_GOALS = 10;

// ---- daily tasks (top 3-4 per day, can be planned for tomorrow) ----
const taskBody = z.object({ title: text(200).min(1), time: z.string().regex(/^(\d{2}:\d{2})?$/).default(''), cost: text(200).default('') });

r.get('/tasks', asyncHandler(async (req, res) => {
  const { date: d } = z.object({ date }).parse(req.query);
  res.json(await Task.find({ user: req.userId, date: d }).sort('createdAt').lean());
}));

r.post('/tasks', asyncHandler(async (req, res) => {
  const { date: d, ...data } = taskBody.extend({ date }).parse(req.body);
  if ((await Task.countDocuments({ user: req.userId, date: d })) >= MAX_TASKS) throw httpError(400, 'Keep it to 4 tasks a day. Finish or remove one first.');
  res.status(201).json(await Task.create({ ...data, date: d, user: req.userId }));
}));

r.post('/tasks/carry', asyncHandler(async (req, res) => {
  const { from, to } = z.object({ from: date, to: date }).parse(req.body);
  const room = MAX_TASKS - (await Task.countDocuments({ user: req.userId, date: to }));
  const open = await Task.find({ user: req.userId, date: from, done: false }).sort('createdAt').limit(Math.max(0, room));
  await Task.updateMany({ _id: { $in: open.map(t => t._id) } }, { date: to });
  res.json({ moved: open.length });
}));

r.put('/tasks/:id', asyncHandler(async (req, res) => {
  const body = taskBody.partial().extend({ done: z.boolean().optional() }).parse(req.body);
  const t = await Task.findOneAndUpdate(own(req), body, { new: true });
  if (!t) throw httpError(404, 'Task not found');
  res.json(t);
}));

r.delete('/tasks/:id', asyncHandler(async (req, res) => {
  if (!(await Task.findOneAndDelete(own(req)))) throw httpError(404, 'Task not found');
  res.json({ ok: true });
}));

// ---- month and week goals ----
const period = z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/);
const level = z.enum(['month', 'week']);

r.get('/goals', asyncHandler(async (req, res) => {
  const q = z.object({ level, period }).parse(req.query);
  res.json(await Goal.find({ user: req.userId, ...q }).sort('createdAt').lean());
}));

r.post('/goals', asyncHandler(async (req, res) => {
  const data = z.object({ level, period, title: text(200).min(1) }).parse(req.body);
  if ((await Goal.countDocuments({ user: req.userId, level: data.level, period: data.period })) >= MAX_GOALS) throw httpError(400, 'Up to 10 goals per period. Finish or remove one first.');
  res.status(201).json(await Goal.create({ ...data, user: req.userId }));
}));

r.put('/goals/:id', asyncHandler(async (req, res) => {
  const body = z.object({ title: text(200).min(1), done: z.boolean() }).partial().parse(req.body);
  const g = await Goal.findOneAndUpdate(own(req), body, { new: true });
  if (!g) throw httpError(404, 'Goal not found');
  res.json(g);
}));

r.delete('/goals/:id', asyncHandler(async (req, res) => {
  if (!(await Goal.findOneAndDelete(own(req)))) throw httpError(404, 'Goal not found');
  res.json({ ok: true });
}));

// ---- weekly review (week = the Monday's date) ----
r.get('/review', asyncHandler(async (req, res) => {
  const { week } = z.object({ week: date }).parse(req.query);
  const end = addDays(week, 6), user = new mongoose.Types.ObjectId(req.userId);
  const [review, sess, tasks, goals, topics] = await Promise.all([
    WeekReview.findOne({ user: req.userId, week }).lean(),
    StudySession.aggregate([{ $match: { user, date: { $gte: week, $lte: end } } }, { $group: { _id: null, s: { $sum: '$seconds' } } }]),
    Task.find({ user: req.userId, date: { $gte: week, $lte: end } }).select('done').lean(),
    Goal.find({ user: req.userId, level: 'week', period: week }).select('done').lean(),
    Topic.find({ user: req.userId }).select('history').lean()
  ]);
  res.json({
    review: review || { sacrificed: '', change: '' },
    stats: {
      studySeconds: sess[0]?.s || 0,
      revisions: topics.reduce((n, t) => n + t.history.filter(h => h.date >= week && h.date <= end).length, 0),
      tasksDone: tasks.filter(t => t.done).length, tasksTotal: tasks.length,
      goalsDone: goals.filter(g => g.done).length, goalsTotal: goals.length
    }
  });
}));

r.put('/review', asyncHandler(async (req, res) => {
  const { week, ...data } = z.object({ week: date, sacrificed: text(1000).default(''), change: text(1000).default('') }).parse(req.body);
  res.json(await WeekReview.findOneAndUpdate({ user: req.userId, week }, data, { upsert: true, new: true, setDefaultsOnInsert: true }));
}));

export default r;
