import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

export interface CreateGroupData {
  suggestedName: string;
  /** Alumnos seleccionados (puede ir vacío: grupo sin integrantes). */
  members: { id: number; name: string }[];
}

export interface CreateGroupResult {
  name: string;
  max_members: number;
  leader_id: number | null;
}

/** Datos del grupo nuevo: nombre, cupo y líder entre los seleccionados. */
@Component({
  selector: 'app-create-group-dialog',
  imports: [FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>Nuevo grupo</h2>
    <mat-dialog-content>
      @if (data.members.length > 0) {
        <p class="who">{{ names }}</p>
      }
      <mat-form-field appearance="outline">
        <mat-label>Nombre</mat-label>
        <input matInput [(ngModel)]="name" maxlength="100" />
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>Cupo máximo</mat-label>
        <mat-select [(ngModel)]="max">
          @for (n of sizes; track n) {
            <mat-option [value]="n">{{ n }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      @if (data.members.length > 0) {
        <mat-form-field appearance="outline">
          <mat-label>Líder</mat-label>
          <mat-select [(ngModel)]="leaderId">
            @for (m of data.members; track m.id) {
              <mat-option [value]="m.id">{{ m.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cancelar</button>
      <button mat-flat-button type="button" [disabled]="!name.trim()" (click)="create()">Crear grupo</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      mat-dialog-content {
        display: grid;
        gap: 4px;
        min-width: 340px;
      }

      .who {
        margin: 0 0 12px;
        color: var(--muted);
        font-size: 13px;
      }
    `,
  ],
})
export class CreateGroupDialogComponent {
  private readonly ref = inject(MatDialogRef<CreateGroupDialogComponent, CreateGroupResult>);
  readonly data = inject<CreateGroupData>(MAT_DIALOG_DATA);

  readonly names = this.data.members.map((m) => m.name).join(', ');
  /** El cupo no puede ser menor que los seleccionados. */
  readonly sizes = [2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => n >= this.data.members.length);

  name = this.data.suggestedName;
  max = Math.max(5, this.data.members.length);
  leaderId: number | null = this.data.members[0]?.id ?? null;

  create(): void {
    this.ref.close({ name: this.name.trim(), max_members: this.max, leader_id: this.leaderId });
  }
}
