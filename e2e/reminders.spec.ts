import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// Reminders with the server and the browser's push service faked: neither exists in these tests.
// Real delivery is described in docs/REVIEWFLOW-3.0.md (etapa 10).

/** 65 bytes, like a VAPID public key. */
const PUBLIC_KEY = Buffer.alloc(65, 4).toString('base64url');

async function configureServer(page: Page, ready = true) {
  const tests: { deviceId?: string }[] = [];
  await page.route('**/api/push/status', route => route.fulfill({ json: ready ? { ready, publicKey: PUBLIC_KEY } : { ready } }));
  await page.route('**/api/push/test', route => {
    tests.push(route.request().postDataJSON());
    return route.fulfill({ json: { code: 'sent' } });
  });
  return tests;
}

/** A browser whose push works, answering the permission question with `answer`. */
async function fakePush(page: Page, answer: NotificationPermission, endpoint = 'https://fcm.googleapis.com/fcm/send/e2e') {
  await page.addInitScript(([reply, address]) => {
    const calls = { asked: 0, subscribed: false };
    Object.assign(window, { pushCalls: calls });
    let permission: NotificationPermission = 'default';
    Object.defineProperty(Notification, 'permission', { get: () => permission });
    Notification.requestPermission = async () => { calls.asked += 1; permission = reply; return reply; };
    let key: ArrayBuffer | undefined;
    const subscription = {
      get options() { return { applicationServerKey: key }; },
      unsubscribe: async () => { calls.subscribed = false; return true; },
      toJSON: () => ({ endpoint: address, keys: { p256dh: 'p', auth: 'a' } }),
    };
    const registration = {
      pushManager: {
        getSubscription: async () => (calls.subscribed ? subscription : null),
        subscribe: async (options: { applicationServerKey: Uint8Array<ArrayBuffer> }) => { key = options.applicationServerKey.slice().buffer; calls.subscribed = true; return subscription; },
      },
    };
    Object.defineProperty(navigator.serviceWorker, 'ready', { get: () => Promise.resolve(registration) });
    navigator.serviceWorker.getRegistration = async () => registration as unknown as ServiceWorkerRegistration;
  }, [answer, endpoint] as const);
}
const calls = (page: Page) => page.evaluate(() => (window as unknown as { pushCalls: { asked: number; subscribed: boolean } }).pushCalls);

const section = (page: Page) => page.getByRole('region', { name: 'Lembretes' });
const main = (page: Page) => section(page).getByRole('switch', { name: 'Avisar neste aparelho' });

test('reminders stay hidden until the server is configured', async ({ page }) => {
  await configureServer(page, false);
  const answered = page.waitForResponse('**/api/push/status');
  await page.goto('/ajustes');
  await answered;
  await expect(page.getByRole('heading', { name: 'Aparência' })).toBeVisible();
  await expect(page.getByText('Lembretes')).toHaveCount(0);
});

test('turns reminders on, chooses time and kinds, sends a test and turns them off', async ({ page }) => {
  const tests = await configureServer(page);
  await fakePush(page, 'granted');
  await page.goto('/ajustes');
  await expect(main(page)).not.toBeChecked();
  // Nothing is asked before the tap.
  expect((await calls(page)).asked).toBe(0);
  await main(page).click();
  await expect(main(page)).toBeChecked();
  expect(await calls(page)).toEqual({ asked: 1, subscribed: true });

  await section(page).getByLabel('Horário').selectOption('08:00');
  await expect(section(page).getByLabel('Horário')).toHaveValue('08:00');
  const lessons = section(page).getByRole('switch', { name: 'Aulas atrasadas' });
  await lessons.click();
  await expect(lessons).not.toBeChecked();
  await section(page).getByRole('switch', { name: 'Sequência em risco' }).click();
  // The last kind cannot be turned off.
  await expect(section(page).getByRole('switch', { name: 'Revisões do dia' })).toBeDisabled();

  await section(page).getByRole('button', { name: 'Enviar um teste' }).click();
  await expect(page.getByText('Teste enviado.')).toBeVisible();
  expect(tests).toHaveLength(1);
  expect(tests[0].deviceId).toBeTruthy();

  const { violations } = await new AxeBuilder({ page }).include('#lembretes').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.map(v => `${v.id} ${v.nodes[0].html}`)).toEqual([]);

  await main(page).click();
  await expect(main(page)).not.toBeChecked();
  await expect(section(page).getByLabel('Horário')).toHaveCount(0);
  await expect.poll(async () => (await calls(page)).subscribed).toBe(false);
});

test('says so when the browser uses a push service the server does not send to', async ({ page }) => {
  await configureServer(page);
  await fakePush(page, 'granted', 'https://push.example.com/x');
  await page.goto('/ajustes');
  await main(page).click();
  await expect(section(page).getByRole('alert')).toContainText('ainda não atende');
  await expect(main(page)).not.toBeChecked();
  expect((await calls(page)).subscribed).toBe(false);
});

test('explains what to do when notifications are blocked', async ({ page }) => {
  await configureServer(page);
  await fakePush(page, 'denied');
  await page.goto('/ajustes');
  await main(page).click();
  await expect(section(page).getByRole('alert')).toContainText('bloqueadas');
  await expect(main(page)).not.toBeChecked();
});

test('on an iPhone outside the Home Screen, explains how to install', async ({ page }) => {
  await configureServer(page);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'PushManager');
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' });
  });
  await page.goto('/ajustes');
  await expect(section(page)).toContainText('Adicionar à Tela de Início');
  await expect(main(page)).toHaveCount(0);
});
