import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('Ana ve sus postulaciones recibidas y enviadas, y acepta una', async ({ page }) => {
  await login(page, 'ana.silva@alumnos.uta.cl');
  await page.goto('/app/my-applications');

  // Enviadas: una rechazada (Equipo Norte) y una pendiente (Equipo Sur).
  const sent = page.locator('h2:has-text("Enviadas") + .box');
  await expect(sent).toContainText('Rechazada');
  await expect(sent).toContainText('Pendiente');

  // Recibidas: 3 pendientes a Los Innovadores (3/5). Se acepta a Gabriela
  // (Elena queda sin grupo: la usa la prueba de privacidad).
  const received = page.locator('h2:has-text("Recibidas") + .box');
  await expect(received.locator('tbody tr')).toHaveCount(3);
  await received.locator('tr').filter({ hasText: 'Gabriela Castro' }).getByRole('button', { name: 'Aceptar' }).click();
  await expect(page.getByText('Gabriela Castro se unió al grupo.')).toBeVisible();

  // Quedan 2 recibidas y el grupo pasa a 4/5.
  await expect(received.locator('tbody tr')).toHaveCount(2);
  await expect(received).toContainText('4/5');
});
