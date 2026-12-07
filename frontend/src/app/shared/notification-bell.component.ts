import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { AppNotification } from '../core/models';
import { NotificationService } from '../core/notification.service';

/** Campana con los últimos avisos; cada aviso lleva a donde se actúa. */
@Component({
  selector: 'app-notification-bell',
  imports: [
    DatePipe,
    MatBadgeModule,
    MatButtonModule,
    MatDividerModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    MatTooltipModule,
  ],
  template: `
    <button
      mat-icon-button
      type="button"
      matTooltip="Avisos"
      aria-label="Avisos"
      [matMenuTriggerFor]="bellMenu"
      (menuOpened)="load()"
      [matBadge]="unreadCount()"
      [matBadgeHidden]="unreadCount() === 0"
      matBadgeColor="accent"
    >
      <mat-icon>notifications</mat-icon>
    </button>

    <mat-menu #bellMenu="matMenu" xPosition="before" class="bell-menu">
      <div class="bell-header" (click)="$event.stopPropagation()">
        <strong>Avisos</strong>
        @if (unreadCount() > 0) {
          <button mat-button type="button" (click)="markAll()">Marcar todo como leído</button>
        }
      </div>
      <mat-divider />

      @if (loading()) {
        <mat-progress-bar mode="indeterminate" />
      } @else if (items().length === 0) {
        <p class="bell-empty">No tienes avisos.</p>
      } @else {
        @for (item of items(); track item.id) {
          <button mat-menu-item type="button" class="bell-item" [class.unread]="!item.read_at" (click)="open(item)">
            <span class="bell-title">{{ item.title }}</span>
            <span class="bell-message">{{ item.message }}</span>
            <span class="bell-date">{{ item.created_at | date: 'dd-MM-yyyy HH:mm' }}</span>
          </button>
        }
      }
    </mat-menu>
  `,
  styles: [
    `
      .bell-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.5rem 0.75rem 0.5rem 1rem;
        min-width: 320px;
      }

      .bell-empty {
        margin: 0;
        padding: 1rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .bell-item {
        height: auto !important;
        min-height: 64px;
        padding-top: 0.6rem;
        padding-bottom: 0.6rem;
        border-left: 3px solid transparent;
      }

      .bell-item.unread {
        border-left-color: var(--mat-sys-primary);
      }

      .bell-item ::ng-deep .mat-mdc-menu-item-text {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
        white-space: normal;
        max-width: 340px;
      }

      .bell-title {
        font-weight: 600;
      }

      .bell-message {
        font-size: 0.85rem;
        line-height: 1.3;
      }

      .bell-date {
        font-size: 0.75rem;
        color: var(--mat-sys-on-surface-variant);
      }
    `,
  ],
})
export class NotificationBellComponent {
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  readonly unreadCount = this.notifications.unreadCount;
  readonly items = signal<AppNotification[]>([]);
  readonly loading = signal(false);

  load(): void {
    this.loading.set(true);
    this.notifications.list().subscribe({
      next: (response) => {
        this.items.set(response.data.slice(0, 10));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  open(item: AppNotification): void {
    const url = this.destination(item);
    if (!item.read_at) {
      this.notifications.markRead(item.id).subscribe({ error: () => undefined });
    }
    if (url) {
      void this.router.navigateByUrl(url);
    }
  }

  markAll(): void {
    this.notifications.markAllRead().subscribe(() => {
      const now = new Date().toISOString();
      this.items.update((items) => items.map((item) => ({ ...item, read_at: item.read_at ?? now })));
    });
  }

  private destination(item: AppNotification): string | null {
    const data = item.data ?? {};
    if (typeof data['url'] === 'string') {
      return data['url'];
    }
    return typeof data['group_id'] === 'number' ? `/app/groups/${data['group_id']}` : null;
  }
}
