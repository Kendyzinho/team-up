import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('la docente abre la coevaluación y la alumna evalúa con comentario obligatorio en notas bajas', async ({ browser }) => {
  const teacher = await browser.newPage();
  await login(teacher, 'maria.gonzalez@uta.cl');
  await teacher.goto('/app/teacher/sections');
  await teacher.locator('tr').filter({ hasText: 'Sistemas Distribuidos' }).getByRole('link', { name: 'Ver', exact: true }).click();
  await teacher.getByRole('radio', { name: 'Coevaluación' }).click();
  await teacher.getByRole('button', { name: 'Abrir coevaluación' }).click();
  await teacher.getByRole('dialog').getByRole('button', { name: 'Abrir', exact: true }).click();
  await expect(teacher.getByText(/Coevaluación abierta/)).toBeVisible();
  await teacher.close();

  const student = await browser.newPage();
  await login(student, 'ana.silva@alumnos.uta.cl');
  await student.goto('/app/coevaluation');

  const card = student.locator('mat-card.mate').first();
  const mate = await card.locator('h3').innerText();
  const toggles = card.locator('mat-button-toggle-group');
  for (let i = 0; i < 3; i++) {
    await toggles.nth(i).locator('mat-button-toggle').nth(1).click();
  }

  await card.getByRole('button', { name: 'Enviar evaluación' }).click();
  await expect(card.locator('.error')).toHaveText(/explica por qué/);

  await card.locator('textarea').fill('No entregó su parte a tiempo.');
  await card.getByRole('button', { name: 'Enviar evaluación' }).click();
  await expect(student.getByText(`Ya evaluaste a: ${mate}.`)).toBeVisible();
});
