import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApplicationService } from '../../core/application.service';
import { extractApiError } from '../../core/api-error';
import { Application } from '../../core/models';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../shared/confirm-dialog.component';

@Component({
  selector: 'app-my-applications',
  imports: [DatePipe, RouterLink, MatButtonModule, MatProgressBarModule, MatTooltipModule],
  template: `
    <h1 class="page-title">Postulaciones</h1>
    <p class="page-meta"></p>

    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    } @else if (errorMessage()) {
      <p class="error">{{ errorMessage() }}</p>
      <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
    } @else if (applications().length === 0 && received().length === 0) {
      <p class="muted">No tienes postulaciones.</p>
      <a mat-flat-button routerLink="/app/subjects">Ver asignaturas</a>
    } @else {
      @if (received().length > 0) {
        <h2>Recibidas<span class="count">{{ received().length }}</span></h2>
        <div class="box">
          <table class="data">
            <thead>
              <tr>
                <th>Postulante</th>
                <th>Grupo</th>
                <th>Mensaje</th>
                <th>Recibida</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (application of received(); track application.id) {
                <tr>
                  <td><strong>{{ application.user?.name }}</strong></td>
                  <td>
                    @if (application.group; as g) {
                      <a class="name" [routerLink]="['/app/groups', g.id]">{{ g.name }}</a>
                      <div class="muted small">{{ g.section?.subject?.name }}, {{ g.members_count }}/{{ g.max_members }}</div>
                    }
                  </td>
                  <td class="muted small message">{{ application.message }}</td>
                  <td class="nowrap">{{ application.created_at | date: 'dd-MM-yyyy' }}</td>
                  <td class="right nowrap">
                    <button mat-button type="button" [disabled]="busy()" (click)="decide(application, 'rejected')">Rechazar</button>
                    <button
                      mat-flat-button
                      type="button"
                      [disabled]="busy() || isFull(application)"
                      [matTooltip]="isFull(application) ? 'El grupo está lleno' : ''"
                      (click)="decide(application, 'accepted')"
                    >
                      Aceptar
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (applications().length > 0) {
        <h2>Enviadas<span class="count">{{ applications().length }}</span></h2>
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
    }
  `,
  styles: [
    `
      h2 {
        display: flex;
        align-items: center;
        margin: 8px 0 10px;
        font-size: 15px;
        font-weight: 600;
      }

      .box + h2 {
        margin-top: 24px;
      }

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

  /** Enviadas por el alumno. */
  readonly applications = signal<Application[]>([]);
  /** Pendientes a los grupos que lidera. */
  readonly received = signal<Application[]>([]);
  readonly busy = signal(false);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({ sent: this.applicationService.mine(), received: this.applicationService.received() }).subscribe({
      next: ({ sent, received }) => {
        this.applications.set(sent.data);
        this.received.set(received.data);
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

  isFull(application: Application): boolean {
    const g = application.group;
    return !!g && (g.members_count ?? 0) >= g.max_members;
  }

  decide(application: Application, status: 'accepted' | 'rejected'): void {
    this.busy.set(true);
    this.applicationService.decide(application.id, status).subscribe({
      next: () => {
        this.busy.set(false);
        const name = application.user?.name ?? 'El alumno';
        this.snackBar.open(status === 'accepted' ? `${name} se unió al grupo.` : 'Postulación rechazada.', 'Cerrar', { duration: 4000 });
        this.load();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.snackBar.open(extractApiError(error, 'No se pudo responder la postulación.'), 'Cerrar', { duration: 5000 });
      },
    });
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
