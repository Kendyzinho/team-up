import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Group } from '../core/models';

export interface GroupFormData {
  sectionName: string;
  group?: Group;
}

export interface GroupFormResult {
  name: string;
  description: string | null;
  max_members: number;
}

@Component({
  selector: 'app-group-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ isEdit ? 'Editar grupo' : 'Crear grupo' }}</h2>
    <mat-dialog-content>
      <p class="context">Sección: {{ data.sectionName }}</p>
      <form [formGroup]="form" class="form-grid" (ngSubmit)="submit()">
        <mat-form-field appearance="outline">
          <mat-label>Nombre del grupo</mat-label>
          <input matInput formControlName="name" maxlength="100" placeholder="Ej: Los Innovadores" />
          @if (form.controls.name.hasError('required')) {
            <mat-error>El nombre es obligatorio.</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Descripción</mat-label>
          <textarea matInput formControlName="description" rows="3" maxlength="1000"></textarea>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Cupo máximo de integrantes</mat-label>
          <input matInput type="number" formControlName="max_members" min="2" max="10" />
          <mat-hint>Entre 2 y 10 integrantes, incluido el líder.</mat-hint>
          @if (form.controls.max_members.invalid) {
            <mat-error>Ingresa un cupo válido.</mat-error>
          }
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancelar</button>
      <button mat-flat-button type="button" (click)="submit()">
        {{ isEdit ? 'Guardar cambios' : 'Crear grupo' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .context {
        margin: 0 0 1rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .form-grid {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        min-width: 320px;
      }
    `,
  ],
})
export class GroupFormDialogComponent {
  readonly data = inject<GroupFormData>(MAT_DIALOG_DATA);
  readonly dialogRef = inject(MatDialogRef<GroupFormDialogComponent, GroupFormResult>);
  private readonly fb = inject(FormBuilder);

  readonly isEdit = !!this.data.group;

  readonly form = this.fb.nonNullable.group({
    name: [this.data.group?.name ?? '', [Validators.required, Validators.maxLength(100)]],
    description: [this.data.group?.description ?? ''],
    max_members: [
      this.data.group?.max_members ?? 5,
      [Validators.required, Validators.min(2), Validators.max(10)],
    ],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const value = this.form.getRawValue();

    this.dialogRef.close({
      name: value.name.trim(),
      description: value.description.trim() || null,
      max_members: Number(value.max_members),
    });
  }
}
