import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AppNotification,
  NotificationItemResponse,
  NotificationResponse,
} from './models';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}`;

  readonly unreadCount = signal(0);

  list(): Observable<NotificationResponse> {
    return this.http
      .get<NotificationResponse>(`${this.baseUrl}/notifications`)
      .pipe(tap((response) => this.unreadCount.set(response.unread_count)));
  }

  refreshUnreadCount(): void {
    this.http.get<NotificationResponse>(`${this.baseUrl}/notifications`).subscribe({
      next: (response) => this.unreadCount.set(response.unread_count),
      error: () => undefined,
    });
  }

  markRead(id: string): Observable<NotificationItemResponse> {
    return this.http
      .patch<NotificationItemResponse>(`${this.baseUrl}/notifications/${id}/read`, {})
      .pipe(tap((response) => this.unreadCount.set(response.unread_count)));
  }

  markAllRead(): Observable<{ message: string; unread_count: number }> {
    return this.http
      .patch<{ message: string; unread_count: number }>(
        `${this.baseUrl}/notifications/read-all`,
        {},
      )
      .pipe(tap(() => this.unreadCount.set(0)));
  }
}
