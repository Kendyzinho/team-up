import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('el estudiante genera su resumen con IA y descarga el currículum en PDF', async ({ page }) => {
  await login(page, 'ana.silva@alumnos.uta.cl');
  await page.goto('/app/cv');

  await page.getByRole('button', { name: /Generar con IA/ }).click();
  await expect(page.getByText(/Resumen generado/)).toBeVisible();
  await expect(page.locator('textarea').first()).not.toHaveValue('');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Descargar PDF/ }).click(),
  ]);
  const path = test.info().outputPath('curriculum.pdf');
  await download.saveAs(path);
  expect(readFileSync(path).subarray(0, 4).toString()).toBe('%PDF');
});
