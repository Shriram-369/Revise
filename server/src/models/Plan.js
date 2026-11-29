import { Schema, model } from 'mongoose';

const user = { type: Schema.Types.ObjectId, ref: 'User', required: true };

const task = new Schema({
  user, date: { type: String, required: true }, // YYYY-MM-DD
  title: { type: String, required: true, trim: true },
  time: { type: String, default: '' },
  cost: { type: String, default: '' }, // "at the cost of..."
  done: { type: Boolean, default: false }
}, { timestamps: true });
task.index({ user: 1, date: 1 });

const goal = new Schema({
  user, level: { type: String, enum: ['month', 'week'], required: true },
  period: { type: String, required: true }, // YYYY-MM for months, the Monday's date for weeks
  title: { type: String, required: true, trim: true },
  done: { type: Boolean, default: false }
}, { timestamps: true });
goal.index({ user: 1, level: 1, period: 1 });

const review = new Schema({ user, week: { type: String, required: true }, sacrificed: { type: String, default: '' }, change: { type: String, default: '' } }, { timestamps: true });
review.index({ user: 1, week: 1 }, { unique: true });

export const Task = model('Task', task);
export const Goal = model('Goal', goal);
export const WeekReview = model('WeekReview', review);

const rest = new Schema({ user, date: { type: String, required: true } });
rest.index({ user: 1, date: 1 }, { unique: true });
export const RestDay = model('RestDay', rest);
