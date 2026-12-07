import { execSync } from 'node:child_process';
import { resolve } from 'node:path';

/**
 * Deja la base igual en cada corrida: migrate:fresh --seed en el backend.
 * Usa las variables DB_* del entorno si están definidas (si no, las del .env).
 * Con SKIP_DB_RESET=1 no toca la base.
 */
export default function globalSetup(): void {
  if (process.env.SKIP_DB_RESET === '1') {
    return;
  }
  execSync('php artisan migrate:fresh --seed --force', {
    cwd: resolve(__dirname, '../backend'),
    stdio: 'inherit',
  });
}
