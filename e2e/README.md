# Pruebas de punta a punta (Playwright)

Prueban los flujos nuevos de la AP Final en el navegador:

| Archivo | Qué prueba |
|---|---|
| `tests/armar-grupos.spec.ts` | El docente arma grupos con IA, mueve un alumno y confirma |
| `tests/coevaluacion.spec.ts` | La docente abre la coevaluación y la alumna evalúa; nota baja exige comentario |
| `tests/privacidad-indice.spec.ts` | Un estudiante no puede ver el índice de compromiso (403 y tarjetas sin datos privados) |
| `tests/curriculum.spec.ts` | El estudiante genera el resumen con IA y descarga el PDF |

## Cómo correrlas

1. Backend con la IA simulada (respuestas fijas, no gasta cuota): en `backend/.env` poner `GEMINI_FAKE=true` y levantar `php artisan serve`.
2. Frontend: `npm start` en `frontend/`.
3. En esta carpeta:

```bash
npm install
npx playwright install chromium
npx playwright test
npx playwright show-report   # reporte HTML con capturas
```

Antes de empezar, `global-setup.ts` reinicia la base con `php artisan migrate:fresh --seed` (usa la base del `.env`). Para no tocarla: `SKIP_DB_RESET=1`.
Para apuntar a otro backend: `API_URL=http://127.0.0.1:8011/api`.
