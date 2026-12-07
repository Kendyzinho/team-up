import { expect, Page } from '@playwright/test';

/**
 * Si API_URL está definida, desvía las llamadas a la API por defecto
 * (127.0.0.1:8000) hacia esa dirección. Sirve para probar contra otro backend.
 */
export async function useApi(page: Page): Promise<void> {
  const target = process.env.API_URL;
  if (!target) {
    return;
  }
  await page.route('http://127.0.0.1:8000/api/**', (route) =>
    route.continue({ url: route.request().url().replace('http://127.0.0.1:8000/api', target) }),
  );
}

export async function login(page: Page, email: string): Promise<void> {
  await useApi(page);
  await page.goto('/login');
  await page.getByLabel(/correo/i).fill(email);
  await page.getByLabel(/contraseña/i).first().fill('password');
  await page.getByRole('button', { name: /ingresar|iniciar/i }).click();
  await expect(page).toHaveURL(/\/app/);
}

export function apiBase(): string {
  return process.env.API_URL ?? 'http://127.0.0.1:8000/api';
}
