import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('opens on Hoje and moves between the four tabs', async ({ page }) => {
  await page.goto('/nova/');
  await expect(page).toHaveURL(/\/nova\/hoje$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Hoje' })).toBeVisible();
  await expect(page.getByText('Modo local').filter({ visible: true })).toBeVisible();

  const tabs = page.getByRole('navigation', { name: 'Seções' });
  for (const name of ['Cronograma', 'Revisar', 'Progresso', 'Hoje']) {
    await tabs.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  }
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Progresso' })).toBeVisible();
});

test('unknown routes fall back to Hoje', async ({ page }) => {
  await page.goto('/nova/nao-existe');
  await expect(page).toHaveURL(/\/nova\/hoje$/);
});

test('settings show the default profile', async ({ page }) => {
  await page.goto('/nova/ajustes');
  await expect(page.getByText('Local, só nesta aba')).toBeVisible();
  await expect(page.getByText('90%', { exact: true })).toBeVisible();
});

test('imports a schedule from pasted JSON and reports errors in plain language', async ({ page }) => {
  await page.goto('/nova/cronograma');
  await expect(page.getByText('Nenhum cronograma ainda')).toBeVisible();
  await page.getByRole('button', { name: /Importar arquivo ou JSON/ }).click();

  const input = page.getByLabel('Ou cole o JSON');
  await input.fill('{ "title": ');
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('não é um JSON válido');

  const example = await readFile('docs/cronograma-exemplo.json', 'utf8');
  await input.fill(example);
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('4 aula(s) nova(s)');
  await expect(page.getByRole('list', { name: 'Cronogramas' })).toContainText('Direito Constitucional — TRF 2027');
  await expect(page.getByRole('list', { name: 'Cronogramas' })).toContainText('4 aulas');

  // Same file again: nothing duplicated.
  await page.getByRole('button', { name: /Importar arquivo ou JSON/ }).click();
  await input.fill(example);
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('0 aula(s) nova(s)');
  await expect(page.getByRole('list', { name: 'Cronogramas' })).toContainText('4 aulas');
});

test('marks today\'s lesson as done', async ({ page }) => {
  const today = new Date();
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const schedule = {
    title: 'Teste', blocks: [{ title: 'Semana 1', lessons: [{ title: 'Limites', subject: 'Cálculo', date, durationMinutes: 50 }] }],
  };
  await page.goto('/nova/cronograma');
  await page.getByRole('button', { name: /Importar arquivo ou JSON/ }).click();
  await page.getByLabel('Ou cole o JSON').fill(JSON.stringify(schedule));
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('1 aula(s) nova(s)');

  await page.getByRole('navigation', { name: 'Seções' }).getByRole('link', { name: 'Hoje' }).click();
  const lesson = page.getByRole('checkbox', { name: 'Limites' });
  await expect(lesson).not.toBeChecked();
  await lesson.check();
  await expect(lesson).toBeChecked();
  await expect(page.getByText('Tudo feito por hoje.')).toBeVisible();

  // Completing shows an undo toast.
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(lesson).not.toBeChecked();
  await expect(page.getByText('Próximo', { exact: true })).toBeVisible();
});

test('appearance choices apply at once and survive a reload', async ({ page }) => {
  await page.goto('/nova/visual');
  await page.getByRole('button', { name: /Newsreader/ }).click();
  await page.getByRole('button', { name: /Vinho/ }).click();
  await page.getByRole('radio', { name: 'Escuro' }).check();
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-font', 'newsreader');
  await expect(html).toHaveAttribute('data-accent', 'vinho');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(html).toHaveAttribute('data-font', 'newsreader');
  await expect(page.getByRole('button', { name: /Newsreader/ })).toHaveAttribute('aria-pressed', 'true');
});

test('help buttons explain a concept without leaving the page', async ({ page }) => {
  await page.goto('/nova/ajustes');
  await page.getByRole('button', { name: 'O que é retenção desejada?' }).click();
  await expect(page.getByRole('dialog', { name: 'retenção desejada' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'retenção desejada' })).toBeHidden();
});

test('adds a ready-made schedule and shows its lessons on Hoje', async ({ page }) => {
  await page.goto('/nova/cronograma');
  await page.getByRole('button', { name: /Usar um pronto/ }).click();
  await page.getByRole('button', { name: /Concurso FAFIPA/ }).click();
  await page.getByRole('button', { name: 'Adicionar cronograma' }).click();
  await expect(page).toHaveURL(/\/nova\/cronograma\/preset-fafipa$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Concurso FAFIPA — Médico' })).toBeVisible();

  await page.getByRole('navigation', { name: 'Seções' }).getByRole('link', { name: 'Hoje' }).click();
  await expect(page.getByRole('heading', { name: 'Aulas do dia' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Interpretação de Texto/ }).first()).toBeVisible();
});

test('records a mock exam and shows it in the history', async ({ page }) => {
  await page.goto('/nova/simulados');
  await page.getByRole('button', { name: 'Registrar simulado' }).click();
  await page.getByLabel('Nome', { exact: true }).fill('ENARE 1');
  await page.getByLabel('Acertos', { exact: true }).fill('70');
  await page.getByLabel('Questões', { exact: true }).fill('100');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Simulado registrado: 70%')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Histórico' }).getByText('ENARE 1')).toBeVisible();
});

test('completing a lesson adds a topic and a question review updates the stats', async ({ page }) => {
  await page.goto('/nova/cronograma/prontos');
  await page.getByRole('button', { name: /Concurso FAFIPA/ }).click();
  await page.getByRole('button', { name: 'Adicionar cronograma' }).click();
  await expect(page).toHaveURL(/preset-fafipa$/);
  await page.getByRole('checkbox', { name: /Interpretação de Texto/ }).first().click();
  await expect(page.getByText(/enviada para revisão/)).toBeVisible();

  await page.getByRole('navigation', { name: 'Seções' }).getByRole('link', { name: 'Revisar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Revisar' })).toBeVisible();
  await page.getByRole('button', { name: /^Revisar Interpretação de Texto/ }).first().click();
  const sheet = page.getByRole('dialog', { name: 'Revisar tema' });
  await sheet.getByLabel('Acertos', { exact: true }).fill('4');
  await sheet.getByLabel('Questões', { exact: true }).fill('10');
  await sheet.getByLabel('O que errei').fill('Confundi ideia central com tema.');
  await sheet.getByRole('button', { name: 'Salvar revisão' }).click();
  await expect(page.getByText(/Revisão registrada/)).toBeVisible();
  await expect(page.getByText('4/10 questões')).toBeVisible();
  await expect(page.getByText(/acerto de 40%/).first()).toBeVisible();

  await page.getByRole('link', { name: /Banco de estudo/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Banco de estudo' })).toBeVisible();
  await expect(page.getByText(/6 erros/).first()).toBeVisible();
});
