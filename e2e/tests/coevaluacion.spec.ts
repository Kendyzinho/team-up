import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('la docente abre la coevaluación y la alumna evalúa paso a paso, revisa y envía', async ({ browser }) => {
  const teacher = await browser.newPage();
  await login(teacher, 'maria.gonzalez@uta.cl');
  await teacher.goto('/app/teacher/sections');
  await teacher.locator('tr').filter({ hasText: 'Sistemas Distribuidos' }).getByRole('link', { name: 'Ver', exact: true }).click();
  await teacher.getByRole('radio', { name: 'Coevaluación' }).click();
  await teacher.getByRole('button', { name: 'Abrir coevaluación' }).click();
  await teacher.getByRole('dialog').getByRole('button', { name: 'Abrir', exact: true }).click();
  await expect(teacher.getByText('Coevaluación abierta.')).toBeVisible();
  await teacher.close();

  // Ana (Los Innovadores) evalúa a sus 2 compañeros; nada se envía hasta el final.
  const student = await browser.newPage();
  await login(student, 'ana.silva@alumnos.uta.cl');
  await student.goto('/app/coevaluation');
  await student.locator('tr').filter({ hasText: 'Sistemas Distribuidos' }).getByRole('button', { name: 'Evaluar' }).click();
  await expect(student.getByText('Compañero 1 de 2')).toBeVisible();

  const card = student.locator('mat-card.mate');
  const toggles = card.locator('mat-button-toggle-group');
  for (let i = 0; i < 3; i++) {
    await toggles.nth(i).locator('mat-button-toggle').nth(1).click();
  }
  await card.getByRole('button', { name: 'Siguiente' }).click();
  await expect(card.locator('.error')).toHaveText(/explica por qué/);
  await card.locator('textarea').fill('No entregó su parte a tiempo.');
  await card.getByRole('button', { name: 'Siguiente' }).click();

  await expect(student.getByText('Compañero 2 de 2')).toBeVisible();
  for (let i = 0; i < 3; i++) {
    await toggles.nth(i).locator('mat-button-toggle').nth(4).click();
  }
  await card.getByRole('button', { name: 'Revisar' }).click();

  // Revisión: corrige al primero y vuelve directo a la revisión.
  await expect(student.getByText('Revisa antes de enviar')).toBeVisible();
  await student.getByRole('button', { name: 'Editar' }).first().click();
  await card.locator('textarea').fill('No entregó su parte a tiempo y no avisó.');
  await card.getByRole('button', { name: 'Revisar' }).click();
  await expect(student.getByText('No entregó su parte a tiempo y no avisó.')).toBeVisible();

  await student.getByRole('button', { name: 'Enviar coevaluación' }).click();
  await student.getByRole('dialog').getByRole('button', { name: 'Enviar' }).click();
  await expect(student.getByText('Enviaste tu coevaluación de Sistemas Distribuidos.')).toBeVisible();
  await expect(student.locator('tr').filter({ hasText: 'Sistemas Distribuidos' })).toContainText('Enviada');
});
