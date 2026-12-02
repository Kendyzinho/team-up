import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-unauthorized',
  imports: [MatCardModule, MatButtonModule, MatIconModule, RouterLink],
  template: `
    <mat-card class="unauthorized-card">
      <mat-icon class="icon">lock</mat-icon>
      <h1>Acceso no permitido</h1>
      <p>No tienes permisos para acceder a esta sección de la plataforma.</p>
      <a mat-flat-button routerLink="/app">Volver al inicio</a>
    </mat-card>
  `,
  styles: [
    `
      .unauthorized-card {
        max-width: 480px;
        margin: 4rem auto;
        padding: 2rem;
        text-align: center;
      }

      .icon {
        font-size: 56px;
        width: 56px;
        height: 56px;
        color: var(--mat-sys-error);
      }

      h1 {
        margin: 0.5rem 0;
      }

      p {
        color: var(--mat-sys-on-surface-variant);
        margin: 0 0 1.5rem;
      }
    `,
  ],
})
export class UnauthorizedComponent {}
