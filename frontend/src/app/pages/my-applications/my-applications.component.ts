import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';

import { RouterLink } from '@angular/router';
import { ApplicationService } from '../../core/application.service';
import { extractApiError } from '../../core/api-error';
import { Application } from '../../core/models';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/confirm-dialog.component';

@Component({
  selector: 'app-my-applications',
  imports: [
    DatePipe,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <section class="page">
      <header class="page-header">
        <h1>Mis postulaciones</h1>
        <p>Sigue el estado de las solicitudes que has enviado a los grupos.</p>
      </header>

      @if (loading()) {
        <div class="state">
          <mat-progress-spinner mode="indeterminate" diameter="46" />
          <p>Cargando postulaciones...</p>
        </div>
      } @else if (errorMessage()) {
        <mat-card class="state-card error">
          <mat-icon>error_outline</mat-icon>
          <p>{{ errorMessage() }}</p>
          <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
        </mat-card>
      } @else if (applications().length === 0) {
        <mat-card class="state-card">
          <mat-icon>assignment</mat-icon>
          <p>No has enviado postulaciones todavía.</p>
          <a mat-flat-button routerLink="/app/subjects">Buscar un grupo</a>
        </mat-card>
      } @else {
        <div class="list">
          @for (application of applications(); track application.id) {
            <mat-card class="application-card">
              <mat-card-content>
                <div class="row">
                  <div
                    class="icon-wrap"
                    [class.accepted]="application.status === 'accepted'"
                    [class.rejected]="application.status === 'rejected'"
                    [class.pending]="application.status === 'pending'"
                  >
                    <mat-icon>{{ statusIcon(application.status) }}</mat-icon>
                  </div>

                  <div class="info">
                    <h2>{{ application.group?.name }}</h2>
                    <p class="subject">
                      {{ application.group?.section?.subject?.code }} ·
                      {{ application.group?.section?.subject?.name }} · Sección
                      {{ application.group?.section?.code }}
                    </p>
                    @if (application.message) {
                      <p class="message">"{{ application.message }}"</p>
                    }
                    <p class="date">
                      Enviada el {{ application.created_at | date: 'dd/MM/yyyy HH:mm' }}
                    </p>
                  </div>

                  <mat-chip-set>
                    <mat-chip
                      [class.accepted]="application.status === 'accepted'"
                      [class.rejected]="application.status === 'rejected'"
                      [class.pending]="application.status === 'pending'"
                    >
                      {{ statusLabel(application.status) }}
                    </mat-chip>
                  </mat-chip-set>
                </div>

                <div class="actions">
                  @if (application.group) {
                    <a mat-button [routerLink]="['/app/groups', application.group.id]">
                      Ver grupo
                    </a>
                  }
                  @if (application.status === 'pending') {
                    <button mat-stroked-button color="warn" type="button" (click)="cancel(application)">
                      Cancelar postulación
                    </button>
                  }
                </div>
              </mat-card-content>
            </mat-card>
          }
        </div>
      }
    </section>
  `,
  styles: [
    `
      .page {
        display: flex;
        flex-direction: column;
        gap: 1.25rem;
      }

      .page-header h1 {
        margin: 0 0 0.25rem;
        font-size: 1.6rem;
      }

      .page-header p {
        margin: 0;
        color: var(--mat-sys-on-surface-variant);
      }

      .state {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.75rem;
        padding: 3rem 0;
        color: var(--mat-sys-on-surface-variant);
      }

      .state-card {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 1.25rem;
      }

      .state-card p {
        margin: 0;
        flex: 1;
      }

      .state-card.error mat-icon {
        color: var(--mat-sys-error);
      }

      .list {
        display: flex;
        flex-direction: column;
        gap: 1rem;
      }

      .row {
        display: flex;
        align-items: flex-start;
        gap: 1rem;
      }

      .icon-wrap {
        display: grid;
        place-items: center;
        width: 48px;
        height: 48px;
        border-radius: 14px;
        background: var(--mat-sys-surface-container-high);
        flex-shrink: 0;
      }

      .icon-wrap.accepted {
        background: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
      }

      .icon-wrap.rejected {
        background: var(--mat-sys-error-container);
        color: var(--mat-sys-on-error-container);
      }

      .icon-wrap.pending {
        background: var(--mat-sys-secondary-container);
        color: var(--mat-sys-on-secondary-container);
      }

      .info {
        flex: 1;
        min-width: 0;
      }

      .info h2 {
        margin: 0 0 0.15rem;
        font-size: 1.1rem;
      }

      .subject {
        margin: 0;
        font-size: 0.85rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .message {
        margin: 0.5rem 0 0;
        font-style: italic;
        color: var(--mat-sys-on-surface-variant);
        font-size: 0.88rem;
      }

      .date {
        margin: 0.5rem 0 0;
        font-size: 0.75rem;
        color: var(--mat-sys-on-surface-variant);
      }

      mat-chip.accepted {
        background: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
      }

      mat-chip.rejected {
        background: var(--mat-sys-error-container);
        color: var(--mat-sys-on-error-container);
      }

      mat-chip.pending {
        background: var(--mat-sys-secondary-container);
        color: var(--mat-sys-on-secondary-container);
      }

      .actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
        margin-top: 0.75rem;
        flex-wrap: wrap;
      }

      @media (max-width: 600px) {
        .row {
          flex-direction: column;
        }
      }
    `,
  ],
})
export class MyApplicationsComponent implements OnInit {
  private readonly applicationService = inject(ApplicationService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly applications = signal<Application[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.applicationService.mine().subscribe({
      next: (response) => {
        this.applications.set(response.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(
          extractApiError(error, 'No se pudieron cargar tus postulaciones.'),
        );
        this.loading.set(false);
      },
    });
  }

  statusLabel(status: Application['status']): string {
    switch (status) {
      case 'accepted':
        return 'Aceptada';
      case 'rejected':
        return 'Rechazada';
      default:
        return 'Pendiente';
    }
  }

  statusIcon(status: Application['status']): string {
    switch (status) {
      case 'accepted':
        return 'check_circle';
      case 'rejected':
        return 'cancel';
      default:
        return 'hourglass_top';
    }
  }

  cancel(application: Application): void {
    const data: ConfirmDialogData = {
      title: 'Cancelar postulación',
      message: `¿Cancelar tu postulación al grupo "${application.group?.name ?? ''}"?`,
      confirmText: 'Cancelar postulación',
      danger: true,
    };

    this.dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
        width: '420px',
        maxWidth: '95vw',
        data,
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.applicationService.cancel(application.id).subscribe({
          next: () => {
            this.snackBar.open('Postulación cancelada.', 'Cerrar', { duration: 3000 });
            this.load();
          },
          error: (error: unknown) => {
            this.snackBar.open(
              extractApiError(error, 'No se pudo cancelar la postulación.'),
              'Cerrar',
              { duration: 5000 },
            );
          },
        });
      });
  }
}
