import { Router } from 'express';
import { z } from 'zod';
import User from '../models/User.js';
import { Habit, HabitLog, Reflection } from '../models/Habit.js';
import { asyncHandler, httpError } from '../middleware/error.js';
import { addDays } from '../utils/scheduler.js';

const r = Router();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const own = req => ({ _id: req.params.id, user: req.userId });
const STARTERS = [['Workout', 'check', 4], ['Meditation', 'minutes', 5], ['Reading', 'minutes', 5], ['Journal', 'check', 5], ['Walk', 'check', 3]];
const habitBody = z.object({ name: z.string().trim().min(1).max(40), mode: z.enum(['check', 'minutes']), target: z.number().int().min(1).max(7) });

r.get('/week', asyncHandler(async (req, res) => {
  const { week } = z.object({ week: date }).parse(req.query);
  const user = await User.findById(req.userId).select('habitsSeeded');
  if (!user.habitsSeeded) {
    await Habit.insertMany(STARTERS.map(([name, mode, target]) => ({ user: req.userId, name, mode, target })));
    await User.updateOne({ _id: req.userId }, { habitsSeeded: true });
  }
  const [habits, logs] = await Promise.all([
    Habit.find({ user: req.userId }).sort('createdAt _id').lean(),
    HabitLog.find({ user: req.userId, date: { $gte: week, $lte: addDays(week, 6) } }).lean()
  ]);
  const by = {};
  for (const l of logs) (by[String(l.habit)] ??= {})[l.date] = l.minutes;
  res.json(habits.map(h => {
    const days = by[String(h._id)] || {};
    return { ...h, days, done: Object.keys(days).length, minutes: Object.values(days).reduce((a, b) => a + b, 0) };
  }));
}));

r.get('/reflection', asyncHandler(async (req, res) => {
  const { date: d } = z.object({ date }).parse(req.query);
  res.json((await Reflection.findOne({ user: req.userId, date: d }).lean()) || { text: '' });
}));

r.put('/reflection', asyncHandler(async (req, res) => {
  const { date: d, text } = z.object({ date, text: z.string().trim().max(300) }).parse(req.body);
  res.json(await Reflection.findOneAndUpdate({ user: req.userId, date: d }, { text }, { upsert: true, new: true, setDefaultsOnInsert: true }));
}));

r.post('/', asyncHandler(async (req, res) => {
  const data = habitBody.parse(req.body);
  if ((await Habit.countDocuments({ user: req.userId })) >= 12) throw httpError(400, 'Up to 12 habits. Remove one first.');
  res.status(201).json(await Habit.create({ ...data, user: req.userId }));
}));

r.put('/:id', asyncHandler(async (req, res) => {
  const h = await Habit.findOneAndUpdate(own(req), habitBody.partial().parse(req.body), { new: true });
  if (!h) throw httpError(404, 'Habit not found');
  res.json(h);
}));

r.delete('/:id', asyncHandler(async (req, res) => {
  if (!(await Habit.findOneAndDelete(own(req)))) throw httpError(404, 'Habit not found');
  await HabitLog.deleteMany({ user: req.userId, habit: req.params.id });
  res.json({ ok: true });
}));

r.post('/:id/log', asyncHandler(async (req, res) => {
  const { date: d, minutes } = z.object({ date, minutes: z.number().int().min(0).max(1440).default(0) }).parse(req.body);
  if (!(await Habit.exists(own(req)))) throw httpError(404, 'Habit not found');
  res.json(await HabitLog.findOneAndUpdate({ user: req.userId, habit: req.params.id, date: d }, { minutes }, { upsert: true, new: true, setDefaultsOnInsert: true }));
}));

r.delete('/:id/log/:date', asyncHandler(async (req, res) => {
  await HabitLog.deleteOne({ user: req.userId, habit: req.params.id, date: date.parse(req.params.date) });
  res.json({ ok: true });
}));

export default r;
