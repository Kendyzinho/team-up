import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { ApplicationService } from '../../core/application.service';
import { extractApiError } from '../../core/api-error';
import { Application } from '../../core/models';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../shared/confirm-dialog.component';

@Component({
  selector: 'app-my-applications',
  imports: [DatePipe, RouterLink, MatButtonModule, MatProgressBarModule],
  template: `
    <h1 class="page-title">Mis postulaciones</h1>
    <p class="page-meta"></p>

    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    } @else if (errorMessage()) {
      <p class="error">{{ errorMessage() }}</p>
      <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
    } @else if (applications().length === 0) {
      <p class="muted">No has enviado postulaciones.</p>
      <a mat-flat-button routerLink="/app/subjects">Ver asignaturas</a>
    } @else {
      <div class="box">
        <table class="data">
          <thead>
            <tr>
              <th>Grupo</th>
              <th>Asignatura</th>
              <th>Mensaje</th>
              <th>Enviada</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (application of applications(); track application.id) {
              <tr>
                <td>
                  @if (application.group) {
                    <a class="name" [routerLink]="['/app/groups', application.group.id]">{{ application.group.name }}</a>
                  }
                </td>
                <td>
                  {{ application.group?.section?.subject?.name }}
                  <div class="muted small">{{ application.group?.section?.subject?.code }}, sección {{ application.group?.section?.code }}</div>
                </td>
                <td class="muted small message">{{ application.message }}</td>
                <td class="nowrap">{{ application.created_at | date: 'dd-MM-yyyy' }}</td>
                <td><span class="label" [class]="'label ' + application.status">{{ statusLabel(application.status) }}</span></td>
                <td class="right">
                  @if (application.status === 'pending') {
                    <button mat-stroked-button type="button" (click)="cancel(application)">Cancelar</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: [
    `
      .name {
        font-weight: 600;
        text-decoration: none;
      }

      .message {
        max-width: 280px;
      }

      .nowrap {
        white-space: nowrap;
      }

      .label.accepted {
        color: var(--high);
        border-color: #a6d8b4;
      }

      .label.rejected {
        color: var(--low);
        border-color: #f1b3b7;
      }

      .right {
        text-align: right;
      }

      .error {
        color: var(--low);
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

  private statusIcon(status: Application['status']): string {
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
