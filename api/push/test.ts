import { isPushEndpoint } from '../../src/domain/reminders.js';
import { pushConfig } from '../_lib/config.js';
import { claimTest, removeDevice } from '../_lib/firebase.js';
import { uidFromToken } from '../_lib/idToken.js';
import { sendPush } from '../_lib/webpush.js';

const reply = (status: number, code: string) => Response.json({ code }, { status, headers: { 'Cache-Control': 'no-store' } });

// "Enviar um teste" in Ajustes: sends to the caller's own device only, proven by the Firebase ID token.
export async function POST(request: Request) {
  const config = pushConfig();
  if (!config) return reply(503, 'not-configured');
  const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
  const uid = token && await uidFromToken(config.serviceAccount.projectId, token);
  if (!uid) return reply(401, 'unauthorized');
  const body = await request.json().catch(() => null) as { deviceId?: unknown } | null;
  const deviceId = body?.deviceId;
  if (typeof deviceId !== 'string' || !/^[\w-]{1,64}$/.test(deviceId)) return reply(400, 'bad-request');

  const row = await claimTest(config, uid, deviceId, Date.now());
  if (row === 'busy') return reply(429, 'too-soon');
  if (!row || !isPushEndpoint(row.device.endpoint)) return reply(404, 'no-device');
  const result = await sendPush(config, row.device, { title: 'Lembretes ativados', body: 'É assim que eles vão chegar neste aparelho.', url: '/ajustes#lembretes' }, 'teste');
  if (result === 'gone') { await removeDevice(config, row.id); return reply(410, 'gone'); }
  return result === 'sent' ? reply(200, 'sent') : reply(502, 'failed');
}
