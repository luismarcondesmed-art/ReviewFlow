import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';

/** The section link in whichever navigation is on screen (sidebar on desktop, tab bar on phones). */
const section = (page: Page, path: string) =>
  page.getByRole('navigation', { name: 'Seções' }).locator(`a[href="/${path}"]`);

test('opens on Hoje and moves between the four tabs', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/hoje$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Hoje' })).toBeVisible();
  await expect(page.getByText('Modo local').filter({ visible: true })).toBeVisible();

  for (const [path, name] of [['cronograma', 'Plano de estudo'], ['revisar', 'Revisões'], ['progresso', 'Progresso'], ['hoje', 'Hoje']]) {
    await section(page, path).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  }
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Progresso' })).toBeVisible();
});

test('unknown routes fall back to Hoje', async ({ page }) => {
  await page.goto('/nao-existe');
  await expect(page).toHaveURL(/\/hoje$/);
});

test('old /nova links open the same page at the root', async ({ page }) => {
  await page.goto('/nova/revisar');
  await expect(page).toHaveURL(/localhost:\d+\/revisar$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Revisões' })).toBeVisible();
});

test('the classic 2.0 app stays available at /classico', async ({ page }) => {
  const response = await page.goto('/classico/');
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveTitle(/clássico/);
});

const openAccountMenu = (page: import('@playwright/test').Page) => page.locator('.rf-account-menu > button:visible').first().click();

test('settings show the default profile', async ({ page }) => {
  await page.goto('/ajustes');
  await openAccountMenu(page);
  await expect(page.getByRole('dialog', { name: 'Conta e dados' }).getByText('Local, só nesta aba')).toBeVisible();
  await expect(page.getByText('90%', { exact: true })).toBeVisible();
});

test('imports a schedule from pasted JSON and reports errors in plain language', async ({ page }) => {
  await page.goto('/cronograma');
  await expect(page.getByText('Nenhum cronograma ainda')).toBeVisible();
  await page.getByRole('button', { name: /Importar arquivo ou JSON/ }).click();

  const input = page.getByLabel('Ou cole o JSON');
  await input.fill('{ "title": ');
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('não é um JSON válido');

  const example = await readFile('docs/cronograma-exemplo.json', 'utf8');
  await input.fill(example);
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('4 aulas novas');
  await expect(page.getByRole('list', { name: 'Cronogramas' })).toContainText('Direito Constitucional — TRF 2027');
  await expect(page.getByRole('list', { name: 'Cronogramas' })).toContainText('4 aulas');

  // Same file again: nothing duplicated.
  await page.getByRole('button', { name: /Importar arquivo ou JSON/ }).click();
  await input.fill(example);
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('0 aulas novas');
  await expect(page.getByRole('list', { name: 'Cronogramas' })).toContainText('4 aulas');
});

test('marks today\'s lesson as done', async ({ page }) => {
  const today = new Date();
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const schedule = {
    title: 'Teste', blocks: [{ title: 'Semana 1', lessons: [{ title: 'Limites', subject: 'Cálculo', date, durationMinutes: 50 }] }],
  };
  await page.goto('/cronograma');
  await page.getByRole('button', { name: /Importar arquivo ou JSON/ }).click();
  await page.getByLabel('Ou cole o JSON').fill(JSON.stringify(schedule));
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('1 aula nova');

  await section(page, 'hoje').click();
  const lesson = page.getByRole('checkbox', { name: 'Limites' });
  await expect(lesson).not.toBeChecked();
  await lesson.check();
  await expect(lesson).toBeChecked();
  await expect(page.getByText('Tudo em dia.')).toBeVisible();

  // Completing shows an undo toast.
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(lesson).not.toBeChecked();
  await expect(page.getByText('AGORA · AULA DO DIA')).toBeVisible();
});

test('appearance choices apply at once and survive a reload', async ({ page }) => {
  await page.goto('/visual');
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
  await page.goto('/ajustes');
  await page.getByRole('button', { name: 'O que é retenção desejada?' }).click();
  await expect(page.getByRole('dialog', { name: 'retenção desejada' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'retenção desejada' })).toBeHidden();
});

test('adds a ready-made schedule and shows its lessons on Hoje', async ({ page }) => {
  await page.goto('/cronograma');
  await page.getByRole('button', { name: /Usar um pronto/ }).click();
  await page.getByRole('button', { name: /Concurso FAFIPA/ }).click();
  await page.getByRole('button', { name: 'Adicionar cronograma' }).click();
  await expect(page).toHaveURL(/\/cronograma\/preset-fafipa$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Concurso FAFIPA — Médico' })).toBeVisible();

  await section(page, 'hoje').click();
  await expect(page.getByRole('heading', { name: 'Aulas do dia' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Interpretação de Texto/ }).first()).toBeVisible();
});

test('records a mock exam and shows it in the history', async ({ page }) => {
  await page.goto('/simulados');
  await page.getByRole('button', { name: 'Registrar simulado' }).click();
  await page.getByLabel('Nome', { exact: true }).fill('ENARE 1');
  await page.getByLabel('Acertos', { exact: true }).fill('70');
  await page.getByLabel('Questões', { exact: true }).fill('100');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Simulado registrado: 70%')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Histórico' }).getByText('ENARE 1')).toBeVisible();
});

test('completing a lesson adds a topic and a question review updates the stats', async ({ page }) => {
  await page.goto('/cronograma/prontos');
  await page.getByRole('button', { name: /Concurso FAFIPA/ }).click();
  await page.getByRole('button', { name: 'Adicionar cronograma' }).click();
  await expect(page).toHaveURL(/preset-fafipa$/);
  await page.getByRole('checkbox', { name: /Interpretação de Texto/ }).first().click();
  await expect(page.getByText(/enviada para revisão/)).toBeVisible();

  await section(page, 'revisar').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Revisões' })).toBeVisible();
  await page.getByRole('button', { name: /^Revisar Interpretação de Texto/ }).first().click();
  const sheet = page.getByRole('dialog', { name: 'Revisar tema' });
  await sheet.getByLabel('Acertos', { exact: true }).fill('4');
  await sheet.getByLabel('Questões', { exact: true }).fill('10');
  await sheet.getByLabel('O que errei').fill('Confundi ideia central com tema.');
  await sheet.getByRole('button', { name: 'Salvar revisão' }).click();
  await expect(page.getByText(/Revisão registrada/)).toBeVisible();
  await expect(page.getByText('4/10 questões')).toBeVisible();
  await expect(page.getByText(/acerto de 40%/).first()).toBeVisible();

  await page.getByRole('main').getByRole('link', { name: /Banco de estudo/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Banco de estudo' })).toBeVisible();
  await expect(page.getByText(/6 erros/).first()).toBeVisible();
});

test('logs a question block from the + button and files the errors in the notebook', async ({ page }) => {
  await page.goto('/cronograma/prontos');
  await page.getByRole('button', { name: /Concurso FAFIPA/ }).click();
  await page.getByRole('button', { name: 'Adicionar cronograma' }).click();
  await page.getByRole('checkbox', { name: /Interpretação de Texto/ }).first().click();
  await expect(page.getByText(/enviada para revisão/)).toBeVisible();

  await section(page, 'hoje').click();
  await page.getByRole('button', { name: 'Registrar estudo' }).click();
  const sheet = page.getByRole('dialog', { name: 'Registrar estudo' });
  await sheet.getByLabel('Tema').fill('Interpretação de Texto: Compreensão global, ideia central, ponto de vista e linha argumentativa');
  await sheet.getByLabel('Minutos').fill('30');
  await sheet.getByLabel('Acertos', { exact: true }).fill('6');
  await sheet.getByRole('textbox', { name: 'Questões' }).fill('10');
  await expect(sheet.getByText('60%')).toBeVisible();
  await sheet.getByLabel('Erros: Desatenção').fill('3');
  await sheet.getByLabel('Erros: Não sabia').fill('1');
  await sheet.getByLabel('Caderno de erros').fill('Li rápido demais o enunciado.');
  await sheet.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(/Estudo registrado/)).toBeVisible();

  await expect(page.getByRole('region', { name: 'Números da semana' }).getByText('60%')).toBeVisible();
  // Phones reach the notebook from Revisar; the sidebar has a direct link.
  if (await section(page, 'caderno').isVisible()) await section(page, 'caderno').click();
  else {
    await section(page, 'revisar').click();
    await page.getByRole('main').getByRole('link', { name: /Caderno de erros/ }).click();
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Caderno de erros' })).toBeVisible();
  await expect(page.getByText('Li rápido demais o enunciado.')).toBeVisible();
  await expect(page.getByText(/Desatenção.*é o motivo mais comum/)).toBeVisible();
});

test('builds a plan from pasted edital text and shows what is seen and missing', async ({ page }) => {
  await page.goto('/cronograma');
  await page.getByRole('button', { name: /Montar pelo edital/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Plano pelo edital' })).toBeVisible();
  await page.getByLabel(/Cole o conteúdo programático/).fill(`LÍNGUA PORTUGUESA (10 questões): 1. Interpretação de textos. 2. Ortografia oficial. 3. Crase.
MATEMÁTICA (5 questões): 1 Porcentagem; 2 Regra de três.
CONHECIMENTOS ESPECÍFICOS (25 questões): Atenção Básica; Saúde da Família; Hipertensão; Diabetes.`);
  await page.getByRole('button', { name: 'Ler edital' }).click();

  await expect(page.getByRole('heading', { name: 'Conhecimentos Específicos' })).toBeVisible();
  await expect(page.getByLabel('Importância de Conhecimentos Específicos', { exact: true })).toHaveValue('high');
  await page.getByRole('button', { name: 'Remover Crase' }).click();
  await page.getByLabel('Nome do plano').fill('Concurso Teste');
  await page.getByLabel('Data da prova').fill('2030-06-01');
  await expect(page.getByText(/8 temas · 1ª passada até/)).toBeVisible();
  await expect(page.getByText('Cabe no prazo')).toBeVisible();
  await page.getByRole('button', { name: 'Criar plano' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Concurso Teste' })).toBeVisible();
  const card = page.getByRole('region', { name: 'Visto e falta' });
  await expect(card.getByText('0/4')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Atenção Básica' }).click();
  await expect(card.getByText('1/4')).toBeVisible();
});

test('builds a plan from scratch, practises questions on a lesson and sees it on the agenda', async ({ page }) => {
  await page.goto('/cronograma');
  await page.getByRole('button', { name: /Montar do zero/ }).click();
  await page.getByLabel('Nome do plano').fill('Meu plano');
  await page.getByRole('button', { name: 'Criar e adicionar aulas' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Meu plano' })).toBeVisible();
  const form = page.getByRole('dialog', { name: 'Adicionar aula' });
  await form.getByLabel('Título').fill('Crase e regência');
  await form.getByLabel('Matéria').selectOption({ label: 'Nova matéria…' });
  await form.getByLabel('Nome da matéria').fill('Língua Portuguesa');
  await form.getByLabel('Nome do bloco').fill('Semana 1');
  await form.getByRole('button', { name: 'Adicionar aula' }).click();
  await expect(form).toBeHidden();

  await page.getByRole('button', { name: /^Crase e regência/ }).first().click();
  await page.getByRole('button', { name: 'Treinar questões' }).click();
  const treino = page.getByRole('dialog', { name: 'Treino de questões' });
  for (let i = 0; i < 5; i++) {
    await treino.locator('.rf-treino-option').first().click();
    await treino.getByRole('button', { name: 'Responder' }).click();
    await treino.getByRole('button', { name: i === 4 ? 'Ver resultado' : 'Próxima' }).click();
  }
  await expect(treino.getByText(/de 5/)).toBeVisible();
  await treino.getByRole('button', { name: 'Registrar no FSRS-7' }).click();
  const log = page.getByRole('dialog', { name: 'Registrar estudo' });
  await expect(log.locator('#log-total')).toHaveValue('5');
  await log.getByRole('button', { name: 'Fechar' }).click();

  await page.locator('a.rf-back').click();
  await page.getByRole('link', { name: 'Agenda', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Agenda' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Crase e regência/ })).toBeVisible();
});

test('first run, day tasks and a free focus session on Hoje', async ({ page }) => {
  await page.goto('/hoje');
  const welcome = page.getByRole('region', { name: 'Bem-vindo ao ReviewFlow' });
  await welcome.getByLabel('Objetivo').fill('Residência 2027');
  await welcome.getByRole('button', { name: 'Continuar' }).click();
  await welcome.getByLabel('Segunda a sexta').selectOption('180');
  await welcome.getByRole('button', { name: 'Continuar' }).click();
  await welcome.getByRole('button', { name: 'Só salvar por enquanto' }).click();
  await expect(welcome).toBeHidden();
  await expect(page.getByText('3 h de estudo')).toBeVisible();

  const tasks = page.getByRole('region', { name: 'Tarefas' });
  await tasks.getByLabel(/Nova tarefa/).fill('20 questões de Cardiologia');
  await tasks.getByLabel(/Nova tarefa/).press('Enter');
  await tasks.getByLabel(/Nova tarefa/).fill('Ler resumo');
  await tasks.getByLabel(/Nova tarefa/).press('Enter');
  await tasks.getByRole('checkbox', { name: '20 questões de Cardiologia' }).check();
  await expect(tasks.getByText('1/2')).toBeVisible();
  await tasks.getByRole('button', { name: 'Próximo dia' }).click();
  await expect(tasks.getByText('Nada anotado para este dia.')).toBeVisible();

  await page.getByRole('button', { name: 'Começar estudo livre' }).click();
  await expect(page.getByText('ESTUDANDO AGORA')).toBeVisible();
  await page.getByRole('button', { name: 'Pausar' }).click();
  await expect(page.getByText('PAUSADO')).toBeVisible();
  await page.getByRole('region', { name: 'Estudo livre' }).getByRole('button', { name: 'Parar e registrar' }).click();
  await expect(page.getByRole('dialog', { name: 'Registrar estudo' })).toBeVisible();
});

test('restores a backup, shows detailed progress and exports everything', async ({ page }) => {
  const today = new Date().toLocaleDateString('sv-SE');
  const backup = {
    format: 'reviewflow.backup', version: 1, exportedAt: Date.now(),
    collections: {
      subjects: [{ id: 'cardio', name: 'Cardiologia', color: '#e5484d', createdAt: 1, updatedAt: 1 }],
      sessions: [{ id: 's1', date: today, kind: 'study', minutes: 90, subjectId: 'cardio', createdAt: 1, updatedAt: 1 }],
    },
  };
  await page.goto('/ajustes');
  await openAccountMenu(page);
  await page.locator('.rf-file-btn input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.getByText('2 itens novos')).toBeVisible();
  await page.getByRole('button', { name: 'Restaurar', exact: true }).click();
  await expect(page.getByText(/Backup restaurado: 2 novo/)).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar tudo' }).click();
  expect((await download).suggestedFilename()).toMatch(/^reviewflow-backup-\d{4}-\d{2}-\d{2}\.json$/);

  await page.keyboard.press('Escape'); // Close the account menu, which can cover the sidebar links.
  // A reload would empty the in-memory store, so navigate inside the app.
  await page.locator('a[href="/progresso"]:visible').first().click();
  const bySubject = page.getByRole('region', { name: 'Tempo por matéria · 30 dias' });
  await expect(bySubject.getByText('Cardiologia')).toBeVisible();
  await expect(bySubject.getByText('1 h 30')).toBeVisible();
  await expect(page.getByText('1 de 30 dias')).toBeVisible();
});

test('flashcards: create a deck, import cards, study and reschedule them', async ({ page }) => {
  await page.goto('/flashcards');
  await page.getByLabel('Nome do baralho').first().fill('Farmacologia');
  await page.getByRole('button', { name: 'Criar' }).click();
  await expect(page.getByRole('heading', { name: 'Farmacologia', level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Importar' }).click();
  await page.getByLabel('Cartões para importar').fill('Antídoto do paracetamol ; N-acetilcisteína\nAntídoto da heparina\tProtamina\nsem separador');
  await expect(page.getByText('2 cartões · 1 linha sem frente e verso')).toBeVisible();
  await page.getByRole('button', { name: 'Importar 2' }).click();
  await expect(page.getByText('2 cartões importados, 1 linha ignorada.')).toBeVisible();

  await page.getByRole('link', { name: 'Estudar 2' }).click();
  await expect(page.getByText('Cartão 1 de 2')).toBeVisible();
  await page.getByRole('button', { name: 'Mostrar resposta' }).first().click();
  await expect(page.getByText('N-acetilcisteína')).toBeVisible();
  await page.getByRole('button', { name: /^De novo/ }).click();
  await page.getByRole('button', { name: 'Mostrar resposta' }).first().click();
  await page.getByRole('button', { name: /^Bom/ }).click();
  // "De novo" brings the first card back once at the end of the session.
  await expect(page.getByText('Cartão 3 de 3')).toBeVisible();
  await page.getByRole('button', { name: 'Mostrar resposta' }).first().click();
  await page.getByRole('button', { name: /^Fácil/ }).click();
  await expect(page.getByRole('heading', { name: 'Sessão concluída' })).toBeVisible();
  await expect(page.getByText(/1 min de flashcards registrados/)).toBeVisible();

  await page.getByRole('link', { name: 'Voltar' }).click();
  await expect(page.locator('.rf-flash-due', { hasText: 'novo' })).toHaveCount(0);
  await expect(page.locator('.rf-flash-due', { hasText: 'para hoje' })).toHaveCount(0);
});
