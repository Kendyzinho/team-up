import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

export interface ApplyDialogData {
  groupName: string;
}

export interface ApplyDialogResult {
  message: string | null;
}

@Component({
  selector: 'app-apply-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>Postular al grupo</h2>
    <mat-dialog-content>
      <p class="context">
        Envía una breve presentación al líder de <strong>{{ data.groupName }}</strong>.
      </p>
      <form [formGroup]="form" (ngSubmit)="submit()">
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Mensaje (opcional)</mat-label>
          <textarea
            matInput
            formControlName="message"
            rows="4"
            maxlength="500"
            placeholder="Cuéntale al líder por qué quieres unirte."
          ></textarea>
          <mat-hint>Máximo 500 caracteres.</mat-hint>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancelar</button>
      <button mat-flat-button type="button" [disabled]="form.invalid" (click)="submit()">
        Enviar postulación
      </button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .context {
        margin: 0 0 1rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .full-width {
        width: 100%;
        min-width: 320px;
      }
    `,
  ],
})
export class ApplyDialogComponent {
  readonly data = inject<ApplyDialogData>(MAT_DIALOG_DATA);
  readonly dialogRef = inject(MatDialogRef<ApplyDialogComponent, ApplyDialogResult>);
  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.nonNullable.group({
    message: ['', [Validators.maxLength(500)]],
  });

  submit(): void {
    const message = this.form.controls.message.value.trim();

    this.dialogRef.close({ message: message || null });
  }
}
