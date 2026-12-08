import { Injectable, signal } from '@angular/core';

export interface Crumb {
  label: string;
  link?: (string | number)[];
}

/**
 * Camino que muestra la barra superior en las páginas de detalle
 * (por ejemplo "Mis secciones › Proyecto III"). Las páginas del menú no lo usan,
 * así la barra no repite el título de la página. Se limpia en cada navegación.
 */
@Injectable({ providedIn: 'root' })
export class BreadcrumbService {
  readonly crumbs = signal<Crumb[]>([]);

  set(crumbs: Crumb[]): void {
    this.crumbs.set(crumbs);
  }

  clear(): void {
    this.crumbs.set([]);
  }
}
