import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('el docente arma los grupos con IA, mueve un alumno y confirma', async ({ page }) => {
  await login(page, 'juan.perez@uta.cl');
  await page.goto('/app/teacher/sections');
  await page.locator('tr').filter({ hasText: 'Ingeniería de Software II' }).getByRole('link', { name: 'Ver grupos' }).click();

  await page.getByRole('tab', { name: 'Armar con IA' }).click();
  await page.getByRole('button', { name: /Armar grupos con IA/ }).click();

  const groups = page.locator('.group');
  await expect(groups).toHaveCount(6);
  await expect(page.getByText(/Propuesta de la IA/)).toBeVisible();

  const moved = (await groups.first().locator('.member span').first().innerText()).replace('líder', '').trim();
  await groups.first().getByRole('button', { name: 'Mover a otro grupo' }).first().click();
  await page.getByRole('menuitem', { name: 'Mover al grupo 6' }).click();
  await expect(groups.nth(5)).toContainText(moved);

  await page.getByRole('button', { name: 'Confirmar grupos' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByText('Grupos creados.')).toBeVisible();

  await page.getByRole('tab', { name: 'Inscritos' }).click();
  await expect(page.getByText('30 inscritos')).toBeVisible();
  await expect(page.getByText('0 sin grupo', { exact: true })).toBeVisible();
});
