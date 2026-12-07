import { expect, test } from '@playwright/test';
import { apiBase, login } from './helpers';

test('un estudiante no puede ver el índice de compromiso', async ({ page, request }) => {
  await login(page, 'elena.torres@alumnos.uta.cl');
  const token = await page.evaluate(() => localStorage.getItem('uta_groups_token'));

  // La API del docente responde 403 al estudiante.
  const sections = await request.get(`${apiBase()}/subjects`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  const sectionId = (await sections.json()).data[0].sections[0].id;
  const roster = await request.get(`${apiBase()}/teacher/sections/${sectionId}/roster`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  expect(roster.status()).toBe(403);

  // Las tarjetas de Buscar compañeros no muestran compromiso, horarios ni metas.
  await page.goto('/app/subjects');
  await page.locator('mat-card').filter({ hasText: 'Sistemas Distribuidos' }).getByRole('link', { name: 'Ver equipos' }).click();
  await expect(page.getByRole('heading', { name: 'Buscar compañeros' })).toBeVisible();
  const panel = page.locator('app-classmates-panel');
  await expect(panel.locator('mat-card').first()).toBeVisible();
  await expect(panel).not.toContainText(/Alto|Medio|Bajo|Compromiso|Mañana|Buena nota/);
});
