import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { extractApiError } from '../../core/api-error';
import { AppNotification } from '../../core/models';
import { NotificationService } from '../../core/notification.service';

@Component({
  selector: 'app-notifications',
  imports: [
    DatePipe,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <section class="page">
      <header class="page-header">
        <div>
          <h1>Notificaciones</h1>
          <p>Novedades sobre postulaciones y grupos de trabajo.</p>
        </div>

        @if (unreadCount() > 0) {
          <button mat-stroked-button type="button" (click)="markAllRead()">
            <mat-icon>done_all</mat-icon>
            Marcar todas como leídas ({{ unreadCount() }})
          </button>
        }
      </header>

      @if (loading()) {
        <div class="state">
          <mat-progress-spinner mode="indeterminate" diameter="46" />
          <p>Cargando notificaciones...</p>
        </div>
      } @else if (errorMessage()) {
        <mat-card class="state-card error">
          <mat-icon>error_outline</mat-icon>
          <p>{{ errorMessage() }}</p>
          <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
        </mat-card>
      } @else if (notifications().length === 0) {
        <mat-card class="state-card">
          <mat-icon>notifications_off</mat-icon>
          <p>No tienes notificaciones por ahora.</p>
        </mat-card>
      } @else {
        <div class="list">
          @for (notification of notifications(); track notification.id) {
            <mat-card class="notification-card" [class.unread]="!notification.read_at">
              <mat-card-content>
                <div class="row">
                  <div class="icon-wrap">
                    <mat-icon>{{ iconFor(notification) }}</mat-icon>
                  </div>

                  <div class="info">
                    <h2>
                      {{ notification.title }}
                      @if (!notification.read_at) {
                        <span class="dot"></span>
                      }
                    </h2>
                    <p class="message">{{ notification.message }}</p>
                    <p class="date">
                      {{ notification.created_at | date: 'dd/MM/yyyy HH:mm' }}
                    </p>
                  </div>

                  <div class="actions">
                    @if (groupLink(notification); as groupId) {
                      <a mat-button [routerLink]="['/app/groups', groupId]">Ver grupo</a>
                    }
                    @if (!notification.read_at) {
                      <button mat-stroked-button type="button" (click)="markRead(notification)">
                        Marcar leída
                      </button>
                    }
                  </div>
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

      .page-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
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
        gap: 0.75rem;
      }

      .notification-card.unread {
        border-left: 4px solid var(--mat-sys-primary);
        background: var(--mat-sys-surface-container-low);
      }

      .row {
        display: flex;
        align-items: flex-start;
        gap: 1rem;
      }

      .icon-wrap {
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        border-radius: 12px;
        background: var(--mat-sys-secondary-container);
        color: var(--mat-sys-on-secondary-container);
        flex-shrink: 0;
      }

      .info {
        flex: 1;
        min-width: 0;
      }

      .info h2 {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin: 0 0 0.2rem;
        font-size: 1rem;
      }

      .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--mat-sys-primary);
        display: inline-block;
      }

      .message {
        margin: 0;
        color: var(--mat-sys-on-surface-variant);
        font-size: 0.9rem;
        line-height: 1.45;
      }

      .date {
        margin: 0.35rem 0 0;
        font-size: 0.75rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .actions {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
        justify-content: flex-end;
      }

      @media (max-width: 700px) {
        .row {
          flex-direction: column;
        }

        .actions {
          justify-content: flex-start;
        }
      }
    `,
  ],
})
export class NotificationsComponent implements OnInit {
  private readonly notificationService = inject(NotificationService);
  private readonly snackBar = inject(MatSnackBar);

  readonly notifications = signal<AppNotification[]>([]);
  readonly unreadCount = this.notificationService.unreadCount;
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.notificationService.list().subscribe({
      next: (response) => {
        this.notifications.set(response.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(
          extractApiError(error, 'No se pudieron cargar las notificaciones.'),
        );
        this.loading.set(false);
      },
    });
  }

  markRead(notification: AppNotification): void {
    this.notificationService.markRead(notification.id).subscribe({
      next: () => this.load(),
      error: (error: unknown) => {
        this.snackBar.open(extractApiError(error, 'No se pudo marcar la notificación.'), 'Cerrar', {
          duration: 4000,
        });
      },
    });
  }

  markAllRead(): void {
    this.notificationService.markAllRead().subscribe({
      next: () => this.load(),
      error: (error: unknown) => {
        this.snackBar.open(extractApiError(error, 'No se pudieron marcar las notificaciones.'), 'Cerrar', {
          duration: 4000,
        });
      },
    });
  }

  iconFor(notification: AppNotification): string {
    if (notification.type === 'application_received') {
      return 'person_add';
    }

    const status = notification.data?.['status'];

    return status === 'rejected' ? 'cancel' : 'check_circle';
  }

  groupLink(notification: AppNotification): number | null {
    const groupId = notification.data?.['group_id'];

    return typeof groupId === 'number' ? groupId : null;
  }
}
