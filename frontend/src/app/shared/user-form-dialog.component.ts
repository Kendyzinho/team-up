import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Role, User } from '../core/models';

export interface UserFormData {
  user?: User;
}

export interface UserFormResult {
  name: string;
  email: string;
  password?: string;
  role: Role;
  career: string | null;
  is_active: boolean;
}

@Component({
  selector: 'app-user-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatSlideToggleModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ isEdit ? 'Editar usuario' : 'Nuevo usuario' }}</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="form-grid" (ngSubmit)="submit()">
        <mat-form-field appearance="outline">
          <mat-label>Nombre completo</mat-label>
          <input matInput formControlName="name" maxlength="120" />
          @if (form.controls.name.hasError('required')) {
            <mat-error>El nombre es obligatorio.</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Correo institucional</mat-label>
          <input matInput type="email" formControlName="email" placeholder="usuario@uta.cl" />
          @if (form.controls.email.hasError('pattern')) {
            <mat-error>Debe ser un correo &#64;uta.cl o &#64;alumnos.uta.cl.</mat-error>
          } @else if (form.controls.email.hasError('required')) {
            <mat-error>El correo es obligatorio.</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Rol</mat-label>
          <mat-select formControlName="role">
            <mat-option value="student">Estudiante</mat-option>
            <mat-option value="teacher">Docente</mat-option>
            <mat-option value="admin">Administrador</mat-option>
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>{{ isEdit ? 'Nueva contraseña (opcional)' : 'Contraseña' }}</mat-label>
          <input matInput type="password" formControlName="password" autocomplete="new-password" />
          @if (form.controls.password.hasError('minlength')) {
            <mat-error>Usa al menos 8 caracteres.</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Carrera (opcional)</mat-label>
          <input matInput formControlName="career" maxlength="120" />
        </mat-form-field>

        <mat-slide-toggle formControlName="is_active">Cuenta activa</mat-slide-toggle>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancelar</button>
      <button mat-flat-button type="button" (click)="submit()">
        {{ isEdit ? 'Guardar cambios' : 'Crear usuario' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .form-grid {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        min-width: 400px;
      }
    `,
  ],
})
export class UserFormDialogComponent {
  readonly data = inject<UserFormData>(MAT_DIALOG_DATA);
  readonly dialogRef = inject(MatDialogRef<UserFormDialogComponent, UserFormResult>);
  private readonly fb = inject(FormBuilder);

  readonly isEdit = !!this.data.user;

  readonly form = this.fb.group({
    name: [this.data.user?.name ?? '', [Validators.required, Validators.maxLength(120)]],
    email: [
      this.data.user?.email ?? '',
      [
        Validators.required,
        Validators.pattern(/^[a-zA-Z0-9._%+-]+@(alumnos\.)?uta\.cl$/i),
      ],
    ],
    role: [this.data.user?.role ?? 'teacher'],
    password: ['', this.isEdit ? [Validators.minLength(8)] : [Validators.required, Validators.minLength(8)]],
    career: [this.data.user?.career ?? ''],
    is_active: [this.data.user?.is_active ?? true],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const value = this.form.getRawValue();
    const password = String(value.password ?? '').trim();
    const result: UserFormResult = {
      name: String(value.name ?? '').trim(),
      email: String(value.email ?? '').trim().toLowerCase(),
      role: (value.role ?? 'teacher') as Role,
      career: value.career?.trim() || null,
      is_active: !!value.is_active,
    };

    if (password.length > 0) {
      result.password = password;
    }

    this.dialogRef.close(result);
  }
}
