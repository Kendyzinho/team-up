import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, firstValueFrom, map, Observable, of, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiResource, AuthResponse, Role, User } from './models';

const TOKEN_KEY = 'uta_groups_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${environment.apiUrl}`;

  private readonly _user = signal<User | null>(null);

  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);
  readonly role = computed<Role | null>(() => this._user()?.role ?? null);

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  initialize(): Promise<void> {
    if (!this.getToken()) {
      return Promise.resolve();
    }

    return firstValueFrom(
      this.http.get<ApiResource<User>>(`${this.baseUrl}/me`).pipe(
        tap((response) => this._user.set(response.data)),
        catchError(() => {
          this.clearSession();
          return of(null);
        }),
        map(() => undefined),
      ),
    );
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/login`, { email, password, device_name: 'angular' })
      .pipe(
        tap((response) => {
          this.setToken(response.token);
          this._user.set(response.user);
        }),
      );
  }

  register(payload: {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
    career?: string | null;
  }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/register`, payload).pipe(
      tap((response) => {
        this.setToken(response.token);
        this._user.set(response.user);
      }),
    );
  }

  logout(): void {
    this.http
      .post(`${this.baseUrl}/logout`, {})
      .pipe(finalize(() => this.clearSession()))
      .subscribe({ error: () => undefined });
  }

  clearSession(): void {
    localStorage.removeItem(TOKEN_KEY);
    this._user.set(null);
    void this.router.navigate(['/login']);
  }

  hasRole(...roles: Role[]): boolean {
    const role = this.role();

    return role !== null && roles.includes(role);
  }

  private setToken(token: string): void {
    localStorage.setItem(TOKEN_KEY, token);
  }
}
