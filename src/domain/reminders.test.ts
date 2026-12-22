import { describe, expect, it } from 'vitest';
import { composeNotice, isPushEndpoint, localIn, nextReminderAt, type ReminderDigest, slotAt, slotsOf, zonedInstant } from './reminders';

const SP = 'America/Sao_Paulo';
const digest = (patch: Partial<ReminderDigest> = {}): ReminderDigest => ({
  uid: 'u', from: '2026-12-21', due: [3, 5, 5], cards: [0, 10, 12], late: [0, 1, 2], streak: 8, lastActive: '2026-12-21', updatedAt: 0, ...patch,
});

describe('reminder times', () => {
  it('uses one slot in the evening and a second one for the streak when the reminder is earlier', () => {
    expect(slotsOf({ time: '19:00', kinds: ['reviews', 'streak'] })).toEqual([{ time: '19:00', kinds: ['reviews', 'streak'] }]);
    expect(slotsOf({ time: '08:00', kinds: ['reviews', 'streak'] })).toEqual([{ time: '08:00', kinds: ['reviews'] }, { time: '20:30', kinds: ['streak'] }]);
    expect(slotsOf({ time: '08:00', kinds: ['streak'] })).toEqual([{ time: '20:30', kinds: ['streak'] }]);
    expect(slotsOf({ time: '08:00', kinds: [] })).toEqual([]);
  });

  it('converts local times, also where the date differs from UTC', () => {
    expect(new Date(zonedInstant('2026-12-21', '22:30', SP)).toISOString()).toBe('2026-12-22T01:30:00.000Z');
    expect(localIn(Date.parse('2026-12-22T01:30:00Z'), SP)).toEqual({ date: '2026-12-21', time: '22:30' });
    expect(localIn(zonedInstant('2026-12-21', '00:00', SP), SP)).toEqual({ date: '2026-12-21', time: '00:00' });
  });

  it('keeps the local hour across a daylight saving change', () => {
    const prefs = { time: '19:00', kinds: ['reviews' as const] };
    const saturday = zonedInstant('2026-03-07', '19:00', 'America/New_York');
    const sunday = nextReminderAt(prefs, 'America/New_York', saturday) ?? 0;
    expect(localIn(sunday, 'America/New_York')).toEqual({ date: '2026-03-08', time: '19:00' });
    expect((sunday - saturday) / 3_600_000).toBe(23);
  });

  it('finds the next moment and the slot being delivered', () => {
    const prefs = { time: '08:00', kinds: ['reviews' as const, 'streak' as const] };
    const morning = zonedInstant('2026-12-21', '08:00', SP);
    expect(nextReminderAt(prefs, SP, morning - 1)).toBe(morning);
    const evening = nextReminderAt(prefs, SP, morning) ?? 0;
    expect(localIn(evening, SP).time).toBe('20:30');
    expect(slotAt(prefs, SP, morning)?.kinds).toEqual(['reviews']);
    expect(slotAt(prefs, SP, evening)?.kinds).toEqual(['streak']);
    expect(nextReminderAt({ time: '08:00', kinds: [] }, SP, morning)).toBeUndefined();
  });
});

describe('composeNotice', () => {
  const all = ['reviews', 'lessons', 'streak'] as const;
  it('puts the main item in the title and the rest in the body', () => {
    expect(composeNotice(digest(), all, '2026-12-22')).toEqual({
      title: '5 revisões para hoje', body: '10 flashcards para hoje · 1 aula atrasada · Sequência de 8 dias em risco', url: '/revisar',
    });
  });
  it('says nothing when there is nothing to do', () => {
    expect(composeNotice(digest({ due: [0], cards: [0], late: [0] }), all, '2026-12-21')).toBeUndefined();
  });
  it('respects the chosen kinds and links to the matching page', () => {
    expect(composeNotice(digest(), ['lessons'], '2026-12-22')?.url).toBe('/cronograma');
    expect(composeNotice(digest(), ['streak'], '2026-12-22')?.url).toBe('/hoje');
    // Already studied today, or the streak is over: not at risk.
    expect(composeNotice(digest(), ['streak'], '2026-12-21')).toBeUndefined();
    expect(composeNotice(digest(), ['streak'], '2026-12-23')).toBeUndefined();
  });
  it('stops once the digest no longer covers the day', () => {
    expect(composeNotice(digest(), all, '2026-12-24')).toBeUndefined();
  });
});

describe('isPushEndpoint', () => {
  it('accepts the browser push services only', () => {
    for (const ok of ['https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://wns2-sn1p.notify.windows.com/w/?token=x', 'https://push.helium.computer/wpush/v2/x']) expect(isPushEndpoint(ok)).toBe(true);
    for (const bad of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.com/x', 'https://evilpush.apple.com.br/x', 'https://notpush.apple.com/x', 'https://x.push.helium.computer/x', 'https://169.254.169.254/', 'https://fcm.googleapis.com:8443/x', '', 3]) expect(isPushEndpoint(bad)).toBe(false);
  });
});
