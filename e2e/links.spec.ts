import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// The sections as one app: a lesson leads to its topic, the topic to its flashcards, the errors to the
// notebook, and every subject chip to the subject's page.

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('sv-SE');
};

/** Imports a plan with a late lesson, one for today and enough future ones to make pages scroll. */
async function withPlan(page: Page, extra: Record<string, unknown> = {}) {
  const lessons = [
    { title: 'Crase', subject: 'Português', date: day(-2), durationMinutes: 40, priority: 'essential' },
    ...Array.from({ length: 25 }, (_, i) => ({ title: `Aula ${i + 1}`, subject: 'Matemática', date: day(i + 1), durationMinutes: 30 })),
  ];
  await page.goto('/cronograma');
  await page.getByRole('button', { name: /Importar arquivo ou JSON/ }).click();
  await page.getByLabel('Ou cole o JSON').fill(JSON.stringify({ title: 'Concurso', ...extra, blocks: [{ title: 'Semana 1', lessons }] }));
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('26 aulas novas');
}

const tab = (page: Page, path: string) => page.getByRole('navigation', { name: 'Seções' }).locator(`a[href="/${path}"]`);
/** Navigates inside the app: a reload would empty the in-memory store. */
const go = (page: Page, path: string) => page.evaluate(p => { history.pushState(null, '', p); dispatchEvent(new PopStateEvent('popstate')); }, path);

test('a late lesson is what to do now, and leads to topic, flashcard, notebook and subject', async ({ page }) => {
  await withPlan(page);
  await tab(page, 'hoje').click();
  await expect(page.getByText('AGORA · AULA ATRASADA')).toBeVisible();
  await expect(page.getByText('Tudo em dia.')).toBeHidden();
  await page.getByRole('button', { name: 'Concluir aula' }).click();
  await expect(page.getByText(/enviada para revisão/)).toBeVisible();

  // Topic → flashcard, saved in a new deck of the topic.
  await tab(page, 'revisar').click();
  await page.getByRole('button', { name: /^Crase/ }).first().click();
  const topic = page.getByRole('dialog', { name: 'Tema' });
  await topic.getByRole('button', { name: 'Criar flashcard' }).click();
  const card = page.getByRole('dialog', { name: 'Criar flashcard' });
  await card.getByLabel('Frente').fill('Crase antes de verbo?');
  await card.getByLabel('Verso').fill('Nunca');
  await card.getByRole('button', { name: 'Salvar flashcard' }).click();
  await expect(page.getByText('Flashcard salvo em “Crase”')).toBeVisible();

  // Topic ↔ lesson: one panel gives way to the other.
  await page.getByRole('button', { name: /^Crase/ }).first().click();
  await topic.getByRole('button', { name: /^Aula/ }).click();
  const lesson = page.getByRole('dialog', { name: 'Aula', exact: true });
  await expect(lesson.getByText('Semana 1')).toBeVisible();
  await expect(topic).toBeHidden();
  await lesson.getByRole('button', { name: /Nas revisões/ }).click();
  await expect(topic.getByText('Estudo inicial')).toBeVisible();

  // Topic → deck → back to the topic → review with the reasons of the errors.
  await topic.getByRole('link', { name: /Flashcards/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Crase' })).toBeVisible();
  await expect(topic).toBeHidden();
  await page.getByRole('button', { name: 'Tema: Crase' }).click();
  await topic.getByRole('button', { name: 'Revisar agora' }).click();
  const review = page.getByRole('dialog', { name: 'Revisar tema' });
  await review.getByLabel('Acertos', { exact: true }).fill('5');
  await review.getByLabel('Questões', { exact: true }).fill('10');
  await review.getByLabel('Erros: Confundi').fill('5');
  await review.getByLabel('O que errei').fill('À moda de leva crase.');
  await review.getByRole('button', { name: 'Salvar revisão' }).click();
  await expect(page.getByText(/Revisão registrada/)).toBeVisible();

  // Subject page joins it all and opens the notebook already filtered.
  await page.getByRole('link', { name: 'Matéria: Português' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Português' })).toBeVisible();
  await expect(page.getByText('5/10 questões')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Flashcards' }).getByText('Crase')).toBeVisible();
  await page.getByRole('region', { name: 'Caderno de erros' }).getByRole('link', { name: 'Abrir' }).click();
  await expect(page).toHaveURL(/\/caderno\?materia=portugues$/);
  await expect(page.getByLabel('Matéria')).toHaveValue('portugues');
  await expect(page.getByText(/Confundi.*é o motivo mais comum/)).toBeVisible();

  // An error note becomes a flashcard in the same deck.
  await page.getByRole('button', { name: 'Criar flashcard de Crase' }).click();
  await expect(card.getByLabel('Verso')).toHaveValue('À moda de leva crase.');
  await expect(card.getByLabel('Baralho').locator('option:checked')).toHaveText('Crase');
});

test('questions logged with only a subject count in that subject', async ({ page }) => {
  await withPlan(page);
  await go(page, '/materia/matematica');
  await page.getByRole('main').getByRole('button', { name: 'Registrar estudo' }).click();
  const log = page.getByRole('dialog', { name: 'Registrar estudo' });
  await log.getByLabel('Acertos', { exact: true }).fill('8');
  await log.getByRole('textbox', { name: 'Questões' }).fill('10');
  await log.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('8/10 questões')).toBeVisible();
  await expect(page.getByText('80%')).toBeVisible();

  await page.getByRole('button', { name: 'Editar matéria' }).click();
  const edit = page.getByRole('dialog', { name: 'Editar matéria' });
  await edit.getByLabel('Nome').fill('Matemática básica');
  await edit.getByLabel('Cor 3').check();
  await edit.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Matemática básica' })).toBeVisible();
});

test('search reaches screens, subjects and lessons', async ({ page }) => {
  await withPlan(page);
  await page.getByRole('button', { name: 'Buscar' }).filter({ visible: true }).first().click();
  const search = page.getByRole('dialog', { name: 'Buscar' });
  await search.getByRole('button', { name: 'Caderno de erros' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Caderno de erros' })).toBeVisible();
  await expect(search).toBeHidden();

  await page.keyboard.press('Control+k');
  await search.getByRole('searchbox').fill('portugues');
  await search.getByRole('region', { name: 'Aulas' }).getByRole('button', { name: /Crase/ }).click();
  await expect(page.getByRole('dialog', { name: 'Aula', exact: true }).getByText('Crase')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.keyboard.press('Control+k');
  await search.getByRole('searchbox').fill('portugues');
  await search.getByRole('region', { name: 'Matérias' }).getByRole('button').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Português' })).toBeVisible();
});

test('a new screen opens at the top, and the agenda opens on the day asked for', async ({ page }) => {
  await withPlan(page);
  await page.locator('a.rf-schedule-cell').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Concurso' })).toBeVisible();
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(200);
  await page.getByRole('button', { name: /^Aula 25/ }).click();
  await page.getByRole('link', { name: /Ver o dia na agenda/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Agenda' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page).toHaveURL(new RegExp(`dia=${day(25)}$`));
  await expect(page.getByRole('button', { name: /^Aula 25/ })).toBeVisible();
  await page.getByLabel(/Nova tarefa/).fill('Levar documento');
  await page.getByLabel(/Nova tarefa/).press('Enter');
  await expect(page.getByRole('checkbox', { name: 'Levar documento' })).toBeVisible();
});

test('a plan with an exam date offers it as the goal', async ({ page }) => {
  await withPlan(page, { examDate: day(120) });
  await page.locator('a.rf-schedule-cell').click();
  await page.getByRole('button', { name: 'Usar como objetivo' }).click();
  await expect(page.getByRole('button', { name: 'Usar como objetivo' })).toBeHidden();
  await tab(page, 'hoje').click();
  await expect(page.getByRole('region', { name: 'Ritmo até a prova' }).getByText('120')).toBeVisible();
});

for (const scheme of ['light', 'dark'] as const) {
  test(`no accessibility violations with data (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await withPlan(page, { examDate: day(20) });
    await page.locator('a.rf-schedule-cell').click();
    await page.getByRole('button', { name: 'Usar como objetivo' }).click();
    await page.getByRole('checkbox', { name: 'Crase' }).click();
    const found: string[] = [];
    const audit = async (where: string) => {
      await page.waitForTimeout(400);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      found.push(...violations.flatMap(v => v.nodes.map(n => `${where}: ${v.id} ${n.target.join(' ')} ${n.html.slice(0, 120)} ${JSON.stringify(n.any[0]?.data ?? '').slice(0, 160)}`)));
    };
    for (const path of ['/hoje', '/revisar', '/revisar/banco?materia=portugues', '/materia/portugues', '/materia/matematica', '/progresso', `/cronograma/agenda?dia=${day(20)}`, '/cronograma/agenda']) {
      await go(page, path);
      await expect(page.locator('main h1')).toBeVisible();
      await audit(path);
    }
    await go(page, '/revisar');
    await page.getByRole('button', { name: /^Crase/ }).first().click();
    await audit('topic panel');
    await page.getByRole('button', { name: 'Criar flashcard' }).click();
    await audit('flashcard sheet');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+k');
    await audit('search');
    expect(found, found.join('\n')).toEqual([]);
  });
}
