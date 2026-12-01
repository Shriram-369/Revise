import User from '../models/User.js';
import Topic from '../models/Topic.js';
import StudySession from '../models/StudySession.js';
import { Task, Goal, WeekReview, RestDay } from '../models/Plan.js';
import { TimeCategory, TimeEntry } from '../models/Time.js';
import { deleteImage } from './cloudinary.js';

// Removes the account and everything that belongs to it, including uploaded images.
export async function deleteAccountData(userId) {
  const topics = await Topic.find({ user: userId }).select('images.publicId').lean();
  await Promise.all(topics.flatMap(t => (t.images || []).map(i => deleteImage(i.publicId))));
  await Promise.all([Topic, StudySession, Task, Goal, WeekReview, RestDay, TimeCategory, TimeEntry].map(M => M.deleteMany({ user: userId })));
  await User.deleteOne({ _id: userId });
}
