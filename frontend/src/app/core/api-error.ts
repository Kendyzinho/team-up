import { HttpErrorResponse } from '@angular/common/http';

export function extractApiError(
  error: unknown,
  fallback = 'Ocurrió un error inesperado.',
): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor. Verifica que la API esté disponible.';
    }

    const body = error.error;

    if (typeof body === 'string' && body.trim().length > 0) {
      return body;
    }

    if (body && typeof body === 'object') {
      const errors = (body as { errors?: Record<string, string[]> }).errors;

      if (errors) {
        const first = Object.values(errors)[0];

        if (first && first.length > 0) {
          return first[0];
        }
      }

      const message = (body as { message?: string }).message;

      if (message) {
        return message;
      }
    }

    return `Error ${error.status}: ${error.statusText}`;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return fallback;
}
