import { Schema, model } from 'mongoose';

const user = { type: Schema.Types.ObjectId, ref: 'User', required: true };

const category = new Schema({
  user, name: { type: String, required: true, trim: true },
  countsAsStudy: { type: Boolean, default: false },
  isStudy: { type: Boolean, default: false }, // the built-in Study row, fed by timer and study sessions
  order: { type: Number, default: 0 }
}, { timestamps: true });
category.index({ user: 1, order: 1 });

const entry = new Schema({
  user, category: { type: Schema.Types.ObjectId, ref: 'TimeCategory', required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  minutes: { type: Number, required: true, min: 1, max: 1440 }, // always the total for the day
  ranges: [{ start: String, end: String, minutes: Number }] // optional start/end times, e.g. 21:00 to 05:30
});
entry.index({ user: 1, category: 1, date: 1 }, { unique: true });
entry.index({ user: 1, date: 1 });

export const TimeCategory = model('TimeCategory', category);
export const TimeEntry = model('TimeEntry', entry);
