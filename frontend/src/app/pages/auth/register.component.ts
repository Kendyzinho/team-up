import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { extractApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';

function institutionalEmail(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '');

  return /^[a-zA-Z0-9._%+-]+@alumnos\.uta\.cl$/i.test(value)
    ? null
    : { institutional: true };
}

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmation = control.get('password_confirmation')?.value;

  return password === confirmation ? null : { mismatch: true };
}

@Component({
  selector: 'app-register',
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
          <img class="brand-logo" src="logos/team-up.svg" alt="Team Up" />
          <h1>Crear cuenta de estudiante</h1>
        </div>

        @if (loading()) {
          <mat-progress-bar mode="indeterminate" />
        }

        <form [formGroup]="form" (ngSubmit)="submit()" class="auth-form">
          <mat-form-field appearance="outline">
            <mat-label>Nombre completo</mat-label>
            <input matInput formControlName="name" autocomplete="name" />
            @if (form.controls.name.hasError('required')) {
              <mat-error>El nombre es obligatorio.</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Correo institucional</mat-label>
            <input
              matInput
              type="email"
              formControlName="email"
              placeholder="nombre.apellido@alumnos.uta.cl"
              autocomplete="email"
            />
            @if (form.controls.email.hasError('institutional')) {
              <mat-error>Debe terminar en &#64;alumnos.uta.cl.</mat-error>
            } @else if (form.controls.email.hasError('required')) {
              <mat-error>El correo es obligatorio.</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Carrera (opcional)</mat-label>
            <input matInput formControlName="career" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Contraseña</mat-label>
            <input
              matInput
              type="password"
              formControlName="password"
              autocomplete="new-password"
            />
            @if (form.controls.password.hasError('minlength')) {
              <mat-error>Usa al menos 8 caracteres.</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Confirmar contraseña</mat-label>
            <input
              matInput
              type="password"
              formControlName="password_confirmation"
              autocomplete="new-password"
            />
            @if (form.hasError('mismatch') && form.controls.password_confirmation.touched) {
              <mat-error>Las contraseñas no coinciden.</mat-error>
            }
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
            Crear cuenta
          </button>
        </form>

        <div class="auth-footer">
          <span>¿Ya tienes cuenta?</span>
          <a mat-button routerLink="/login">Inicia sesión</a>
        </div>

        <img class="uta-logo" src="logos/uta-horizontal.png" alt="Universidad de Tarapacá" />
      </mat-card>
    </div>
  `,
  styles: [
    `
      .brand-logo {
        display: block;
        width: 56px;
        height: 56px;
        margin: 4px auto 12px;
      }

      .uta-logo {
        display: block;
        width: 150px;
        height: auto;
        margin: 20px auto 0;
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
        max-width: 480px;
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
    `,
  ],
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group(
    {
      name: ['', [Validators.required, Validators.maxLength(120)]],
      email: ['', [Validators.required, institutionalEmail]],
      career: [''],
      password: ['', [Validators.required, Validators.minLength(8)]],
      password_confirmation: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    const value = this.form.getRawValue();

    this.auth
      .register({
        name: value.name.trim(),
        email: value.email.trim().toLowerCase(),
        password: value.password,
        password_confirmation: value.password_confirmation,
        career: value.career.trim() || null,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          void this.router.navigate(['/app/subjects']);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.errorMessage.set(extractApiError(error, 'No se pudo crear la cuenta.'));
        },
      });
  }
}
