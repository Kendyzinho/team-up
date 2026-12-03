import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Subject } from '../core/models';

export interface SubjectFormData {
  subject?: Subject;
}

export interface SubjectFormResult {
  code: string;
  name: string;
  description: string | null;
  credits: number | null;
  is_active: boolean;
}

@Component({
  selector: 'app-subject-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatSlideToggleModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ isEdit ? 'Editar asignatura' : 'Nueva asignatura' }}</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="form-grid" (ngSubmit)="submit()">
        <div class="two-columns">
          <mat-form-field appearance="outline">
            <mat-label>Código</mat-label>
            <input matInput formControlName="code" placeholder="ING101" maxlength="20" />
            @if (form.controls.code.hasError('required')) {
              <mat-error>El código es obligatorio.</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Créditos</mat-label>
            <input matInput type="number" formControlName="credits" min="1" max="20" />
          </mat-form-field>
        </div>

        <mat-form-field appearance="outline">
          <mat-label>Nombre</mat-label>
          <input matInput formControlName="name" maxlength="150" />
          @if (form.controls.name.hasError('required')) {
            <mat-error>El nombre es obligatorio.</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Descripción</mat-label>
          <textarea matInput formControlName="description" rows="3" maxlength="1000"></textarea>
        </mat-form-field>

        <mat-slide-toggle formControlName="is_active">Asignatura activa</mat-slide-toggle>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancelar</button>
      <button mat-flat-button type="button" (click)="submit()">
        {{ isEdit ? 'Guardar cambios' : 'Crear asignatura' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .form-grid {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        min-width: 360px;
      }

      .two-columns {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.75rem;
      }
    `,
  ],
})
export class SubjectFormDialogComponent {
  readonly data = inject<SubjectFormData>(MAT_DIALOG_DATA);
  readonly dialogRef = inject(MatDialogRef<SubjectFormDialogComponent, SubjectFormResult>);
  private readonly fb = inject(FormBuilder);

  readonly isEdit = !!this.data.subject;

  readonly form = this.fb.group({
    code: [this.data.subject?.code ?? '', [Validators.required, Validators.maxLength(20)]],
    name: [this.data.subject?.name ?? '', [Validators.required, Validators.maxLength(150)]],
    description: [this.data.subject?.description ?? ''],
    credits: [this.data.subject?.credits ?? null],
    is_active: [this.data.subject?.is_active ?? true],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const value = this.form.getRawValue();
    const credits = value.credits === null || value.credits === undefined
      ? null
      : Number(value.credits);

    this.dialogRef.close({
      code: String(value.code ?? '').trim(),
      name: String(value.name ?? '').trim(),
      description: value.description?.trim() || null,
      credits,
      is_active: !!value.is_active,
    });
  }
}
