import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

export interface OpenRoundData {
  /** Alumnos con grupo, que recibirán el aviso. */
  students: number;
}

const DAY = 24 * 60 * 60 * 1000;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Abre una coevaluación eligiendo la fecha de cierre. Devuelve los días de plazo (1 a 30). */
@Component({
  selector: 'app-open-round-dialog',
  imports: [FormsModule, MatButtonModule, MatDatepickerModule, MatDialogModule, MatFormFieldModule, MatInputModule],
  providers: [provideNativeDateAdapter(), { provide: MAT_DATE_LOCALE, useValue: 'es-CL' }],
  template: `
    <h2 mat-dialog-title>Abrir coevaluación</h2>
    <mat-dialog-content>
      <mat-form-field appearance="outline" class="date">
        <mat-label>Cierra el</mat-label>
        <input matInput readonly [matDatepicker]="picker" [min]="min" [max]="max" [(ngModel)]="closesAt" (click)="picker.open()" />
        <mat-datepicker-toggle matIconSuffix [for]="picker" />
        <mat-datepicker #picker />
      </mat-form-field>
      <p class="muted">{{ data.students }} alumnos con grupo recibirán un aviso en la campana.</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cancelar</button>
      <button mat-flat-button type="button" [disabled]="!closesAt" (click)="open()">Abrir</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .date {
        width: 100%;
        margin-top: 4px;
      }

      p {
        margin: 0;
        font-size: 13px;
      }
    `,
  ],
})
export class OpenRoundDialogComponent {
  private readonly ref = inject(MatDialogRef<OpenRoundDialogComponent, number>);
  readonly data = inject<OpenRoundData>(MAT_DIALOG_DATA);

  private readonly today = startOfDay(new Date());
  readonly min = new Date(this.today.getTime() + DAY);
  readonly max = new Date(this.today.getTime() + 30 * DAY);
  closesAt: Date | null = new Date(this.today.getTime() + 7 * DAY);

  open(): void {
    if (!this.closesAt) {
      return;
    }
    const days = Math.round((startOfDay(this.closesAt).getTime() - this.today.getTime()) / DAY);
    this.ref.close(Math.min(30, Math.max(1, days)));
  }
}
