import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { extractApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import { Role } from '../../core/models';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  template: `
    <div class="auth-page">
      <mat-card class="auth-card">
        <div class="auth-header">
          <img class="auth-logo" src="logos/uta-horizontal.png" alt="Universidad de Tarapacá" />
          <h1 class="brand-title"><img src="logos/team-up.svg" alt="" />Team Up</h1>
        </div>

        @if (loading()) {
          <mat-progress-bar mode="indeterminate" />
        }

        <form [formGroup]="form" (ngSubmit)="submit()" class="auth-form">
          <mat-form-field appearance="outline">
            <mat-label>Correo institucional</mat-label>
            <input
              matInput
              type="email"
              formControlName="email"
              placeholder="nombre.apellido@alumnos.uta.cl"
              autocomplete="email"
            />
            <mat-icon matPrefix>alternate_email</mat-icon>
            @if (form.controls.email.hasError('required')) {
              <mat-error>El correo es obligatorio.</mat-error>
            } @else if (form.controls.email.hasError('email')) {
              <mat-error>Ingresa un correo válido.</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Contraseña</mat-label>
            <input
              matInput
              [type]="showPassword() ? 'text' : 'password'"
              formControlName="password"
              autocomplete="current-password"
            />
            <mat-icon matPrefix>lock</mat-icon>
            <button
              mat-icon-button
              matSuffix
              type="button"
              aria-label="Mostrar u ocultar contraseña"
              (click)="showPassword.set(!showPassword())"
            >
              <mat-icon>{{ showPassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
          </mat-form-field>

          @if (errorMessage()) {
            <p class="error-message">
              <mat-icon>error</mat-icon>
              {{ errorMessage() }}
            </p>
          }

          <button
            mat-flat-button
            type="submit"
            class="submit-button"
            [disabled]="loading() || form.invalid"
          >
            Iniciar sesión
          </button>
        </form>

        <div class="auth-footer">
          <span>¿Aún no tienes cuenta?</span>
          <a mat-button routerLink="/register">Regístrate como estudiante</a>
        </div>

        <div class="demo-box">
          <strong>Cuentas de prueba</strong>
          <span>admin@uta.cl, juan.perez@uta.cl, ana.silva@alumnos.uta.cl</span>
          <span>Contraseña: <code>password</code></span>
        </div>
      </mat-card>
    </div>
  `,
  styles: [
    `
      .auth-logo {
        display: block;
        width: 220px;
        height: auto;
        margin: 0 auto 12px;
      }

      .auth-card {
        border: 1px solid var(--border) !important;
      }

      .auth-page {
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 2rem 1rem;
        background: var(--canvas);
      }

      .auth-card {
        width: 100%;
        max-width: 460px;
        padding: 1.5rem;
      }

      .auth-header {
        text-align: center;
        margin-bottom: 1.5rem;
      }

      .auth-mark {
        display: inline-grid;
        place-items: center;
        width: 56px;
        height: 56px;
        border-radius: 16px;
        background: var(--mat-sys-primary);
        color: var(--mat-sys-on-primary);
        font-weight: 700;
        margin-bottom: 0.75rem;
      }

      h1 {
        font-size: 1.35rem;
        margin: 0 0 0.5rem;
      }

      .brand-title {
        display: inline-flex;
        align-items: center;
        gap: 10px;
      }

      .brand-title img {
        width: 32px;
        height: 32px;
      }

      .auth-header p {
        margin: 0;
        color: var(--mat-sys-on-surface-variant);
        font-size: 0.9rem;
      }

      .auth-form {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }

      .submit-button {
        margin-top: 0.5rem;
        height: 46px;
      }

      .error-message {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        color: var(--mat-sys-error);
        font-size: 0.875rem;
        margin: 0 0 0.5rem;
      }

      .error-message mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }

      .auth-footer {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.25rem;
        margin-top: 1rem;
        font-size: 0.875rem;
      }

      .demo-box {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        margin-top: 1.5rem;
        padding: 0.75rem 1rem;
        border-radius: 12px;
        background: var(--mat-sys-surface-container-high);
        font-size: 0.78rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .demo-box strong {
        color: var(--mat-sys-on-surface);
      }
    `,
  ],
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly showPassword = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    const { email, password } = this.form.getRawValue();

    this.auth.login(email, password).subscribe({
      next: (response) => {
        this.loading.set(false);
        void this.router.navigate([this.homeFor(response.user.role)]);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiError(error, 'No se pudo iniciar sesión.'));
      },
    });
  }

  private homeFor(role: Role): string {
    if (role === 'admin') {
      return '/app/admin/subjects';
    }

    if (role === 'teacher') {
      return '/app/teacher/sections';
    }

    return '/app/subjects';
  }
}
