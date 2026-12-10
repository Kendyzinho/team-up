import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas de punta a punta de la plataforma.
 * Antes de correrlas: backend levantado con GEMINI_FAKE=true y frontend con npm start.
 * global-setup.ts reinicia la base con los datos de demostración.
 */
export default defineConfig({
  testDir: './tests',
  globalSetup: './global-setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:4200',
    locale: 'es-CL',
    screenshot: 'on',
    trace: 'retain-on-failure',
    // SLOW_MO=500 hace una pausa de medio segundo entre acciones, para ver la prueba en vivo.
    launchOptions: { slowMo: Number(process.env.SLOW_MO ?? 0) },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          executablePath: '/usr/bin/chromium',
        },
      },
    },
  ],
});