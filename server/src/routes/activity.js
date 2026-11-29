import { Router } from 'express';
import { z } from 'zod';
import User from '../models/User.js';
import Topic from '../models/Topic.js';
import StudySession from '../models/StudySession.js';
import { RestDay, Task } from '../models/Plan.js';
import { TimeCategory, TimeEntry } from '../models/Time.js';
import { asyncHandler } from '../middleware/error.js';
import { addDays } from '../utils/scheduler.js';

const r = Router();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const weekday = d => new Date(`${d}T00:00:00Z`).getUTCDay();

// A day is "active" if you revised a topic, logged study time, or finished a planned task.
// Rest days (specific dates or a weekly weekday) neither break a streak nor count as missed.
r.get('/', asyncHandler(async (req, res) => {
  const { today } = z.object({ today: date }).parse(req.query);
  const [user, topics, sessionDays, taskDays, rests] = await Promise.all([
    User.findById(req.userId).select('createdAt restWeekday').lean(),
    Topic.find({ user: req.userId }).select('history.date').lean(),
    StudySession.distinct('date', { user: req.userId }),
    Task.distinct('date', { user: req.userId, done: true }),
    RestDay.find({ user: req.userId }).select('date').lean()
  ]);
  const studyCats = await TimeCategory.find({ user: req.userId, countsAsStudy: true, isStudy: { $ne: true } }).select('_id').lean();
  const extraDays = studyCats.length ? await TimeEntry.distinct('date', { user: req.userId, category: { $in: studyCats.map(c => c._id) } }) : [];
  const all = new Set([...sessionDays, ...taskDays, ...extraDays]);
  for (const t of topics) for (const h of t.history) all.add(h.date);
  const act = new Set([...all].filter(d => d <= today));
  const restDates = new Set(rests.map(x => x.date));
  const isRest = d => restDates.has(d) || (user.restWeekday >= 0 && weekday(d) === user.restWeekday);
  const first = [user.createdAt.toISOString().slice(0, 10), ...act].reduce((a, b) => (a < b ? a : b));

  let cur = 0, best = 0;
  const missed = Array(7).fill(0), total = Array(7).fill(0), win = addDays(today, -90);
  for (let d = first; d <= today; d = addDays(d, 1)) {
    const on = act.has(d), rest = !on && isRest(d);
    if (on) { cur++; best = Math.max(best, cur); }
    else if (!rest && d !== today) cur = 0; // today is not over yet, so it never breaks a streak
    if (d >= win && d !== today && !rest) { total[weekday(d)]++; if (!on) missed[weekday(d)]++; }
  }

  let gap = 0;
  if (act.size && !act.has(today)) {
    for (let d = addDays(today, -1); d >= first; d = addDays(d, -1)) {
      if (act.has(d)) break;
      if (!isRest(d)) gap++;
    }
  }

  const monthStart = today.slice(0, 8) + '01';
  let monthDays = 0;
  for (let d = monthStart > first ? monthStart : first; d <= today; d = addDays(d, 1)) if (act.has(d) || !isRest(d)) monthDays++;

  const from = addDays(today, -130);
  res.json({
    since: first, restWeekday: user.restWeekday, current: cur, best, gap,
    monthActive: [...act].filter(d => d >= monthStart).length, monthDays,
    weekday: { missed, total },
    active: [...act].filter(d => d >= from), rest: [...restDates].filter(d => d >= from)
  });
}));

r.post('/rest', asyncHandler(async (req, res) => {
  const { date: d } = z.object({ date }).parse(req.body);
  await RestDay.updateOne({ user: req.userId, date: d }, { user: req.userId, date: d }, { upsert: true });
  res.status(201).json({ ok: true });
}));

r.delete('/rest/:date', asyncHandler(async (req, res) => {
  await RestDay.deleteOne({ user: req.userId, date: date.parse(req.params.date) });
  res.json({ ok: true });
}));

export default r;
