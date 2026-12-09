import { inject, Injectable, signal } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';

/** El tablero de grupos marca aquí si tiene cambios sin guardar. */
@Injectable({ providedIn: 'root' })
export class PendingChanges {
  readonly dirty = signal(false);
}

/** Antes de salir de la página, pide confirmar si hay cambios sin guardar en el tablero. */
export const confirmLeave: CanDeactivateFn<unknown> = () => {
  const pending = inject(PendingChanges);
  if (!pending.dirty()) {
    return true;
  }
  const leave = window.confirm('Tienes cambios sin guardar en los grupos. ¿Salir y perderlos?');
  if (leave) {
    pending.dirty.set(false);
  }
  return leave;
};
