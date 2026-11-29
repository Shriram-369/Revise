import { Schema, model } from 'mongoose';

const user = { type: Schema.Types.ObjectId, ref: 'User', required: true };

const habit = new Schema({
  user, name: { type: String, required: true, trim: true },
  mode: { type: String, enum: ['check', 'minutes'], default: 'check' },
  target: { type: Number, default: 3, min: 1, max: 7 } // days per week
}, { timestamps: true });
habit.index({ user: 1 });

const log = new Schema({ user, habit: { type: Schema.Types.ObjectId, ref: 'Habit', required: true }, date: { type: String, required: true }, minutes: { type: Number, default: 0 } });
log.index({ user: 1, habit: 1, date: 1 }, { unique: true });
log.index({ user: 1, date: 1 });

const reflection = new Schema({ user, date: { type: String, required: true }, text: { type: String, default: '' } });
reflection.index({ user: 1, date: 1 }, { unique: true });

export const Habit = model('Habit', habit);
export const HabitLog = model('HabitLog', log);
export const Reflection = model('Reflection', reflection);
