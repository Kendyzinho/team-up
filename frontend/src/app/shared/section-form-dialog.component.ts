import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Section, Subject, User } from '../core/models';

export interface SectionFormData {
  section?: Section;
  subjects: Subject[];
  teachers: User[];
}

export interface SectionFormResult {
  subject_id: number;
  teacher_id: number | null;
  code: string;
  period: string;
  schedule: string | null;
  room: string | null;
  is_active: boolean;
}

@Component({
  selector: 'app-section-form-dialog',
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
    <h2 mat-dialog-title>{{ isEdit ? 'Editar sección' : 'Nueva sección' }}</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="form-grid" (ngSubmit)="submit()">
        <mat-form-field appearance="outline">
          <mat-label>Asignatura</mat-label>
          <mat-select formControlName="subject_id">
            @for (subject of data.subjects; track subject.id) {
              <mat-option [value]="subject.id">
                {{ subject.code }} · {{ subject.name }}
              </mat-option>
            }
          </mat-select>
          @if (form.controls.subject_id.hasError('required')) {
            <mat-error>Selecciona una asignatura.</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Docente asignado</mat-label>
          <mat-select formControlName="teacher_id">
            <mat-option [value]="null">Sin asignar</mat-option>
            @for (teacher of data.teachers; track teacher.id) {
              <mat-option [value]="teacher.id">{{ teacher.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <div class="two-columns">
          <mat-form-field appearance="outline">
            <mat-label>Sección</mat-label>
            <input matInput formControlName="code" placeholder="A" maxlength="10" />
            @if (form.controls.code.hasError('required')) {
              <mat-error>El código es obligatorio.</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Periodo</mat-label>
            <input matInput formControlName="period" placeholder="2026-2" maxlength="20" />
            @if (form.controls.period.hasError('required')) {
              <mat-error>El periodo es obligatorio.</mat-error>
            }
          </mat-form-field>
        </div>

        <mat-form-field appearance="outline">
          <mat-label>Horario</mat-label>
          <input matInput formControlName="schedule" placeholder="Lunes y miércoles 10:00 - 11:30" />
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Sala</mat-label>
          <input matInput formControlName="room" placeholder="Aula 203" />
        </mat-form-field>

        <mat-slide-toggle formControlName="is_active">Sección activa</mat-slide-toggle>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancelar</button>
      <button mat-flat-button type="button" (click)="submit()">
        {{ isEdit ? 'Guardar cambios' : 'Crear sección' }}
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

      .two-columns {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.75rem;
      }
    `,
  ],
})
export class SectionFormDialogComponent {
  readonly data = inject<SectionFormData>(MAT_DIALOG_DATA);
  readonly dialogRef = inject(MatDialogRef<SectionFormDialogComponent, SectionFormResult>);
  private readonly fb = inject(FormBuilder);

  readonly isEdit = !!this.data.section;

  readonly form = this.fb.group({
    subject_id: [this.data.section?.subject?.id ?? null, [Validators.required]],
    teacher_id: [this.data.section?.teacher?.id ?? null],
    code: [this.data.section?.code ?? '', [Validators.required, Validators.maxLength(10)]],
    period: [this.data.section?.period ?? '', [Validators.required, Validators.maxLength(20)]],
    schedule: [this.data.section?.schedule ?? ''],
    room: [this.data.section?.room ?? ''],
    is_active: [this.data.section?.is_active ?? true],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const value = this.form.getRawValue();

    this.dialogRef.close({
      subject_id: Number(value.subject_id),
      teacher_id: value.teacher_id === null || value.teacher_id === undefined
        ? null
        : Number(value.teacher_id),
      code: String(value.code ?? '').trim(),
      period: String(value.period ?? '').trim(),
      schedule: value.schedule?.trim() || null,
      room: value.room?.trim() || null,
      is_active: !!value.is_active,
    });
  }
}
