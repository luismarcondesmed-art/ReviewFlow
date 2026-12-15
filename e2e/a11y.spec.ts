import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// WCAG 2.1 A/AA check (axe-core) on every section of the 3.0, in light and dark.
const PAGES = ['hoje', 'cronograma', 'cronograma/agenda', 'revisar', 'revisar/banco', 'caderno', 'flashcards', 'simulados', 'progresso', 'ajustes'];

for (const scheme of ['light', 'dark'] as const) {
  test(`no accessibility violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('/nova/hoje');
    await expect(page.getByRole('heading', { name: 'Hoje', level: 1 })).toBeVisible();
    const found: string[] = [];
    for (const path of PAGES) {
      // Navigate inside the app: a reload would empty the in-memory store.
      await page.evaluate(p => { history.pushState(null, '', `/nova/${p}`); dispatchEvent(new PopStateEvent('popstate')); }, path);
      await expect(page.locator('main h1')).toBeVisible();
      await page.waitForTimeout(400);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      for (const v of violations) {
        for (const n of v.nodes) {
          const d = n.any[0]?.data as { fgColor?: string; bgColor?: string; contrastRatio?: number; expectedContrastRatio?: string } | undefined;
          found.push(v.id === 'color-contrast'
            ? `${v.id} ${n.target.join(' ')} ${d?.fgColor}/${d?.bgColor} ${d?.contrastRatio} < ${d?.expectedContrastRatio}`
            : `${v.id} ${n.target.join(' ')} ${n.html.slice(0, 140)}`);
        }
      }
    }
    expect(found, found.join('\n')).toEqual([]);
  });
}

test('no accessibility violations in flashcards study, account menu and log sheet', async ({ page }) => {
  const audit = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    return violations.flatMap(v => v.nodes.map(n => `${where}: ${v.id} ${n.target.join(' ')} ${n.html.slice(0, 100)}`));
  };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/nova/flashcards');
  await page.getByLabel('Nome do baralho').first().fill('Teste');
  await page.getByRole('button', { name: 'Criar' }).click();
  await page.getByRole('button', { name: 'Adicionar cartão' }).click();
  await page.getByPlaceholder('Pergunta').fill('Frente');
  await page.getByPlaceholder('Resposta').fill('Verso');
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  const found = await audit('deck');
  await page.getByRole('link', { name: 'Estudar 1' }).click();
  await page.getByRole('button', { name: 'Mostrar resposta' }).first().click();
  await expect(page.getByRole('group', { name: 'Como foi?' })).toBeVisible();
  found.push(...await audit('study'));
  await page.locator('.rf-account-menu > button:visible').first().click();
  found.push(...await audit('account menu'));
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Registrar estudo' }).filter({ visible: true }).first().click();
  await expect(page.getByRole('dialog').filter({ visible: true }).first()).toBeVisible();
  found.push(...await audit('log sheet'));
  expect(found, found.join('\n')).toEqual([]);
});

test('the first Tab offers a skip link to the page content', async ({ page }) => {
  await page.goto('/nova/hoje');
  await expect(page.getByRole('heading', { name: 'Hoje', level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Pular para o conteúdo' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#conteudo')).toBeFocused();
});
