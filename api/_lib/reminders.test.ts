import { describe, expect, it, vi } from 'vitest';
import { type PushDevice, type ReminderDigest, zonedInstant } from '../../src/domain/reminders';
import { pushConfig } from './config';
import { type ReminderStore, runReminders, type SendPush, type StoredDevice } from './reminders';

const SP = 'America/Sao_Paulo';
const at = (time: string, day = '2026-12-21') => zonedInstant(day, time, SP);
const device = (patch: Partial<PushDevice> = {}): PushDevice => ({
  uid: 'u1', deviceId: 'd1', endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: 'p', auth: 'a' },
  time: '19:00', kinds: ['reviews', 'lessons', 'streak'], timezone: SP, nextAt: at('19:00'), updatedAt: 0, ...patch,
});
const busy: ReminderDigest = { uid: 'u1', from: '2026-12-20', due: [1, 4], cards: [0, 0], late: [0, 0], streak: 0, lastActive: '', updatedAt: 0 };

function memory(devices: PushDevice[], digest: ReminderDigest | undefined = busy) {
  const rows = new Map(devices.map(d => [`${d.uid}~${d.deviceId}`, { device: d, version: 1 }]));
  const store: ReminderStore = {
    async due(now, limit) {
      return [...rows].filter(([, r]) => r.device.nextAt <= now).slice(0, limit).map(([id, r]): StoredDevice => ({ id, device: { ...r.device }, version: r.version }));
    },
    async digest() { return digest; },
    async reschedule(row, nextAt) {
      const r = rows.get(row.id);
      if (!r || r.version !== row.version) return undefined;
      rows.set(row.id, { device: { ...r.device, nextAt }, version: r.version + 1 });
      return { version: r.version + 1 };
    },
    async remove(row) { if (rows.get(row.id)?.version === row.version) rows.delete(row.id); },
  };
  return { store, rows };
}
const sender = (result: Awaited<ReturnType<SendPush>> = 'sent') => vi.fn<SendPush>(async () => result);
const now = at('19:07');
const clock = () => now;

describe('runReminders', () => {
  it('sends the digest of the day and schedules the next one', async () => {
    const { store, rows } = memory([device()]);
    const send = sender();
    expect(await runReminders(store, send, now, now + 1, clock)).toMatchObject({ sent: 1 });
    expect(send.mock.calls[0][1].title).toBe('4 revisões para hoje');
    expect(rows.get('u1~d1')?.device.nextAt).toBe(at('19:00', '2026-12-22'));
    expect(await runReminders(store, send, now, now + 1, clock)).toMatchObject({ sent: 0 });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('sends once when two runs overlap', async () => {
    const { store } = memory([device()]);
    const send = sender();
    const [a, b] = await Promise.all([runReminders(store, send, now, now + 1, clock), runReminders(store, send, now, now + 1, clock)]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(a.skipped + b.skipped).toBe(1);
  });

  it('stays quiet with nothing to do, without a digest, or hours late', async () => {
    const send = sender();
    expect(await runReminders(memory([device()], { ...busy, due: [0, 0] }).store, send, now, now + 1, clock)).toMatchObject({ quiet: 1 });
    const none = memory([device()]);
    none.store.digest = async () => undefined;
    expect(await runReminders(none.store, send, now, now + 1, clock)).toMatchObject({ quiet: 1 });
    const night = at('23:30');
    expect(await runReminders(memory([device()]).store, send, night, night + 1, () => night)).toMatchObject({ late: 1 });
    expect(send).not.toHaveBeenCalled();
  });

  it('removes expired subscriptions and endpoints that are not a push service', async () => {
    const gone = memory([device()]);
    expect(await runReminders(gone.store, sender('gone'), now, now + 1, clock)).toMatchObject({ removed: 1 });
    expect(gone.rows.size).toBe(0);
    const send = sender();
    const evil = memory([device({ endpoint: 'https://internal.example/' })]);
    expect(await runReminders(evil.store, send, now, now + 1, clock)).toMatchObject({ removed: 1 });
    expect(send).not.toHaveBeenCalled();
  });

  it('keeps going past a device with bad data or a failing one', async () => {
    const { store, rows } = memory([device({ deviceId: 'bad', timezone: 'Nowhere/Land' }), device()]);
    expect(await runReminders(store, sender(), now, now + 1, clock)).toMatchObject({ sent: 1, quiet: 1 });
    expect(rows.get('u1~bad')?.device.nextAt).toBeGreaterThan(now);
  });

  it('handles more devices than one page', async () => {
    const { store } = memory(Array.from({ length: 230 }, (_, i) => device({ deviceId: `d${i}` })));
    expect(await runReminders(store, sender(), now, now + 1, clock)).toMatchObject({ sent: 230 });
  });
});

describe('pushConfig', () => {
  const account = JSON.stringify({ project_id: 'p', client_email: 'e', private_key: 'k' });
  it('is off until every variable is present and valid', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(pushConfig({})).toBeUndefined();
    expect(pushConfig({ VAPID_PUBLIC_KEY: 'a', VAPID_PRIVATE_KEY: 'b' })).toBeUndefined();
    expect(pushConfig({ VAPID_PUBLIC_KEY: 'a', VAPID_PRIVATE_KEY: 'b', FIREBASE_SERVICE_ACCOUNT: '{' })).toBeUndefined();
    expect(pushConfig({ VAPID_PUBLIC_KEY: 'a', VAPID_PRIVATE_KEY: 'b', FIREBASE_SERVICE_ACCOUNT: account })?.serviceAccount.projectId).toBe('p');
  });
});
