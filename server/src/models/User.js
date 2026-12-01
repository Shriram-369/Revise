import { Schema, model } from 'mongoose';

export default model('User', new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  dailyGoal: { type: Number, default: 5, min: 1, max: 100 },
  why: { type: String, default: '' },
  name: { type: String, default: '', trim: true },
  emailVerified: { type: Boolean, default: false },
  verifyTokenHash: String,
  verifyExpires: Date,
  resetTokenHash: String,
  resetExpires: Date,
  timeSeeded: { type: Boolean, default: false },
  restWeekday: { type: Number, default: -1, min: -1, max: 6 }, // -1 = none, 0 = Sunday
  targetTitle: { type: String, default: '' },
  targetDate: { type: String, default: '' },
  targetSet: { type: String, default: '' }
}, { timestamps: true }));
