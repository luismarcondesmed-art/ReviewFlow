import { sendNotification } from 'web-push';
import type { Notice, PushDevice } from '../../src/domain/reminders.js';
import type { PushConfig } from './config.js';
import type { SendResult } from './reminders.js';

/** Contact the push services ask for in the VAPID token. */
const SUBJECT = 'https://review-flow-iota.vercel.app';
const TTL_SECONDS = 4 * 3600;

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Sends one notification, trying once more when the push service is busy. */
export async function sendPush(config: Pick<PushConfig, 'publicKey' | 'privateKey'>, device: Pick<PushDevice, 'endpoint' | 'keys'>, notice: Notice, tag = 'lembrete'): Promise<SendResult> {
  for (let attempt = 0; ; attempt++) {
    try {
      await sendNotification({ endpoint: device.endpoint, keys: device.keys }, JSON.stringify({ ...notice, tag }), {
        vapidDetails: { subject: SUBJECT, publicKey: config.publicKey, privateKey: config.privateKey },
        TTL: TTL_SECONDS, urgency: 'normal', timeout: 10_000,
      });
      return 'sent';
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) return 'gone';
      if (attempt === 0 && (status === undefined || status === 429 || status >= 500)) { await wait(1000); continue; }
      console.error('[push] send failed', status ?? (error instanceof Error ? error.message : error));
      return 'failed';
    }
  }
}
