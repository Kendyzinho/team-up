import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

export interface GroupSettings {
  name: string;
  max_members: number;
}

export interface GroupSettingsData extends GroupSettings {
  /** Integrantes actuales: el cupo no puede quedar por debajo. */
  members: number;
  /** Nombres de los otros grupos, para no repetir. */
  taken: string[];
}

/** Nombre y cupo de un grupo del tablero. */
@Component({
  selector: 'app-group-settings-dialog',
  imports: [FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>Nombre y cupo</h2>
    <mat-dialog-content>
      <mat-form-field appearance="outline">
        <mat-label>Nombre</mat-label>
        <input matInput [(ngModel)]="name" maxlength="100" (keydown.enter)="save()" />
        @if (repeated()) {
          <mat-hint class="error">Ya hay un grupo con ese nombre.</mat-hint>
        }
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>Cupo máximo</mat-label>
        <mat-select [(ngModel)]="max">
          @for (n of sizes; track n) {
            <mat-option [value]="n">{{ n }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cancelar</button>
      <button mat-flat-button type="button" [disabled]="!name.trim() || repeated()" (click)="save()">Aplicar</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      mat-dialog-content {
        display: grid;
        gap: 4px;
        min-width: 320px;
      }

      .error {
        color: var(--low);
      }
    `,
  ],
})
export class GroupSettingsDialogComponent {
  private readonly ref = inject(MatDialogRef<GroupSettingsDialogComponent, GroupSettings>);
  readonly data = inject<GroupSettingsData>(MAT_DIALOG_DATA);

  readonly sizes = [2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => n >= this.data.members);
  name = this.data.name;
  max = this.data.max_members;

  repeated(): boolean {
    const name = this.name.trim().toLowerCase();
    return this.data.taken.some((t) => t.toLowerCase() === name);
  }

  save(): void {
    if (this.name.trim() && !this.repeated()) {
      this.ref.close({ name: this.name.trim(), max_members: this.max });
    }
  }
}
