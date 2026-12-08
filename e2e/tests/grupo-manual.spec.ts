import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('el docente crea un grupo a mano con alumnos seleccionados', async ({ page }) => {
  await login(page, 'juan.perez@uta.cl');
  await page.goto('/app/teacher/sections');
  await page.locator('tr').filter({ hasText: 'Proyecto III' }).getByRole('link', { name: 'Ver', exact: true }).click();
  await expect(page.getByText('7 sin grupo', { exact: true })).toBeVisible();

  const rows = page.locator('tbody tr').filter({ hasText: 'Sin grupo' });
  await rows.nth(0).getByRole('checkbox').check();
  await rows.nth(1).getByRole('checkbox').check();
  await expect(page.getByText('2 seleccionados')).toBeVisible();

  await page.getByRole('button', { name: 'Crear grupo' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nombre').fill('Equipo Sur');
  await dialog.getByRole('button', { name: 'Crear grupo' }).click();

  await expect(page.getByText('Equipo Sur creado.')).toBeVisible();
  await expect(page.getByText('5 sin grupo', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Equipo Sur' })).toHaveCount(2);
});
