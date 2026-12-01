import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import env from '../config.js';
import User from '../models/User.js';
import { COOKIE, requireAuth, signIn } from '../middleware/auth.js';
import { asyncHandler, httpError } from '../middleware/error.js';
import { mailReady, sendMail } from '../utils/mail.js';
import { deleteAccountData } from '../utils/account.js';

const r = Router();
const email = z.string().trim().toLowerCase().email().max(200);
const password = z.string().min(8).max(128);
const creds = z.object({ email, password });
const pub = u => ({
  id: u.id, email: u.email, name: u.name || '', emailVerified: Boolean(u.emailVerified), dailyGoal: u.dailyGoal, why: u.why,
  targetTitle: u.targetTitle, targetDate: u.targetDate, targetSet: u.targetSet, restWeekday: u.restWeekday
});
// Stricter limit for actions that send email or change credentials.
const strict = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
const newToken = () => crypto.randomBytes(32).toString('hex');
const digest = t => crypto.createHash('sha256').update(t).digest('hex'); // only the hash is stored
const link = (key, token) => `${env.APP_URL.replace(/\/$/, '')}/?${key}=${token}`;

async function sendVerification(user) {
  const token = newToken();
  user.verifyTokenHash = digest(token);
  user.verifyExpires = new Date(Date.now() + 24 * 3600 * 1000);
  await user.save();
  return sendMail({ to: user.email, subject: 'Verify your email for Revise', text: `Welcome to Revise.\n\nConfirm your email address by opening this link (valid for 24 hours):\n${link('verify', token)}\n\nIf you did not create this account, you can ignore this message.` });
}
const checkPassword = async (userId, plain) => {
  const user = await User.findById(userId);
  if (!user || !(await bcrypt.compare(plain, user.passwordHash))) throw httpError(401, 'Your current password is not correct');
  return user;
};

r.post('/register', asyncHandler(async (req, res) => {
  const { email: addr, password: pw } = creds.parse(req.body);
  const user = await User.create({ email: addr, passwordHash: await bcrypt.hash(pw, 12) });
  sendVerification(user).catch(e => console.error('Verification email failed:', e.message));
  signIn(res, user.id);
  res.status(201).json(pub(user));
}));

r.post('/login', asyncHandler(async (req, res) => {
  const { email: addr, password: pw } = creds.parse(req.body);
  const user = await User.findOne({ email: addr });
  if (!user || !(await bcrypt.compare(pw, user.passwordHash))) throw httpError(401, 'Wrong email or password');
  signIn(res, user.id);
  res.json(pub(user));
}));

r.post('/logout', (_req, res) => res.clearCookie(COOKIE).json({ ok: true }));

r.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw httpError(401, 'Please sign in');
  res.json(pub(user));
}));

r.patch('/me', requireAuth, asyncHandler(async (req, res) => {
  const day = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/);
  const body = z.object({
    name: z.string().trim().max(60), dailyGoal: z.number().int().min(1).max(100), why: z.string().trim().max(300), restWeekday: z.number().int().min(-1).max(6),
    targetTitle: z.string().trim().max(100), targetDate: day, targetSet: day
  }).partial().parse(req.body);
  res.json(pub(await User.findByIdAndUpdate(req.userId, body, { new: true })));
}));

// ---- email verification ----
r.post('/verify', asyncHandler(async (req, res) => {
  const { token } = z.object({ token: z.string().length(64) }).parse(req.body);
  const user = await User.findOne({ verifyTokenHash: digest(token), verifyExpires: { $gt: new Date() } });
  if (!user) throw httpError(400, 'This verification link is invalid or has expired. Sign in and request a new one.');
  user.emailVerified = true;
  user.verifyTokenHash = undefined;
  user.verifyExpires = undefined;
  await user.save();
  res.json({ ok: true });
}));

r.post('/resend-verification', requireAuth, strict, asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw httpError(401, 'Please sign in');
  if (user.emailVerified) throw httpError(400, 'Your email is already verified');
  await sendVerification(user);
  res.json({ ok: true, emailConfigured: mailReady });
}));

// ---- forgot and reset password ----
r.post('/forgot', strict, asyncHandler(async (req, res) => {
  const { email: addr } = z.object({ email }).parse(req.body);
  const user = await User.findOne({ email: addr });
  if (user) {
    const token = newToken();
    user.resetTokenHash = digest(token);
    user.resetExpires = new Date(Date.now() + 3600 * 1000);
    await user.save();
    await sendMail({ to: user.email, subject: 'Reset your Revise password', text: `Someone asked to reset the password for this account.\n\nChoose a new password with this link (valid for 1 hour):\n${link('reset', token)}\n\nIf this was not you, ignore this message and your password stays the same.` });
  }
  res.json({ ok: true, emailConfigured: mailReady }); // same answer whether or not the account exists
}));

r.post('/reset', strict, asyncHandler(async (req, res) => {
  const { token, password: pw } = z.object({ token: z.string().length(64), password }).parse(req.body);
  const user = await User.findOne({ resetTokenHash: digest(token), resetExpires: { $gt: new Date() } });
  if (!user) throw httpError(400, 'This reset link is invalid or has expired. Request a new one.');
  user.passwordHash = await bcrypt.hash(pw, 12);
  user.resetTokenHash = undefined;
  user.resetExpires = undefined;
  user.emailVerified = true; // they received the email, so the address is real
  await user.save();
  res.json({ ok: true });
}));

// ---- account settings ----
r.post('/change-password', requireAuth, strict, asyncHandler(async (req, res) => {
  const { current, password: pw } = z.object({ current: z.string().max(128), password }).parse(req.body);
  const user = await checkPassword(req.userId, current);
  user.passwordHash = await bcrypt.hash(pw, 12);
  await user.save();
  res.json({ ok: true });
}));

r.post('/change-email', requireAuth, strict, asyncHandler(async (req, res) => {
  const { email: addr, password: pw } = z.object({ email, password: z.string().max(128) }).parse(req.body);
  const user = await checkPassword(req.userId, pw);
  if (addr === user.email) throw httpError(400, 'That is already your email address');
  if (await User.exists({ email: addr })) throw httpError(409, 'An account with this email already exists');
  user.email = addr;
  user.emailVerified = false;
  await user.save();
  sendVerification(user).catch(e => console.error('Verification email failed:', e.message));
  res.json(pub(user));
}));

r.delete('/me', requireAuth, strict, asyncHandler(async (req, res) => {
  const { password: pw } = z.object({ password: z.string().max(128) }).parse(req.body);
  await checkPassword(req.userId, pw);
  await deleteAccountData(req.userId);
  res.clearCookie(COOKIE).json({ ok: true });
}));

export default r;
