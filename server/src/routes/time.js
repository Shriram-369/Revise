import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import User from '../models/User.js';
import StudySession from '../models/StudySession.js';
import { TimeCategory, TimeEntry } from '../models/Time.js';
import { asyncHandler, httpError } from '../middleware/error.js';
import { addDays } from '../utils/scheduler.js';

const r = Router();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const id24 = z.string().regex(/^[a-f0-9]{24}$/);
const own = req => ({ _id: req.params.id, user: req.userId });
const DEFAULTS = [['Sleep'], ['College'], ['Study', true], ['Travel'], ['Meals'], ['Workout'], ['Phone and social media'], ['Free time'], ['Other']];

async function categoriesFor(userId) {
  // The atomic claim makes sure the starter list is created only once.
  const claimed = await User.findOneAndUpdate({ _id: userId, timeSeeded: { $ne: true } }, { timeSeeded: true });
  if (claimed) await TimeCategory.insertMany(DEFAULTS.map(([name, isStudy], i) => ({ user: userId, name, isStudy: !!isStudy, countsAsStudy: !!isStudy, order: i })));
  return TimeCategory.find({ user: userId }).sort('order _id').lean();
}
async function studyMinutes(userId, filter) {
  const rows = await StudySession.aggregate([{ $match: { user: new mongoose.Types.ObjectId(userId), ...filter } }, { $group: { _id: null, s: { $sum: '$seconds' } } }]);
  return Math.round((rows[0]?.s || 0) / 60);
}

r.get('/day', asyncHandler(async (req, res) => {
  const { date: d } = z.object({ date }).parse(req.query);
  const categories = await categoriesFor(req.userId);
  const [entries, study] = await Promise.all([TimeEntry.find({ user: req.userId, date: d }).lean(), studyMinutes(req.userId, { date: d })]);
  res.json({ categories, entries: Object.fromEntries(entries.map(e => [String(e.category), e.minutes])), studyMinutes: study });
}));

r.get('/summary', asyncHandler(async (req, res) => {
  const { today } = z.object({ today: date }).parse(req.query);
  const range = { $gte: addDays(today, -6), $lte: today };
  const categories = await categoriesFor(req.userId);
  const [rows, study] = await Promise.all([
    TimeEntry.aggregate([{ $match: { user: new mongoose.Types.ObjectId(req.userId), date: range } }, { $group: { _id: '$category', m: { $sum: '$minutes' } } }]),
    studyMinutes(req.userId, { date: range })
  ]);
  const by = Object.fromEntries(rows.map(x => [String(x._id), x.m]));
  res.json({ categories: categories.map(c => ({ _id: c._id, name: c.name, isStudy: c.isStudy, minutes: c.isStudy ? study : by[String(c._id)] || 0 })) });
}));

r.put('/entry', asyncHandler(async (req, res) => {
  const { date: d, category, minutes } = z.object({ date, category: id24, minutes: z.number().int().min(0).max(1440) }).parse(req.body);
  const cat = await TimeCategory.findOne({ _id: category, user: req.userId });
  if (!cat) throw httpError(404, 'Category not found');
  if (cat.isStudy) throw httpError(400, 'Study time comes from the timer and study sessions');
  const key = { user: req.userId, category, date: d };
  if (minutes === 0) await TimeEntry.deleteOne(key); else await TimeEntry.updateOne(key, { minutes }, { upsert: true });
  res.json({ ok: true });
}));

r.post('/copy', asyncHandler(async (req, res) => {
  const { from, to } = z.object({ from: date, to: date }).parse(req.body);
  const src = await TimeEntry.find({ user: req.userId, date: from }).lean();
  await TimeEntry.deleteMany({ user: req.userId, date: to });
  if (src.length) await TimeEntry.insertMany(src.map(e => ({ user: req.userId, category: e.category, date: to, minutes: e.minutes })));
  res.json({ copied: src.length });
}));

const catBody = z.object({ name: z.string().trim().min(1).max(30), countsAsStudy: z.boolean() });

r.post('/categories', asyncHandler(async (req, res) => {
  const { name } = catBody.pick({ name: true }).parse(req.body);
  const count = await TimeCategory.countDocuments({ user: req.userId });
  if (count >= 15) throw httpError(400, 'Up to 15 categories. Remove one first.');
  res.status(201).json(await TimeCategory.create({ user: req.userId, name, order: count }));
}));

r.put('/categories/:id', asyncHandler(async (req, res) => {
  const body = catBody.partial().parse(req.body);
  const cat = await TimeCategory.findOne(own(req));
  if (!cat) throw httpError(404, 'Category not found');
  if (cat.isStudy) delete body.countsAsStudy;
  Object.assign(cat, body);
  res.json(await cat.save());
}));

r.delete('/categories/:id', asyncHandler(async (req, res) => {
  const cat = await TimeCategory.findOne(own(req));
  if (!cat) throw httpError(404, 'Category not found');
  if (cat.isStudy) throw httpError(400, 'The Study category cannot be removed');
  await cat.deleteOne();
  await TimeEntry.deleteMany({ user: req.userId, category: req.params.id });
  res.json({ ok: true });
}));

export default r;
