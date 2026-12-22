import { pushConfig } from '../_lib/config.js';
import { firestoreStore } from '../_lib/firebase.js';
import { runReminders } from '../_lib/reminders.js';
import { sendPush } from '../_lib/webpush.js';

// Runs every 30 minutes (`schedules` in vercel.json). The `schedule/v1beta` trigger makes this function
// private: it has no public URL and only Vercel's scheduler can call it.
export async function POST() {
  const config = pushConfig();
  if (!config) return Response.json({ ready: false });
  const summary = await runReminders(firestoreStore(config), (device, notice) => sendPush(config, device, notice), Date.now());
  console.log('[push] run', JSON.stringify(summary));
  return Response.json(summary);
}
