import { createECDH, randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import https from 'node:https';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateVAPIDKeys } from 'web-push';
import { sendPush } from './webpush';

// Goes through the real web-push library; only the HTTPS connection is faked.
const browser = createECDH('prime256v1');
const device = { endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: browser.generateKeys('base64url'), auth: randomBytes(16).toString('base64url') } };
const notice = { title: 'Título', body: 'Corpo', url: '/revisar' };

function answer(...statuses: number[]) {
  return vi.spyOn(https, 'request').mockImplementation(((_options: unknown, onResponse: (r: EventEmitter) => void) => {
    const request = Object.assign(new EventEmitter(), {
      write: () => true, destroy: () => undefined,
      end: () => queueMicrotask(() => {
        const response = Object.assign(new EventEmitter(), { statusCode: statuses.shift() ?? 201, headers: {} });
        onResponse(response);
        queueMicrotask(() => response.emit('end'));
      }),
    });
    return request;
  }) as unknown as typeof https.request);
}

describe('sendPush', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('encrypts and signs the message', async () => {
    const request = answer(201);
    expect(await sendPush(generateVAPIDKeys(), device, notice)).toBe('sent');
    const { headers } = request.mock.calls[0][0] as unknown as { headers: Record<string, string> };
    expect(headers.Authorization).toMatch(/^vapid t=/);
    expect(headers['Content-Encoding']).toBe('aes128gcm');
  });

  it('reports expired subscriptions and retries a busy service once', async () => {
    answer(410);
    expect(await sendPush(generateVAPIDKeys(), device, notice)).toBe('gone');
    vi.restoreAllMocks();
    const busy = answer(503, 201);
    expect(await sendPush(generateVAPIDKeys(), device, notice)).toBe('sent');
    expect(busy).toHaveBeenCalledTimes(2);
  });
});
