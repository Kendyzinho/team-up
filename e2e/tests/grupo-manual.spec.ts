import { expect, Locator, Page, test } from '@playwright/test';
import { login } from './helpers';

/** Arrastre con el mouse, paso a paso, como lo hace una persona (el CDK necesita movimiento). */
async function drag(page: Page, from: Locator, to: Locator): Promise<void> {
  await from.hover();
  await page.mouse.down();
  // El CDK empieza a arrastrar recién tras moverse unos píxeles; se mueve de a poco y con pausas.
  const a = await from.boundingBox();
  if (!a) {
    throw new Error('No se encontró qué arrastrar');
  }
  for (let i = 1; i <= 5; i++) {
    await page.mouse.move(a.x + a.width / 2 + i * 4, a.y + a.height / 2 + i * 4);
    await page.waitForTimeout(30);
  }
  const b = await to.boundingBox();
  if (!b) {
    throw new Error('No se encontró dónde soltar');
  }
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 20 });
  await page.waitForTimeout(100);
  await page.mouse.up();
}

test('el docente arma un grupo a mano arrastrando alumnos y guarda', async ({ page }) => {
  await login(page, 'juan.perez@uta.cl');
  await page.goto('/app/teacher/sections');
  await page.locator('tr').filter({ hasText: 'Proyecto III' }).getByRole('link', { name: 'Ver', exact: true }).click();

  const unassigned = page.locator('.column');
  // Proyecto III: 11 inscritos, Equipo Norte (3) y Equipo Sur (2).
  await expect(unassigned.locator('.count')).toHaveText('6');

  await page.getByRole('button', { name: /Nuevo grupo/ }).click();
  await page.getByRole('menuitem', { name: '4 integrantes' }).click();
  const card = page.locator('section.card').filter({ hasText: 'Grupo 3' });

  // Uno arrastrado con el mouse y otro con "Mover a…" desde su panel.
  await drag(page, unassigned.locator('.student').first(), card.locator('.list'));
  await expect(card).toContainText('1/4');
  // Justo después de soltar, el tablero ignora clics un instante (para no abrir el panel sin querer).
  await page.waitForTimeout(400);
  await unassigned.locator('.student').first().click();
  await page.getByRole('button', { name: /Mover a/ }).click();
  await page.getByRole('menuitem', { name: /Grupo 3/ }).click();
  await expect(card).toContainText('2/4');
  await expect(unassigned.locator('.count')).toHaveText('4');

  await expect(page.getByText(/cambios sin guardar/)).toBeVisible();
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Grupos guardados.')).toBeVisible();
  await expect(page.getByText(/cambios sin guardar/)).toHaveCount(0);
});
