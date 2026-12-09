import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('el docente arma los grupos con IA en el tablero, mueve un alumno y guarda', async ({ page }) => {
  await login(page, 'juan.perez@uta.cl');
  await page.goto('/app/teacher/sections');
  await page.locator('tr').filter({ hasText: 'Ingeniería de Software II' }).getByRole('link', { name: 'Ver', exact: true }).click();

  // Un grupo vacío creado a mano: la IA debe llenarlo antes de crear grupos nuevos.
  await page.getByRole('button', { name: /Nuevo grupo/ }).click();
  await page.getByRole('menuitem', { name: '5 integrantes' }).click();
  await page.getByRole('button', { name: /Armar con IA/ }).click();
  await page.getByRole('menuitem', { name: 'Grupos de 5' }).click();
  await expect(page.getByText('La IA armó 6 grupos.')).toBeVisible();

  const cards = page.locator('section.card');
  await expect(cards).toHaveCount(6);
  await expect(cards.first()).toContainText('Grupo 1');
  await expect(cards.first()).toContainText('5/5');

  // Un grupo nuevo de 2 y un alumno del Grupo 1 movido allí desde su panel.
  await page.getByRole('button', { name: /Nuevo grupo/ }).click();
  await page.getByRole('menuitem', { name: '2 integrantes' }).click();
  const moved = (await cards.first().locator('.student .name').first().innerText()).replace('líder', '').trim();
  await cards.first().locator('.student').first().click();
  await page.getByRole('button', { name: /Mover a/ }).click();
  await page.getByRole('menuitem', { name: /Grupo 7/ }).click();
  await expect(cards.nth(6)).toContainText(moved);

  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  // El Grupo 7 quedó con un solo integrante: el tablero pide confirmar.
  await expect(page.getByRole('dialog')).toContainText('Grupo 7 (1 integrante)');
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Grupos guardados.')).toBeVisible();
  await expect(page.getByRole('radio', { name: /Grupos\s*7/ })).toBeVisible();
  await expect(page.locator('.column .count')).toHaveText('0');
});
