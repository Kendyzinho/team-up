import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatRadioModule } from '@angular/material/radio';

export type GroupMode = 'free' | 'assigned';

export interface ModeDialogData {
  mode: GroupMode;
  /** Grupos que ya existen: si hay, se avisa qué pasará con ellos. */
  groups: number;
}

/** Elige cómo se forman los grupos de la sección. Devuelve el modo elegido o nada si se cancela. */
@Component({
  selector: 'app-mode-dialog',
  imports: [FormsModule, MatButtonModule, MatDialogModule, MatRadioModule],
  template: `
    <h2 mat-dialog-title>Formación de grupos</h2>
    <mat-dialog-content>
      <mat-radio-group [(ngModel)]="mode" class="options">
        <label class="option" [class.on]="mode === 'free'">
          <mat-radio-button value="free" />
          <span>
            <strong>Libre</strong>
            <span class="muted">Los alumnos crean grupos y postulan a ellos.</span>
          </span>
        </label>
        <label class="option" [class.on]="mode === 'assigned'">
          <mat-radio-button value="assigned" />
          <span>
            <strong>Asignada por el docente</strong>
            <span class="muted">Tú armas los grupos, a mano o con IA. Los alumnos no pueden crear grupos.</span>
          </span>
        </label>
      </mat-radio-group>
      @if (data.groups > 0 && mode !== initial) {
        <p class="consequence">
          @if (mode === 'free') {
            Los {{ data.groups }} grupos se mantienen. Los líderes podrán reabrirlos para recibir postulaciones y los alumnos podrán salir de su grupo.
          } @else {
            Los {{ data.groups }} grupos se mantienen, pero los alumnos ya no podrán crear grupos, postular ni salir de uno.
          }
        </p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cancelar</button>
      <button mat-flat-button type="button" [disabled]="mode === initial" (click)="ref.close(mode)">Guardar</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .options {
        display: grid;
        gap: 8px;
        max-width: 420px;
      }

      .option {
        display: flex;
        align-items: flex-start;
        gap: 4px;
        padding: 8px 12px 8px 4px;
        border: 1px solid var(--border);
        border-radius: 6px;
        cursor: pointer;
      }

      .option.on {
        border-color: var(--uta-blue);
        background: #f3f6fb;
      }

      .option > span {
        display: grid;
        padding-top: 10px;
      }

      .option .muted {
        font-size: 13px;
      }

      .consequence {
        max-width: 420px;
        margin: 12px 0 0;
        padding: 10px 12px;
        background: #fff8e1;
        border: 1px solid #f0d98a;
        border-radius: 6px;
        font-size: 13px;
      }
    `,
  ],
})
export class ModeDialogComponent {
  readonly ref = inject(MatDialogRef<ModeDialogComponent, GroupMode>);
  readonly data = inject<ModeDialogData>(MAT_DIALOG_DATA);
  readonly initial = this.data.mode;
  mode: GroupMode = this.initial;
}
